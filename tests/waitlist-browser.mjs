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
  for(const width of [1440,390,320,768]){
    const p=await browser.newPage({viewport:{width,height:840},reducedMotion:'reduce'})
    p.setDefaultTimeout(5000)
    await p.goto(url)
    await p.evaluate(()=>document.fonts.ready)
    await p.locator('.nav a[href="#waitlist"]').click()
    await p.locator('.waitlist').waitFor()
    const field=p.getByRole('textbox',{name:'Email address'})
    const submit=p.getByRole('button',{name:'Join the waitlist'})
    await field.fill('invalid')
    await submit.click()
    assert.equal(await field.evaluate(el=>el.validity.valid),false)
    await field.fill('example@example.org')
    await p.screenshot({path:'qa-results/waitlist-'+width+'.png'})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
    await p.route('**/api/waitlist',route=>route.fulfill({status:503}),{times:1})
    await submit.click()
    await p.getByRole('alert').waitFor()
    assert.equal(await field.inputValue(),'example@example.org')
    await submit.click()
    await p.getByText('You’re on',{exact:false}).waitFor()
    await p.close()
  }
  const db=openWaitlist(folder)
  assert.equal(db.prepare('SELECT count(*) AS n FROM signups').get().n,1)
  db.close()
  console.log('Production form passed at four widths, with error recovery and one persisted record.')
}finally{
  server.kill()
  await browser.close()
}
