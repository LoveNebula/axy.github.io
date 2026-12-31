// 本地 QA 脚本：用本机 Chrome 打开开发服务器，收集控制台错误并截图。
// 用法：node qa/shot.mjs [baseUrl]
import puppeteer from 'puppeteer-core'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://localhost:9100/axy.github.io/'
const out = resolve('qa/out')
mkdirSync(out, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,1000', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 })

const logs = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`))

async function shot(name) { await page.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name) }

await page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise((r) => setTimeout(r, 2500))
await shot('01-home-top')
await page.evaluate(() => document.getElementById('explorer')?.scrollIntoView())
await new Promise((r) => setTimeout(r, 1500))
await shot('02-explorer')

// 逐个切换案例，给每个演示截图并记录 FPS
const ids = ['hexgrid', 'relation-graph', 'sse-replay', 'agriculture-credit', 'showcase']
for (const id of ids) {
  await page.evaluate((id) => {
    const el = [...document.querySelectorAll('.case-row')].find((r) => r.textContent.includes({ hexgrid: '六边形', 'relation-graph': 'RelationGraph', 'sse-replay': 'SSE', 'agriculture-credit': '农业信贷', showcase: '本站' }[id]))
    el?.click()
  }, id)
  await new Promise((r) => setTimeout(r, 2500))
  await shot(`03-case-${id}`)
  if (id === 'agriculture-credit') {
    const demo = await page.$('.demo-frame')
    await demo?.screenshot({ path: `${out}/03-demo-agriculture-full.png` })
  }
}
const fps = await page.evaluate(() => document.querySelector('.fps')?.textContent)
console.log('fps badge:', fps)

// 技术栈 / 时间轴
await page.evaluate(() => document.getElementById('tech')?.scrollIntoView())
await new Promise((r) => setTimeout(r, 800))
await shot('04-tech')
await page.evaluate(() => document.getElementById('timeline')?.scrollIntoView())
await new Promise((r) => setTimeout(r, 600))
await shot('05-timeline')

// 主题切换
await page.evaluate(() => window.scrollTo(0, 0))
await page.evaluate(() => { const b = [...document.querySelectorAll('.site-header button')]; b[b.length - 1]?.click() })
await new Promise((r) => setTimeout(r, 800))
await shot('06-light')

// 案例页
await page.goto(base + '#/case/relation-graph', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 3000))
await shot('07-case-page')
await page.goto(base + '#/case/sse-replay', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 3000))
await shot('08-case-sse')

// 移动端
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 })
await page.goto(base, { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 1500))
await shot('09-mobile')
await page.goto(base + '#/case/agriculture-credit', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 1200))
await page.evaluate(() => document.querySelector('.demo-section')?.scrollIntoView())
await new Promise((r) => setTimeout(r, 400))
await shot('10-mobile-agriculture')

console.log('\n--- console issues ---')
console.log(logs.length ? [...new Set(logs)].join('\n') : 'none')
await browser.close()
