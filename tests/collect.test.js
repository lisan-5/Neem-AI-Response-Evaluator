import test from 'node:test'
import assert from 'node:assert/strict'
import { collect,readCases } from '../scripts/collect.js'
const env={NEEM_ENDPOINT:'http://localhost:8080/v1/chat/completions',NEEM_BASELINE:'before',NEEM_CANDIDATE:'after'}
const rows=readCases('prompt,reference\nWhat is two plus two?,4')
test('collector sends the prompt to both models without sending the reference',async()=>{
  const requests=[]
  const result=await collect(rows,env,async (url,options)=>{
    const payload=JSON.parse(options.body)
    requests.push(payload)
    return Response.json({choices:[{message:{content:payload.model==='after'?'4':'four'}}]})
  })
  assert.deepEqual(requests.map(r=>r.model),['before','after'])
  assert.deepEqual(requests[0].messages,[{role:'user',content:rows[0].prompt}])
  assert.equal(result[0].baseline,'four')
  assert.equal(result[0].candidate,'4')
})
test('collector rejects invalid input and missing responses',async()=>{
  assert.throws(()=>readCases('case,reference\nA,B'))
  await assert.rejects(collect(rows,env,async()=>Response.json({choices:[]})),/characters/)
  await assert.rejects(collect(rows,{...env,NEEM_ENDPOINT:'http://example.org'}),/HTTPS/)
})
