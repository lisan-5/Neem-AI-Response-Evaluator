import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=process.env.NEEM_URL?null:await preview({preview:{host:'127.0.0.1',port:4272}})
const url=process.env.NEEM_URL||server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:'chrome'})
const checks=[]
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
    const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile})
    page.setDefaultTimeout(12000)
    let release
    const gate=new Promise(resolve=>{release=resolve})
    await page.route('**/assets/index-*.js',async route=>{
      await gate
      await route.continue()
    })
    await page.goto(url,{waitUntil:'commit'})
    const art=page.locator('.exhibit')
    await art.waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const top=()=>art.evaluate(el=>el.getBoundingClientRect().top)
    const start=await top()
    if(mobile){
      const cdp=await page.context().newCDPSession(page)
      const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:195,y}]:[]})
      await touch('touchStart',525)
      for(let y=505;y>=285;y-=20){
        await touch('touchMove',y)
        await page.waitForTimeout(18)
      }
      await page.waitForTimeout(160)
      await touch('touchEnd')
    }else{
      await page.mouse.move(720,415)
      await page.mouse.wheel(0,240)
    }
    await page.waitForFunction(()=>window.scrollY>100)
    await page.waitForTimeout(250)
    const before=await page.evaluate(()=>scrollY)
    const moved=Math.round(start-await top())
    release()
    await page.waitForLoadState('load')
    await page.getByRole('button',{name:'Eval.log'}).click()
    await page.locator('.trace').waitFor()
    const after=await page.evaluate(()=>scrollY)
    console.log(mobile?'Swipe':'Wheel',{before,after,moved})
    checks.push({before,after,moved})
    await page.close()
  }
  for(const {before,after,moved} of checks){
    assert.ok(Math.abs(before-after)<3,'Initial scroll was reset during startup')
    assert.ok(Math.abs(before-moved)<3,'Hero moved against the scroll')
  }
}finally{
  await browser.close()
  server?.httpServer.close()
}
