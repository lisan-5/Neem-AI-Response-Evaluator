import './pricing.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openWaitlist} from '../server/waitlist.js'

// Test the production Node handler in isolated storage with outbound delivery disabled.
const folder=mkdtempSync(join(tmpdir(),'neem-web-'))
const url='http://127.0.0.1:4217'
const server=spawn(process.execPath,['server/start.js'],{env:{...process.env,NEEM_WAITLIST_TO:'',NEEM_DATA_DIR:folder,PORT:'4217',HOST:'127.0.0.1'}})
server.stderr.on('data',()=>{})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  await page.goto(url)
  for(const email of ['example@example.org','example@example.org']){
    const response=await page.request.post(url+'/api/waitlist',{data:{email,website:''},headers:{Origin:url}})
    assert.equal(response.ok(),true)
  }
  const db=openWaitlist(folder)
  assert.equal(db.prepare('SELECT count(*) AS n FROM signups').get().n,1)
  db.close()
  console.log('Legacy waitlist persisted one record for two requests.')
}finally{
  server.kill()
  await browser.close()
}
