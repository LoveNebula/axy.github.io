import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage()
const counts={}
p.on('response',r=>{
 const key=['img_w','cva_w','/Image/','/terrain/','/ObliquePhotographyModel/'].find(k=>r.url().includes(k))
 if(key){const tag=key+' '+r.status()+' '+r.headers()['content-type'];counts[tag]=(counts[tag]||0)+1}
})
p.on('pageerror',e=>{console.error(e.name);process.exitCode=1})
await p.setViewport({width:1440,height:900,deviceScaleFactor:.75})
await p.goto('http://localhost:9101/axy.github.io/#/lab/field')
const wait=n=>new Promise(r=>setTimeout(r,n))
await p.waitForSelector('.plan .maplibregl-canvas')
await p.click('.view-toggle')
await p.waitForSelector('.expand')
await p.click('.expand')
await p.waitForSelector('.layer-toggle')
await p.click('.layer-toggle')
await p.waitForSelector('[data-layer=img]',{timeout:7000})
await wait(3500)
console.log(await p.$eval('.layers',e=>e.innerText))
if(process.env.LAYER_SHOT)await p.screenshot({path:process.env.LAYER_SHOT})
for(const id of ['site','cva','img','dem','model']){
 const selector='[data-layer='+id+']'
 await p.click(selector)
 await wait(id==='model'?2800:350)
 assert.equal(await p.$eval(selector,el=>el.checked),id==='model')
 console.log(id,await p.$eval(selector,el=>[el.checked,el.parentElement.textContent]))
 await p.click(selector)
 await wait(200)
}
console.log(counts)
for(const key of ['img_w 200 image','cva_w 200 image','/Image/ 200 image','/terrain/ 200 application/octet-stream','/ObliquePhotographyModel/ 200 application/octet-stream']){
 assert.ok(Object.keys(counts).some(k=>k.startsWith(key)),key)
}
await p.click('.sources button:last-child')
await p.waitForFunction(()=>document.querySelector('.controls').textContent.includes('DEM'))
await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true})
await p.waitForSelector('.expand')
await p.click('.expand')
await p.waitForSelector('.layer-toggle')
await p.click('.layer-toggle')
await p.waitForSelector('[data-layer=site]')
assert.ok(await p.$eval('.layers',e=>e.getBoundingClientRect().right<=innerWidth && e.scrollWidth<=e.clientWidth))
await p.click('[data-layer=site]')
assert.equal(await p.$eval('[data-layer=site]',e=>e.checked),false)
}finally{await b.close()}
