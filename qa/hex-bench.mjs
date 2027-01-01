import ts from 'typescript'
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'

const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
const source = name => ts.transpile(readFileSync(new URL('../src/lib/' + name + '.ts', import.meta.url), 'utf8'), {target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext})
const hex = moduleUrl(source('hex'))
const theme = moduleUrl(source('theme'))
const render = moduleUrl(source('hexRender').replace("'./hex'", JSON.stringify(hex)).replace("'./theme'", JSON.stringify(theme)))
const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try {
  const page = await browser.newPage()
  console.table(await page.evaluate(async ({hex,theme,render}) => {
    const { buildGrid } = await import(hex)
    const { drawMap, fitGrid, fixedBoard } = await import(render)
    const { palette } = await import(theme)
    const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    ctx.canvas.width = 1080
    ctx.canvas.height = 420
    return [[26,15],[30,18],[50,30]].map(([cols, rows])=>{
      const cells = buildGrid(cols,rows)
      const points = [...cells.values()]
      const opts = { ...fitGrid(1080,420,cells,false), pal:palette(), flat:false, path:points.slice(0,20) }
      const board=fixedBoard(cells)
      function elapsed(index) {
        const t = performance.now()
        for (let i=0;i<30;i++) {
          drawMap(ctx,1080,420,cells,{...opts,...(index===2?board(ctx,1080,420,opts.pal):{}),overlay:index===1,hover:points[i]})
          ctx.getImageData(0,0,1,1)
        }
        return (performance.now()-t)/30
      }
      const samples = [[],[],[]]
      for(let i=0;i<8;i++) for(const index of [i%3,(i+1)%3,(i+2)%3]) {
        const ms = elapsed(index)
        if(i) samples[index].push(ms)
      }
      const [fullMs,overlayMs,cachedMs] = samples.map(a=>+a.sort((a,b)=>a-b)[3].toFixed(3))
      return {cells:cells.size,fullMs,overlayMs,cachedMs}
    })
  }, {hex,theme,render}))
} finally { await browser.close() }
