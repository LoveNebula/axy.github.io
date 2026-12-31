import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try {
 const page = await browser.newPage()
 page.on('pageerror',e=>{console.error(e); process.exitCode=1})
 await page.setViewport({width:1440,height:1000})
 await page.goto('http://localhost:9101/axy.github.io/#/lab/hexgrid')
 await page.waitForSelector('.hex-map .leaflet-tile',{timeout:3000})
 const wait = ms => new Promise(r=>setTimeout(r,ms))
 await wait(500)
 const box = await (await page.$('.hex-wrap')).boundingBox()
 const metrics = ()=>page.$eval('.demo-foot',el=>el.innerText)
 console.log(box,await metrics())

 const before = await metrics()
 await page.mouse.move(box.x+box.width*.25,box.y+200)
 await page.mouse.move(box.x+box.width*.75,box.y+200,{steps:30})
 await wait(100)
 console.log(await metrics())
 assert.equal(before.split('瓦片')[0],(await metrics()).split('瓦片')[0])
 const toggle = async label => {
   await page.evaluate(label=>[...document.querySelectorAll('.demo-tools .q-toggle,.demo-tools button')].find(el=>el.textContent.includes(label)).click(), label)
   await wait(120)
 }
 await toggle('代价等时圈')
 assert.match(await metrics(),/可达 [1-9]/)
 await toggle('平顶')
 await page.click('.hex-map .leaflet-control-zoom-in')
 await wait(350)
 const center = [box.x+box.width/2,box.y+210]
 await page.mouse.move(...center)
 await wait(100)
 const axial = (await metrics()).match(/axial\([^)]+\)/)[0]
 await toggle('编辑障碍')
 const tilesBefore = (await metrics()).split('瓦片')[0]
 await page.mouse.click(...center)
 await wait(100)
 assert.match(await metrics(), /障碍\s+1/)
 assert.equal((await metrics()).split('瓦片')[0],tilesBefore)
 await page.mouse.down()
 await page.mouse.move(center[0]+65,center[1]+30,{steps:15})
 await wait(150)
 await page.mouse.up()
 await wait(400)
 await page.mouse.move(center[0]+66,center[1]+30)
 await wait(100)
 console.log(axial,await metrics())
 assert.ok((await metrics()).includes(axial))
 console.log('budget, flat orientation, zoom, editing and pan passed')
} finally {await browser.close()}
