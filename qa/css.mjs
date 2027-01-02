import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import { artNames } from '../src/data/cssArt.ts'
import { cssEffects } from '../src/data/cssEffects.ts'
import { labs } from '../src/data/labs.ts'
import { validate } from '../src/lib/experiment.ts'

assert.throws(()=>validate('css',{twist:91}))
assert.throws(()=>validate('canvas',{lineWidth:1.22}))
assert.equal(validate('canvas',{lineWidth:1.2}).lineWidth,1.2)
assert.throws(()=>validate('css',{design:'invalid'}))
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.evaluateOnNewDocument(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async code=>window.copied=code}})
    const create=URL.createObjectURL.bind(URL)
    URL.createObjectURL=blob=>{
      if(blob.type==='text/html')blob.text().then(s=>window.exported=s)
      return create(blob)
    }
    document.addEventListener('click',e=>{if(e.target.download)e.preventDefault()},true)
  })
  const width=async n=>{
    await page.setViewport({width:n,height:850})
    await new Promise(r=>setTimeout(r,250))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await width(1440)
  await page.goto(process.argv[2] || 'http://localhost:9101/axy.github.io/')
  await page.waitForSelector('.feature')
  assert.equal((await page.$$('.lab-rail a')).length,Object.keys(labs).length)
  await page.click('.filters button:last-child')
  assert.ok(await page.$('.lab-rail a[href$="/lab/css"]'))
  await page.click('.feature')
  await page.waitForSelector('.studio select')
  assert.equal((await page.$$('.fx-card')).length,cssEffects.length+Object.keys(artNames).length)
  await page.$eval('.fx-title button',b=>b.click())
  await page.reload()
  await page.waitForSelector('.fx-title button[aria-pressed="true"]')
  await page.click('.css-tools > button')
  assert.equal((await page.$$('.fx-card')).length,1)
  await page.click('.css-tools > button')
  for (const id of Object.keys(artNames)){
    await page.select('.studio select',id)
    assert.ok(await page.$eval('.paper [role=img] i',el=>getComputedStyle(el).animationName!=='none'),id)
  }
  await page.click('.palette button:nth-child(3)')
  await page.click('.studio .play')
  await page.click('.studio .primary')
  await page.click('.tools button:nth-child(2)')
  await page.waitForFunction(()=>window.exported?.includes(window.copied))
  const preview=await browser.newPage()
  await preview.setContent(await page.evaluate(()=>window.exported))
  assert.equal((await preview.$$('.art-bubbles i')).length,14)
  assert.equal(await preview.$eval('.art-bubbles i',e=>getComputedStyle(e).animationPlayState),'paused')
  await preview.close()
  for(const w of [320,390,768])await width(w)
  await page.click('.studio a')
  await page.waitForSelector('.lab .studio select')
  assert.equal(await page.$eval('.studio select',el=>el.value),'bubbles')
  assert.equal(await page.$eval('.studio .hue',el=>el.value),'287')
  for(const w of [320,390,1440])await width(w)
  assert.deepEqual(errors,[])
  console.log('CSS gallery, favorites, 12 recipes, HTML export, parameter handoff and widths passed')
} finally {await browser.close()}
