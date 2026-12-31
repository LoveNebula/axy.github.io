// 从 public/icons/favicon.svg 生成站点使用的 PNG 与 ICO，避免依赖本机图像软件。
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const svg = readFileSync(resolve('public/icons/favicon.svg'), 'utf8')
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
const pngs = new Map()

for (const size of [16, 32, 96, 128, 180]) {
  const page = await browser.newPage()
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 })
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:transparent}svg{display:block;width:100%;height:100%}</style>${svg}`)
  const filename = size === 180 ? 'apple-icon-180x180.png' : `favicon-${size}x${size}.png`
  const path = resolve('public/icons', filename)
  await page.screenshot({ path, omitBackground: true })
  pngs.set(size, readFileSync(path))
  await page.close()
}
await browser.close()

// Windows ICO 可直接内嵌 PNG：文件头 + 目录项 + PNG 数据。
const images = [16, 32].map((size) => ({ size, data: pngs.get(size) }))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(images.length, 4)
let offset = header.length + images.length * 16
const entries = images.map(({ size, data }) => {
  const entry = Buffer.alloc(16)
  entry.writeUInt8(size, 0)
  entry.writeUInt8(size, 1)
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(data.length, 8)
  entry.writeUInt32LE(offset, 12)
  offset += data.length
  return entry
})
writeFileSync(resolve('public/favicon.ico'), Buffer.concat([header, ...entries, ...images.map((item) => item.data)]))
console.log('Generated favicon.ico and PNG icons from public/icons/favicon.svg')
