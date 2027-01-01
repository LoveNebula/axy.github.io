import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage()
 p.on('pageerror',e=>{console.error(e.message);process.exitCode=1})
 const wait=ms=>new Promise(r=>setTimeout(r,ms))
 const base='http://localhost:9101/axy.github.io/#/'
 await p.setViewport({width:360,height:800,isMobile:true,hasTouch:true})
 for(const route of ['','case/wargame','case/hexgrid','case/relation-graph','case/sse-replay','case/remote-sensing','case/field','case/showcase',...['graph','hexgrid','canvas','wargame','sse','gis','field','field?tool=roam'].map(s=>'lab/'+s)]){
   await p.goto(base+route)
   await wait(650)
   for(const width of [320,390]){
     await p.setViewport({width,height:844,isMobile:true,hasTouch:true})
     await wait(130)
     const issues=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('.demo-frame,.demo-body,.demo-head,.demo-tools,.lab .workspace,.lab .tabs .q-tabs__content,.case-page,.stage,.field-nav,.roam')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth]))
     assert.deepEqual(issues,[],route+' '+width+' '+JSON.stringify(issues))
   }
   if(route==='lab/field'){
      await p.click('.expand')
      await wait(340)
      assert.ok(await p.$('.stage.focus'))
      assert.ok(await p.$eval('.stage',e=>e.clientWidth===e.scrollWidth))
      await p.click('.expand')
   }
 }
 console.log('Mobile widths passed')
} finally{await b.close()}
