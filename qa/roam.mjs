import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {itinerary} from '../src/lib/itinerary.ts'

for(const id of ['S1','S2','S3','P1','P2','P3']){
  const r=itinerary(JSON.parse(readFileSync('public/field/routes/'+id+'.json')))
  assert.ok(r.total>0)
  assert.deepEqual(r.locate(0).coord,r.coords[0])
  assert.deepEqual(r.locate(r.total).coord,r.coords.at(-1))
  r.stations.forEach((s,i)=>assert.equal(r.locate(s.metres).station,i))
  console.log(id,r.stations.length-1,Math.round(r.total))
}
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>{console.error(e);process.exitCode=1})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,200));process.exitCode=1}})
  await page.setViewport({width:1440,height:1000})
  await page.goto('http://localhost:9101/axy.github.io/#/lab/field?tool=roam')
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const click=async text=>{await page.evaluate(t=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim().endsWith(t))?.click(),text);await wait(180)}
  const position=()=>page.$eval('.strip input',el=>Number(el.value))
  await page.waitForSelector('.roam .viewer canvas',{timeout:7000})
  await page.waitForSelector('.strip')
  await wait(900)
  await click('动态漫游')
  await wait(700)
  await click('暂停')
  const d=await position()
  assert.ok(d>0)
  await wait(250)
  assert.equal(await position(),d)
  await click('轨迹展示')
  await click('S15')
  assert.ok(await position()>500)
  for(const [theme,i] of [['土壤实习','S'],['植物实习','P']]){
    await click(theme)
    for(const [j,day] of ['第一天','第二天','第三天'].entries()){
      await click(day)
      await page.waitForFunction(prefix=>document.querySelector('.stations button:nth-child(2)')?.innerText.startsWith(prefix),{timeout:3500},i+(j+1))
    }
  }
  await click('P311')
  assert.ok(await position()>1000)
  await page.setViewport({width:390,height:844})
  await wait(300)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await click('等高线分析')
  await page.waitForSelector('.contour-panel',{timeout:3500})
  assert.equal(await page.$('.roam'),null)
  console.log('route browser passed')
}finally{await browser.close()}
