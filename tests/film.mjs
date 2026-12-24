import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
import sharp from 'sharp'

const server=process.env.NEEM_URL?null:await preview({preview:{host:'127.0.0.1',port:4321}})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(60000)
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{if(req.url().endsWith('/neem-film.mp4'))requests.push(req)})
  await page.goto(process.env.NEEM_URL||server.resolvedUrls.local[0])
  const trigger=page.locator('.film-trigger')
  const film=page.locator('dialog.cinema')
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width>1000?920:844})
    await trigger.waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const a=await trigger.boundingBox(),b=await page.locator('.view-tools').boundingBox()
    assert.ok(a.x+a.width<=b.x)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await sharp(await page.screenshot()).resize(Math.min(width,850)).toFile('qa-results/film-home'+width+'.png')
  }
  assert.equal(requests.length,0)
  await trigger.click()
  await film.waitFor()
  await page.waitForFunction(()=>document.querySelector('.cinema video').currentTime>0)
  const info=await film.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration])
  console.log('Playing',info)
  assert.deepEqual(info.slice(0,2),[1920,1080])
  assert.ok(Math.abs(info[2]-48)<0.2)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('.cinema video').hasAttribute('src'))
  assert.ok(await trigger.evaluate(el=>document.activeElement===el))
  await page.setViewportSize({width:1360,height:880})
  const poster=page.locator('.film-poster')
  await poster.scrollIntoViewIfNeeded()
  await poster.locator('img').evaluate(img=>img.decode())
  await sharp(await poster.screenshot()).resize(780).toFile('qa-results/film-poster.png')
  await poster.click()
  await page.waitForFunction(()=>document.querySelector('.cinema video').currentTime>0)
  await sharp(await page.screenshot()).resize(780).toFile('qa-results/film-player.png')
  await film.getByLabel('Close film').click()
  await film.waitFor({state:'hidden'})
  await poster.click()
  await film.getByText('Explore case 17').click()
  await page.locator('.details').waitFor()
  assert.equal(new URL(page.url()).hash,'#demo/cases/16')
  assert.deepEqual(errors,[])
  console.log('No preload, both entry points, controls, focus and case 17 passed')
}finally{
  await browser.close()
  await server?.close()
}