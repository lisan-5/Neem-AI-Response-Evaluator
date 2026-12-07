import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createWaitlist, openWaitlist } from '../server/waitlist.js'

async function fixture(t,request){
  const folder=mkdtempSync(join(tmpdir(),'neem-inbox-'))
  const db=openWaitlist(folder)
  const queue=createWaitlist({db,recipient:'owner@example.org',origin:'https://example.org',request})
  const server=createServer(queue.handle).listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();queue.close()})
  const url='http://127.0.0.1:'+server.address().port
  const post=payload=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
  return {url,post,db,queue,folder}
}
test('saves one record and forwards only approved fields to a fixed recipient', async t=>{
  const sent=[]
  const {db,post,folder}=await fixture(t,async (url,options)=>{
    sent.push([url,JSON.parse(options.body)])
    return Response.json({success:'true'})
  })
  const response=await post({email:'visitor+neem@example.org',_cc:'other@example.org',prompt:'Private evaluation'})
  assert.deepEqual(await response.json(),{joined:true})
  await post({email:'VISITOR+NEEM@example.org'})
  assert.equal(sent.length,1)
  assert.equal(sent[0][0],'https://formsubmit.co/ajax/owner@example.org')
  assert.deepEqual(Object.keys(sent[0][1]).sort(),['_subject','_template','email','joined'])
  assert.equal(sent[0][1].email,'visitor+neem@example.org')
  assert.ok(db.prepare('SELECT accepted FROM signups').get().accepted)
  const other=openWaitlist(folder)
  assert.equal(other.prepare('SELECT count(*) AS n FROM signups').get().n,1)
  other.close()
})
test('failed forwarding leaves an entry on disk and retry can complete', async t=>{
  let attempts=0
  const {db,queue,post}=await fixture(t,async ()=>{
    attempts++
    if(attempts===1)throw Error('offline')
    return Response.json({success:attempts===2?'false':'true'})
  })
  assert.equal((await post({email:'signup@example.org'})).status,200)
  for(let i=0;i<2;i++){
    assert.equal(db.prepare('SELECT accepted FROM signups').get().accepted,null)
    db.exec('UPDATE signups SET retry_at=0')
    await queue.flush()
  }
  assert.equal(attempts,3)
  assert.ok(db.prepare('SELECT accepted FROM signups').get().accepted)
})
test('rejects bad requests and returns no subscriber list',async t=>{
  const {url,post,db}=await fixture(t,async()=>{throw Error()})
  assert.equal((await fetch(url)).status,405)
  for(const email of ['','x','mail@host','x@example.org\nCc: another@example.org']){
    assert.equal((await post({email})).status,400)
  }
  assert.equal((await post({email:'test@example.org',website:'spam'})).status,400)
  assert.equal((await post({email:'a'.repeat(3000)})).status,413)
  assert.equal(db.prepare('SELECT count(*) AS n FROM signups').get().n,0)
})
