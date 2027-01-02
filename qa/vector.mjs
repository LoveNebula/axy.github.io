import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage()
await p.setViewport({width:1440,height:960})
p.on('pageerror',e=>console.error(e))
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
await p.goto('http://localhost:9101/axy.github.io/#/lab/vector')
const stats=()=>p.$eval('.bench',el=>el.innerText)
await p.waitForSelector('.bench')
try{
await p.waitForSelector('.run:enabled',{timeout:10000})
console.log(await stats())
await p.click('.run')
await p.waitForFunction(()=>document.querySelector('.bench footer').innerText.includes('P95'),{timeout:30000})
assert.match(await stats(),/10,000,000/)
console.log(await stats())
await p.click('.bench header button:nth-of-type(2)')
await p.waitForFunction(()=>Number(document.querySelectorAll('.stats strong')[1].textContent.replaceAll(',',''))>10000 && document.querySelector('.stats strong').textContent==='14.2')
await new Promise(r=>setTimeout(r,800))
console.log(await p.$eval('.stats',el=>el.innerText))
const box=await (await p.$('.bench .view')).boundingBox()
for(let i=0;i<80;i++){
  await p.mouse.click(box.x+box.width/2+(i%10)*12,box.y+box.height/2+Math.floor(i/10)*12)
  if(await p.$eval('.bench .tip',el=>el.textContent.includes('#')))break
}
assert.match(await p.$eval('.bench .tip',el=>el.textContent),/#\d+/)
await p.setViewport({width:390,height:844})
await new Promise(r=>setTimeout(r,800))
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.click('.bench header button:first-of-type')
await new Promise(r=>setTimeout(r,1000))
await (await p.$('.bench')).screenshot({path:'qa/out/vector.png'})
}finally{console.log(await stats())}
}finally{await b.close()}
