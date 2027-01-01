import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try {
  const p = await browser.newPage()
  p.on('pageerror',e=>console.log(e.message))
  p.setDefaultTimeout(5000)
  await p.setViewport({width:375,height:667})
  await p.setRequestInterception(true)
  p.on('request',r=>r.url().includes('meting') ? r.abort() : r.continue())
  await p.evaluateOnNewDocument(()=>{
    const AudioClass = window.Audio; window.Audio = function() {
      return window.testAudio=new AudioClass()
    }
  })
  await p.goto(process.argv[2] || 'http://localhost:9101/axy.github.io/',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('.mini-play')
  await p.click('.mini-play')
  await p.waitForSelector('.music-player .err')
  await p.$eval('.music-player input[type=file]',input=>{
    // Six seconds of silent PCM.
    const bytes = new Uint8Array(96044)
    const view = new DataView(bytes.buffer)
    bytes.set(new TextEncoder().encode('RIFF    WAVEfmt                     data'))
    for(const [i,n] of [[4,96036],[16,16],[24,8000],[28,16000],[40,96000]]) view.setUint32(i,n,true)
    for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(i,n,true)
    const dt=new DataTransfer()
    for(const name of ['a','b','bad'])dt.items.add(new File([name==='bad'?'bad':bytes],name+'.wav',{type:'audio/wav'}))
    input.files=dt.files
    input.dispatchEvent(new Event('change'))
  })
  await p.waitForFunction(()=>window.testAudio?.currentTime>0)
  await p.click('.mini-play')
  await p.waitForFunction(()=>window.testAudio.paused)
  await p.click('.music-player .progress-row .q-slider')
  await p.waitForFunction(()=>window.testAudio.currentTime>=2)
  await p.click('.mini-play')
  await p.waitForFunction(()=>!window.testAudio.paused)
  await p.click('.music-player .controls button:last-child')
  await p.waitForFunction(()=>document.querySelector('.mini-title').textContent==='b.wav' && window.testAudio.currentTime>0)
  await p.click('.music-player .controls button:last-child')
  await p.waitForSelector('.music-player .err')
  assert.equal(await p.$eval('.mini-title',e=>e.textContent),'bad.wav')
  console.log('Player offline, playback, pause, seek, resume, next and invalid file passed')
} finally { await browser.close() }
