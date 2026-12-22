import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {preview} from 'vite'
const server=process.env.NEEM_URL?null:await preview({preview:{host:'127.0.0.1',port:4288}})
const origin=new URL(process.env.NEEM_URL||server.resolvedUrls.local[0]).origin
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({reducedMotion:'reduce'})
  p.setDefaultTimeout(8000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/auth/v1/**',async route=>{
    const url=new URL(route.request().url())
    if(url.pathname.endsWith('signup')){
      assert.equal(url.searchParams.get('redirect_to'),origin+'/confirm')
      return route.fulfill({json:{id:'test',email:'test@example.org',identities:[]}})
    }
    if(url.pathname.endsWith('recover')){
      assert.equal(url.searchParams.get('redirect_to'),origin+'/reset-password')
      return route.fulfill({json:{}})
    }
    return route.fulfill({status:400,json:{code:'invalid_credentials',message:'Invalid login credentials'}})
  })
  for(const path of ['/signup','/login']){
    await p.goto(origin+path)
    await p.locator('main form').waitFor()
    assert.equal(await p.locator('.board,.signal').count(),0)
    assert.equal(await p.getByText('Resend confirmation').count(),0)
    for(const width of [1440,820,390,320]){
      await p.setViewportSize({width,height:width>800?900:790})
      await p.evaluate(()=>document.fonts.ready)
      await p.screenshot({path:'qa-results'+path+width+'.png'})
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
    }
    await p.getByLabel('Email',{exact:true}).fill('test@example.org')
    await p.locator('[name=password]').fill('a-test-password')
    await p.getByRole('button',{name:'Show password'}).click()
    assert.equal(await p.locator('[name=password]').getAttribute('type'),'text')
    await p.locator('button[type=submit]').click()
    if(path==='/signup')await p.getByText('Check your inbox').waitFor()
    else await p.getByRole('alert').waitFor()
  }
  await p.getByText('Forgot password?').click()
  await p.getByLabel('Email',{exact:true}).fill('test@example.org')
  await p.locator('button[type=submit]').click()
  await p.getByText('Check your inbox').waitFor()
  await p.goto(origin+'/reset-password#error=access_denied&error_code=otp_expired')
  await p.getByRole('alert').waitFor()
  assert.equal(await p.locator('[name=password]').count(),0)
  await p.goto(origin+'/#history/signup')
  await p.waitForURL(origin+'/signup')
  assert.deepEqual(errors,[])
  console.log('Auth routes, input controls, signup, error handling and recovery passed')
}finally{await browser.close();server?.httpServer.close()}
