import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=process.env.NEEM_URL?null:await preview({preview:{host:'127.0.0.1',port:4295}})
const url=process.env.NEEM_URL||server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({reducedMotion:'reduce'})
  p.setDefaultTimeout(9000)
  let calls=0
  await p.route('**/rpc/request_neem_access',route=>{
    const data=route.request().postDataJSON()
    assert.equal(data.plan,'Team')
    assert.equal(data.email,'test@example.com')
    assert.equal(data.message,'Batch tests')
    return route.fulfill({status:++calls===1?503:200,json:true})
  })
  await p.goto(url+'#pricing')
  await p.locator('#pricing article').first().waitFor()
  for(const width of [1440,1024,768,390,320]){
    await p.setViewportSize({width,height:950})
    await p.evaluate(()=>document.fonts.ready)
    await p.locator('#pricing').evaluate(el=>el.scrollIntoView())
    await p.screenshot({path:'qa-results/plans'+width+'.png'})
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
    assert.equal(await p.locator('#pricing article').count(),3)
  }
  await p.getByRole('button',{name:'Request Pro early access'}).click()
  const dialog=p.getByRole('dialog')
  assert.equal(await dialog.getByLabel('Plan').inputValue(),'Pro')
  await p.keyboard.press('Escape')
  await p.locator('dialog').waitFor({state:'detached'})
  const title=p.locator('#pricing article').last().locator('h3')
  await title.evaluate(el=>el.scrollIntoView({block:'center'}))
  const box=await title.boundingBox()
  await p.mouse.click(box.x+15,box.y+12)
  assert.equal(await dialog.getByLabel('Plan').inputValue(),'Team')
  await dialog.getByLabel('Email').fill('test@example.com')
  await dialog.getByLabel(/Message/).fill('Batch tests')
  const send=dialog.getByRole('button',{name:'Send request'})
  await send.click()
  await dialog.getByRole('alert').waitFor()
  await send.click()
  await dialog.getByText('Request received').waitFor()
  await p.keyboard.press('Escape')
  await p.locator('dialog').waitFor({state:'detached'})
  await p.locator('header').getByText('Create account').click()
  await p.locator('input[autocomplete="new-password"]').waitFor()
  await p.goBack()
  await p.locator('header').getByText('Log in').click()
  await p.locator('input[autocomplete="current-password"]').waitFor()
  console.log('Pricing and account routes passed')
}finally{
  await browser.close()
  server?.httpServer.close()
}
