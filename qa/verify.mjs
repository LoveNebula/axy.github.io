// 联动回归验证：对首页的每一条「联动」与每个演示的关键行为做断言。
// 用法：node qa/verify.mjs [baseUrl]
import puppeteer from 'puppeteer-core'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const base = process.argv[2] || 'http://localhost:9100/axy.github.io/'
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--window-size=1440,1000', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 1000 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

const results = []
const check = (name, ok, extra = '') => { results.push({ name, ok, extra }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  → ' + extra : ''}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clickByText = (sel, text) => page.evaluate((sel, text) => {
  const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(text))
  if (!el) return false
  el.click(); return true
}, sel, text)

await page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 })
await sleep(2000)

// 1. 基础渲染
check('首页渲染', await page.evaluate(() => !!document.querySelector('#explorer') && document.body.innerText.includes('案例探索器')))

// 2. 联动一：选择案例 → 详情 / 技术栈 / 关系图标题同步
await clickByText('.case-row', '六边形网格引擎')
await sleep(800)
check('联动·选中案例切换详情', await page.evaluate(() => document.querySelector('.detail h3')?.textContent.includes('六边形网格引擎')))
const hexState = await page.evaluate(() => ({
  path: [...document.querySelectorAll('.metric')].find((m) => m.textContent.includes('路径'))?.textContent || '',
  title: document.querySelector('.demo-title')?.textContent || '',
}))
check('演示·六边形默认存在可达路径', /步/.test(hexState.path) && !/不可达/.test(hexState.path), hexState.path.replace(/\s+/g, ' '))

// 3. 联动二：悬停技术 → 无关案例变暗
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'Leaflet')
  chip?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
})
await sleep(300)
const dimmed = await page.evaluate(() => [...document.querySelectorAll('.case-row')].filter((r) => r.classList.contains('is-dim')).length)
check('联动·悬停技术使无关案例变暗', dimmed >= 3, `dim=${dimmed}`)
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'Leaflet')
  chip?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
})

// 4. 联动三：点击技术 → 过滤案例列表（跨组件：矩阵行也应同步高亮）
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'Leaflet')
  chip?.click()
})
await sleep(400)
const filtered = await page.evaluate(() => ({
  visible: [...document.querySelectorAll('.case-row')].filter((r) => !r.classList.contains('hidden')).length,
  chip: document.querySelector('.filter-chip')?.textContent.trim() || '',
  hotRow: document.querySelectorAll('.matrix tr.trow.hot').length,
}))
check('联动·点击技术过滤案例并同步矩阵高亮', filtered.visible === 2 && filtered.hotRow === 1, JSON.stringify(filtered))
await page.evaluate(() => document.querySelector('.filter-chip .q-chip__icon--remove')?.click())
await sleep(300)
check('联动·移除过滤后恢复全部案例', await page.evaluate(() => [...document.querySelectorAll('.case-row')].filter((r) => !r.classList.contains('hidden')).length === 6))

// 5. 联动四：时间轴阶段 → 案例高亮
await page.evaluate(() => document.querySelectorAll('.phase-card')[2]?.click())
await sleep(300)
const phaseDim = await page.evaluate(() => ({
  dim: [...document.querySelectorAll('.case-row')].filter((r) => r.classList.contains('is-dim')).length,
  badge: document.querySelector('.link-badge')?.textContent.trim() || '',
}))
check('联动·选择阶段后无关案例变暗并显示联动计数', phaseDim.dim === 3 && phaseDim.badge.includes('联动'), JSON.stringify(phaseDim))
await page.evaluate(() => document.querySelectorAll('.phase-card')[2]?.click())

// 6. 联动五：搜索
await page.evaluate(() => {
  const input = document.querySelector('.search input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, 'Canvas')
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(500)
check('联动·搜索过滤案例', await page.evaluate(() => [...document.querySelectorAll('.case-row')].filter((r) => !r.classList.contains('hidden')).length === 3))
await page.evaluate(() => {
  const input = document.querySelector('.search input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, '')
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(300)

// 7. 演示：兵棋推演真的在推进
await clickByText('.case-row', '兵棋推演系统')
await sleep(3000)
const wg = await page.evaluate(() => ({
  tick: Number(document.querySelector('.wg-tick .big')?.textContent || 0),
  events: document.querySelectorAll('.log-row').length,
  fps: document.querySelector('.fps')?.textContent.trim(),
}))
check('演示·兵棋推演持续推进并产生战报', wg.tick > 2 && wg.events > 1, JSON.stringify(wg))

// 8. 演示：关系图谱有内容（采样画布中心区域非背景像素）
await clickByText('.case-row', 'RelationGraph')
await sleep(4000)
const rg = await page.evaluate(() => {
  const c = document.querySelector('.rg canvas')
  const ctx = c.getContext('2d')
  const d = ctx.getImageData(0, 0, c.width, c.height).data
  let nonBg = 0, total = 0
  for (let i = 0; i < d.length; i += 4 * 97) { total++; if (d[i] + d[i + 1] + d[i + 2] > 90) nonBg++ }
  return { ratio: +(nonBg / total).toFixed(3), w: c.width, h: c.height, metrics: document.querySelector('.demo-foot')?.textContent.replace(/\s+/g, ' ').slice(0, 140) }
})
check('演示·关系图谱节点铺满画面（非背景像素）', rg.ratio > 0.05, JSON.stringify(rg))

// 9. 演示：SSE 回放流控触发
await clickByText('.case-row', 'SSE 回放')
await sleep(5000)
const sse = await page.evaluate(() => {
  const kvs = [...document.querySelectorAll('.server .kv')].map((k) => k.textContent.replace(/\s+/g, ' ').trim())
  return { kvs, applied: [...document.querySelectorAll('.c-bot')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()) }
})
const pauseLine = sse.kvs.find((k) => k.includes('暂停信令')) || ''
check('演示·SSE 产生暂停信令并消费切片', parseInt(pauseLine.replace(/\D/g, '')) > 0 && sse.applied.length === 3, JSON.stringify(sse))

// 10. 演示：农业遥感项目 / 地块 / 影像 / 预警联动
await clickByText('.case-row', '农业信贷遥感监测')
await sleep(1000)
await clickByText('.project-card', '仓储中心')
await sleep(250)
check('演示·农业项目切换联动地块与预警', await page.evaluate(() => document.querySelector('.map-wrap')?.textContent.includes('C-02') && document.querySelector('.warning-list')?.textContent.includes('工程进度偏差')))
await clickByText('.project-card', '冬小麦')
await sleep(250)
const agriSwipe = await page.evaluate(() => {
  const line = document.querySelector('.map-wrap line')
  const before = line?.getAttribute('x1')
  const input = document.querySelector('.swipe-range')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, '73')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return new Promise((resolve) => setTimeout(() => resolve({ before, after: line?.getAttribute('x1'), plots: document.querySelectorAll('.plot-hit').length }), 100))
})
check('演示·农业多期影像卷帘可拖动', agriSwipe.plots === 4 && agriSwipe.before !== agriSwipe.after, JSON.stringify(agriSwipe))
await page.evaluate(() => document.querySelector('.resolve-btn')?.click())
await sleep(250)
check('演示·农业预警解除并留痕', await page.evaluate(() => document.querySelector('.warning-list')?.textContent.includes('刚刚') && document.querySelector('.warning-list')?.textContent.includes('现场核实完成')))

// 11. 主题联动：切换浅色后 body 类变化且画布重绘
await page.evaluate(() => { const b = [...document.querySelectorAll('.site-header button')]; b[b.length - 1]?.click() })
await sleep(600)
check('联动·主题切换生效', await page.evaluate(() => document.body.classList.contains('body--light')))
await page.evaluate(() => { const b = [...document.querySelectorAll('.site-header button')]; b[b.length - 1]?.click() })

// 11. 路由：案例页 + 404
await page.goto(base + '#/case/sse-replay', { waitUntil: 'networkidle0' })
await sleep(2500)
check('案例页渲染并包含 SSE 演示', await page.evaluate(() => document.body.innerText.includes('SSE 回放框架') && !!document.querySelector('.demo-frame')))
await page.goto(base + '#/no-such-path', { waitUntil: 'networkidle0' })
await sleep(600)
check('404 页面', await page.evaluate(() => document.body.innerText.includes('404')))

console.log('\n--- runtime errors ---')
console.log(errors.length ? [...new Set(errors)].join('\n') : 'none')
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
