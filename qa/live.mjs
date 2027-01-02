// 线上站点冒烟检查：打开 https://lovenebula.github.io/axy.github.io/ ，确认渲染、标题、演示与联动。
import { mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { cases } from '../src/data/cases.ts'
import { labs } from '../src/data/labs.ts'
mkdirSync('qa/out', { recursive: true })
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const url = process.argv[2] || 'https://lovenebula.github.io/axy.github.io/'
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--window-size=1440,1000', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()))
page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`) })
await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
await new Promise((r) => setTimeout(r, 3000))
const info = await page.evaluate(() => ({
  title: document.title,
  desc: document.querySelector('meta[name=description]')?.content.slice(0, 30),
  cases: [...document.querySelectorAll('.case-row .row-name')].map((e) => e.textContent),
  heroCanvas: !!document.querySelector('.relief canvas, .case-graph'),
  labLinks: document.querySelectorAll('.lab-rail a').length,
  icon: document.querySelector('link[rel="icon"]')?.href,
  kpi: document.querySelector('.kpi')?.innerText.replace(/\s+/g, ' ').slice(0, 60),
  script: [...document.scripts].map((s) => s.src).filter(Boolean).map((s) => s.split('/').pop()),
}))
console.log(JSON.stringify(info, null, 1))
if (!info.heroCanvas || info.labLinks !== Object.keys(labs).length || info.cases.length !== cases.length) {
  console.error('首页可视化、实验入口或案例数量异常')
  process.exitCode = 1
}
console.log('errors:', errors.length ? errors.join('\n') : 'none')
await page.screenshot({ path: 'qa/out/live-home.png' })
await page.evaluate(() => [...document.querySelectorAll('.case-row')].find((row) => row.textContent.includes('遥感智监'))?.click())
await page.waitForSelector('.map-wrap[data-ready=true]', { timeout: 90000 })
console.log('remote-sensing demo:', await page.evaluate(() => ({
  title: document.querySelector('.demo-title')?.textContent.trim(),
  projects: document.querySelectorAll('.project-card').length,
  plots: document.querySelectorAll('.plot-hit').length,
  warnings: document.querySelectorAll('.warning-card').length,
})))
await page.screenshot({ path: 'qa/out/live-remote-sensing.png' })
console.log('final errors:', errors.length ? [...new Set(errors)].join('\n') : 'none')
await browser.close()
