import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'127.0.0.1',port:4294}})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  const user={id:'test',email:'test@example.org'}
  const session={user,access_token:'fake',refresh_token:'fake',expires_in:3600,expires_at:Date.now()/1000+3600,token_type:'bearer'}
  await page.route('**/auth/v1/**',route=>route.fulfill({json:session}))
  let saved,run,count=0
  await page.route('**/rest/v1/**',route=>{
    const req=route.request()
    const path=new URL(req.url()).pathname
    if(path.endsWith('neem_usage'))return route.fulfill({json:count})
    if(path.endsWith('neem_sets')){
      if(req.method()==='POST')saved={...req.postDataJSON(),id:'test-set'}
      return route.fulfill({json:req.headers().accept?.includes('object')?saved:[saved]})
    }
    if(req.method()==='POST')run=req.postDataJSON()
    return route.fulfill({json:req.headers().accept?.includes('object')?run:[{...run,updated_at:new Date().toISOString(),setup:run.snapshot.setup}]})
  })
  await page.route('**/api/review',route=>{
    count++
    if(count===2)return route.fulfill({status:502,json:{error:'Interrupted'}})
    return route.fulfill({json:{baseline:'30 days',candidate:'60 days',finding:{baselinePass:true,candidatePass:false,issue:'Factual conflict',reason:'Wrong date',suggestion:'Keep the deadline.'}}})
  })
  const click=text=>page.getByText(text,{exact:true}).first().click()
  await page.goto(server.resolvedUrls.local[0]+'#compare')
  await click('Load returns example')
  await click('Log in to compare')
  await page.getByLabel('Email',{exact:true}).fill(user.email)
  await page.locator('input[name=password]').fill('fake-password')
  await page.locator('form button[type=submit],form button:not([type])').last().click()
  await click('Save test set')
  await page.waitForURL('**/#compare/set/test-set')
  await page.getByText('Update test set').waitFor()
  await page.waitForFunction(()=>document.querySelector('.prompts textarea')?.value.length>0)
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900})
    await page.screenshot({path:'qa-results/compare'+width+'.png',fullPage:true})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  await page.setViewportSize({width:1350,height:900})
  await click('Run comparison · 2 attempts')
  await page.getByText('Interrupted').waitFor()
  await click('Resume · 1 attempt')
  await page.getByText('Baseline passed 2 more cases').waitFor()
  assert.equal(count,3)
  assert.equal(run.snapshot.rows.length,2)
  await page.locator('.finding a').first().click()
  await page.getByText('Prompt recommendation').waitFor()
  await page.locator('aside a[href="#history"]').click()
  await page.locator('.trend button').waitFor()
  await page.screenshot({path:'qa-results/projects.png',fullPage:true})
  await click('Open test set')
  await page.getByText('Update test set').waitFor()
  assert.equal(await page.locator('.prompts textarea').first().inputValue(),saved.draft.a)
  assert.deepEqual(errors,[])
  console.log('Login, draft, retry, results, workspace, saved set and responsive checks passed.')
}finally{
  await browser.close()
  await server.close()
}
