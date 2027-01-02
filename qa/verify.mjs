// 联动回归验证：对首页的每一条「联动」与每个演示的关键行为做断言。
// 用法：node qa/verify.mjs [baseUrl]
import puppeteer from 'puppeteer-core'
import { cases } from '../src/data/cases.ts'
import { phases } from '../src/data/phases.ts'
import { techs } from '../src/data/techs.ts'
const canvasCount = cases.filter(c=>[c.name,c.short,c.tag,c.summary,...c.techs,...c.techs.map(k=>techs[k]?.name)].join(' ').toLowerCase().includes('canvas')).length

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

await page.click('.graph-card [aria-label="下一张"]')
await page.waitForSelector('.graph-card .q-linear-progress')
check('轮播显示全部案例的技术覆盖', await page.$$eval('.graph-card .q-linear-progress', nodes => nodes.length) === cases.length)
await page.click('.graph-card [aria-label="上一张"]')
await page.waitForSelector('.graph-card canvas')
await page.click('.graph-card [aria-label=上一张]')
await page.waitForSelector('.case-graph')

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
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'MapLibre GL')
  chip?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
})
await sleep(300)
const dimmed = await page.evaluate(() => [...document.querySelectorAll('.case-row')].filter((r) => r.classList.contains('is-dim')).length)
check('联动·悬停技术使无关案例变暗', dimmed >= 3, `dim=${dimmed}`)
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'MapLibre GL')
  chip?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
})

// 4. 联动三：点击技术 → 过滤案例列表（跨组件：矩阵行也应同步高亮）
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.detail .chip')].find((c) => c.textContent.trim() === 'MapLibre GL')
  chip?.click()
})
await sleep(400)
const filtered = await page.evaluate(() => ({
  visible: [...document.querySelectorAll('.case-row')].filter((r) => !r.classList.contains('hidden')).length,
  chip: document.querySelector('.filter-chip')?.textContent.trim() || '',
  hotRow: document.querySelectorAll('.matrix tr.trow.hot').length,
}))
check('联动·点击技术过滤案例并同步矩阵高亮', filtered.visible === cases.filter(c=>c.techs.includes('maplibre')).length && filtered.hotRow === 1, JSON.stringify(filtered))
await page.evaluate(() => document.querySelector('.filter-chip .q-chip__icon--remove')?.click())
await sleep(300)
check('联动·移除过滤后恢复全部案例', await page.evaluate(() => [...document.querySelectorAll('.case-row')].filter((r) => !r.classList.contains('hidden')).length) === cases.length)

// 5. 联动四：时间轴阶段 → 案例高亮
await page.evaluate(() => document.querySelector('[data-phase=p3]').click())
await sleep(300)
const phaseDim = await page.evaluate(() => ({
  dim: [...document.querySelectorAll('.case-row')].filter((r) => r.classList.contains('is-dim')).length,
  badge: document.querySelector('.link-badge')?.textContent.trim() || '',
}))
check('联动·选择阶段后无关案例变暗并显示联动计数', phaseDim.dim === cases.length-phases.find(p=>p.id==='p3').cases.length && phaseDim.badge.includes('1 项联动'), JSON.stringify(phaseDim))
await page.evaluate(() => document.querySelector('[data-phase=p3]').click())

// 6. 联动五：搜索
await page.evaluate(() => {
  const input = document.querySelector('.search input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, 'Canvas')
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(500)
check('联动·搜索 Canvas 和 OffscreenCanvas', await page.evaluate(count => {
  const visible=[...document.querySelectorAll('.case-row:not(.hidden)')]
  return visible.length===count && visible.some(row=>row.innerText.includes('SSE')) && visible.some(row=>row.innerText.includes('兵棋'))
},canvasCount))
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

check('图谱节点数与滑块一致', rg.metrics.includes('节点5000'))
check('A* 加权路线绕行节省成本', await page.evaluate(() =>
  document.querySelector('#lab .controls').innerText.includes('总成本降低 5')))
await page.focus('#lab [role=slider]')
await page.keyboard.press('ArrowLeft')
await page.keyboard.press('ArrowLeft')
await sleep(200)
check('单位成本下两条路线重合', await page.evaluate(() =>
  document.querySelector('#lab .controls').innerText.includes('两条路线重合')))

// 9. 演示：SSE 回放流控触发
await clickByText('.case-row', 'SSE 回放')
await sleep(5000)
const sse = await page.evaluate(() => {
  const kvs = [...document.querySelectorAll('.server .kv')].map((k) => k.textContent.replace(/\s+/g, ' ').trim())
  return { kvs, applied: [...document.querySelectorAll('.c-bot')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()) }
})
const pauseLine = sse.kvs.find((k) => k.includes('暂停信令')) || ''
check('演示·SSE 产生暂停信令并消费切片', parseInt(pauseLine.replace(/\D/g, '')) > 0 && sse.applied.length === 3, JSON.stringify(sse))

// 10. 演示：遥感智监项目 / 地块 / 影像 / 预警联动
await clickByText('.case-row', '遥感智监')
await sleep(1000)
await page.waitForSelector('.map-wrap[data-ready="true"] .maplibregl-canvas')
check('遥感智监加载 MapLibre', await page.evaluate(() => document.querySelectorAll('.viewport .maplibregl-canvas').length===2))
await clickByText('.dates button', '2025-08-11')
await sleep(200)
check('单期影像切换', await page.evaluate(() => !document.querySelector('.globe .divider') && document.querySelector('.dates .chosen')?.textContent.includes('2025-08-11')))
await clickByText('.dates button', '卷帘')
await clickByText('.globe button', '2D')
await page.waitForSelector('.map-wrap[data-mode="2d"]')
await clickByText('.globe button', '3D')
await page.waitForSelector('.map-wrap[data-mode="3d"]')
check('MapLibre 二三维切换后保留地图', await page.evaluate(() => !!document.querySelector('.maplibregl-canvas')))
await clickByText('.project-card', '仓储中心')
await sleep(250)
check('演示·遥感智监项目切换联动地块与预警', await page.evaluate(() => document.querySelector('.globe')?.textContent.includes('C-02') && document.querySelector('.warning-list')?.textContent.includes('工程进度偏差')))
await clickByText('.project-card', '科创园')
await sleep(250)
const imageSwipe = await page.evaluate(() => {
  const line = document.querySelector('.map-wrap .divider')
  const before = line?.style.left
  const input = document.querySelector('.swipe-range')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(input, '73')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return new Promise((resolve) => setTimeout(() => resolve({ before, after: line?.style.left, plots: document.querySelectorAll('.plot-hit').length }), 100))
})
check('演示·遥感智监多期影像卷帘可拖动', imageSwipe.plots === 4 && imageSwipe.before !== imageSwipe.after, JSON.stringify(imageSwipe))
await page.evaluate(() => document.querySelector('.resolve-btn')?.click())
await page.waitForSelector('.confirm-review')
check('复核意见必填', await page.$eval('.confirm-review', el => el.disabled))
await page.type('.q-dialog textarea', '现场核实完成')
await page.evaluate(() => document.querySelector('.confirm-review').click())
await sleep(250)
check('演示·遥感智监预警解除并留痕', await page.evaluate(() => document.querySelector('.warning-list')?.textContent.includes('刚刚') && document.querySelector('.warning-list')?.textContent.includes('现场核实完成')))

// 11. 主题联动：切换浅色后 body 类变化且画布重绘
await page.evaluate(() => { document.querySelector('.theme-switch')?.click() })
await sleep(600)
check('联动·主题切换生效', await page.evaluate(() => document.body.classList.contains('body--light')))
await page.evaluate(() => { document.querySelector('.theme-switch')?.click() })

// 手机布局与交互实验室
await page.setViewport({ width: 390, height: 844 })
await sleep(400)
check('手机端导航和搜索可见', await page.evaluate(() =>
  document.querySelector('.mobile-menu').offsetWidth > 0 && document.querySelector('.search input').offsetWidth > 0 &&
  document.documentElement.scrollWidth <= innerWidth))
await page.click('.mobile-menu')
await page.waitForSelector('.q-drawer .q-slider', { visible: true })
await sleep(350)
check('抽屉显示导航和外观设置', await page.evaluate(() =>
  document.querySelector('.q-drawer').getBoundingClientRect().left < innerWidth &&
  document.querySelectorAll('.q-drawer .q-item').length === document.querySelectorAll('.nav-links .q-tab').length &&
  document.querySelector('.q-drawer').textContent.includes('CSS 样式')))
await page.click('.q-drawer [aria-label="关闭侧栏"]')
await sleep(350)
await clickByText('#about .q-toggle', '动态等高线')
await sleep(150)
const background = () => page.evaluate(() => document.querySelector('.contours').toDataURL())
const paused = await background()
await sleep(220)
check('暂停背景动画', paused === await background())
await clickByText('.case-row', '六边形网格引擎')
await sleep(400)
check('案例切换同步背景色', paused !== await background())
await clickByText('#about .q-tab', '案例联动')
await sleep(450)
check('Quasar 面板同步选中案例', await page.evaluate(() => document.querySelector('#about .q-select')?.innerText.includes('六边形网格引擎')))
await page.goto(base + '#/case/remote-sensing')
await page.waitForSelector('.workflow .layer')
check('手机端遥感智监复核流程', await page.evaluate(() =>
  document.querySelectorAll('.workflow .layer').length === 3 && document.documentElement.scrollWidth <= innerWidth))

// 12. 路由：案例页 + 404
await page.goto(base + '#/case/sse-replay', { waitUntil: 'networkidle0' })
await sleep(2500)
check('案例页渲染并包含 SSE 演示', await page.evaluate(() => document.body.innerText.includes('SSE 回放框架') && !!document.querySelector('.demo-frame')))
await page.click('.case-page a[href*="/lab/sse"]')
await page.waitForSelector('.lab .sse')
check('案例进入独立实验室', page.url().endsWith('#/lab/sse'))
await page.goto(base + '#/lab')
await page.waitForSelector('.lab .rg canvas')
check('实验室默认打开图谱', page.url().endsWith('#/lab/graph'))
await page.goto(base + '#/lab/hexgrid')
await page.waitForSelector('.lab .hex-wrap')
await page.reload()
await page.waitForSelector('.lab .hex-wrap')
check('实验室深链刷新', await page.evaluate(() => document.querySelector('.demo-foot').innerText.includes('30×18')))
await page.goto(base + '#/no-such-path', { waitUntil: 'networkidle0' })
await sleep(600)
check('404 页面', await page.evaluate(() => document.body.innerText.includes('404')))

console.log('\n--- runtime errors ---')
console.log(errors.length ? [...new Set(errors)].join('\n') : 'none')
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
