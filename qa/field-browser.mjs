import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage()
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,200));process.exitCode=1}})
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 await p.setViewport({width:1440,height:1000})
 const base='http://localhost:9101/axy.github.io/#/'
 await p.goto(base+'lab/field')
 await p.waitForSelector('.chart',{timeout:5000})
 await new Promise(r=>setTimeout(r,350))
 console.log(await p.$eval('.info',el=>el.innerText))

 const click=async text=>{await p.evaluate(t=>[...document.querySelectorAll('.demo-tools button')].find(b=>b.innerText.includes(t)).click(),text);await new Promise(r=>setTimeout(r,150))}
 await p.waitForSelector('.plan .maplibregl-canvas')
 await p.waitForSelector('.plan.raised')
 const plan=await p.$('.plan')
 await plan.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 const rect=await plan.boundingBox()
 await p.click('.contour-panel .actions button')
 for(const t of [.38,.62])await p.mouse.click(rect.x+t*rect.width,rect.y+t*rect.height)
 await p.waitForSelector('.contour-panel .summary',{timeout:2000})
 await p.click('.terrain-bar button')
 await p.waitForSelector('.plan:not(.raised)')
 await new Promise(r=>setTimeout(r,600))
 await click('实景模型')
 await p.waitForSelector('.viewer canvas',{timeout:5000})
 await p.waitForSelector('.contour-panel .summary')
 assert.equal(await p.$('.profileCanvas'),null)
 await p.waitForFunction(()=>document.querySelector('.contour-overlay').toDataURL().length>25000,{timeout:6000})
 await new Promise(r=>setTimeout(r,1600))
 const sceneBox=await (await p.$('.viewer canvas')).boundingBox()
 await p.click('.contour-panel .actions button:nth-child(2)')
 assert.equal(await p.$('.contour-panel .summary'),null)
 await p.click('.contour-panel .actions button')
 for(const t of [.4,.6]){
   await p.mouse.click(sceneBox.x+t*sceneBox.width,sceneBox.y+t*sceneBox.height)
   await new Promise(r=>setTimeout(r,220))
 }
 await p.waitForSelector('.contour-panel .summary',{timeout:3000})
 const summary=()=>p.$eval('.contour-panel .summary',el=>el.innerText)
 const old=await summary()
 await p.evaluate(()=>{
   const el=document.querySelectorAll('.contour-panel input')[1]
   el.value='10';el.dispatchEvent(new Event('change'))
 })
 assert.notEqual(await summary(),old)
 console.log('contour selection passed',old,await summary())
 const geo=await p.evaluate(async()=>{
   const old=URL.createObjectURL
   let blob
   URL.createObjectURL=b=>{blob=b;return old(b)}
   try{document.querySelector('.summary button').click()}finally{URL.createObjectURL=old}
   return JSON.parse(await blob.text())
 })
 assert.ok(geo.features.length>0)
 for(const line of geo.features){
   assert.equal(line.properties.elevation_m%10,0)
   assert.ok(Number.isFinite(line.properties.length_m) && line.properties.length_m>0)
   assert.ok(line.geometry.coordinates.every(([x,y,z])=>x>116&&x<117&&y>41&&y<42&&z===line.properties.elevation_m))
 }
 await click('样带分析')
 await p.select('.field select','1')
 await p.waitForSelector('.legendBar .active')
 assert.equal(await p.$$eval('.legendBar .active',els=>els.length),10)
 const png=await p.evaluate(()=>{
   const original=HTMLAnchorElement.prototype.click
   let href
   HTMLAnchorElement.prototype.click=function(){href=this.href}
   try{[...document.querySelectorAll('.transect header button')].find(b=>b.innerText.includes('PNG')).click()}
   finally{HTMLAnchorElement.prototype.click=original}
   return href?.startsWith('data:image/png') && href.length>5000
 })
 assert.ok(png)
 await p.click('.legendBar button:nth-child(3)')
 assert.equal(await p.$$eval('.legendBar .active',els=>els.length),9)
 await p.click('.legendSwitchBtn:last-child')
 await p.evaluate(()=>document.querySelector('.profileCanvas').scrollIntoView({block:'center',behavior:'instant'}))
 const graph=await (await p.$('.profileCanvas')).boundingBox()
 await p.mouse.move(graph.x+graph.width*.7,graph.y+180)
 await p.waitForSelector('.canvasTooltip',{timeout:3000})
 await p.evaluate(()=>document.querySelector('.viewer').scrollIntoView({block:'center',behavior:'instant'}))
 await new Promise(r=>setTimeout(r,1200))
 const scene=await (await p.$('.viewer canvas')).boundingBox()
 await click('开始绘制')
 for(const x of [.4,.6]){
   await p.mouse.click(scene.x+x*scene.width,scene.y+scene.height*.5)
   await new Promise(r=>setTimeout(r,350))
 }
 await p.waitForSelector('.profileCanvas',{timeout:3000})
 console.log('3D drawing passed')
 await click('地图剖面联看')
 await p.waitForSelector('.stage.focus',{timeout:2000})
 await click('退出全屏')
 await click('返回地形沙盘')
 await p.click('.toolbar input[type=checkbox]')
 await p.evaluate(()=>document.querySelector('.field .map').scrollIntoView({block:'center',behavior:'instant'}))
 const map=await (await p.$('.field .map')).boundingBox()
 assert.doesNotMatch(await p.$eval('.demo-tools',el=>el.innerText),/坡度|坡向|卷帘/)
 for(const x of [.2,.7])await p.mouse.click(map.x+x*map.width,map.y+120)
 const value=()=>p.$eval('.angles span:last-child',el=>parseFloat(el.querySelector('b').innerText))
 const grade=await value()
 await click('反向')
 assert.equal(Math.abs(grade+await value()),0)
 await p.evaluate(()=>{const orig=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>window.csv=t);return orig(b)}})
 await click('CSV')
 assert.equal(await p.evaluate(()=>window.csv.split('\n').length),202)
 await p.evaluateOnNewDocument(()=>{
   Object.defineProperty(navigator,'onLine',{value:false})
 })
 await p.setViewport({width:390,height:844,isMobile:true})
 await p.goto('about:blank')
 await p.goto(base+'case/field')
 await p.waitForSelector('.case-page .chart',{timeout:4000})
 await p.click('.mobile-view')
 await p.waitForSelector('.viewer canvas',{timeout:5000})
 await p.waitForFunction(()=>document.querySelector('.controls')?.textContent.includes('DEM 起伏')&&!document.querySelector('.scene .state'),{timeout:6000})
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('field browser passed')
}finally{await browser.close()}
