<template>
  <header id="hero" class="hero">
    <div class="bg-glow" />
    <div class="bg-grid" />
    <div class="hero-inner">
      <div class="hero-text">
        <div class="badge"><span class="dot" />Web GIS &nbsp; / &nbsp; TypeScript &nbsp; / &nbsp; 数据可视化</div>
        <h1>你好，我是爱星云<br><span class="text-grad">让空间数据动起来</span></h1>
        <p class="subtitle">
          我是一名全栈开发者，专注于地图和交互可视化。沿山脊追踪一条等高线，或走进五千个节点的网络，看看数据如何变成可操作的图形。
        </p>
        <p class="text-body2 q-mb-md">项目与实践源自 <strong class="text-primary">CoderFly</strong>，感谢支持。</p>
        <div class="hero-actions">
          <q-btn no-caps unelevated class="btn-primary" label="查看案例演示" icon-right="arrow_forward" @click="goTo('explorer')" />
          <q-btn no-caps outline class="btn-ghost" label="技术实验室" icon="science" to="/lab" />
          <q-btn no-caps flat label="关于我" icon="person_outline" @click="goTo('about')" />
        </div>
        <div class="hero-stats mono">
          <span><b>13</b> 互动实验</span>
          <span><b>11</b> 地理栅格</span>
          <span><b>8,000</b> 图谱节点上限</span>
        </div>
      </div>
      <q-card flat bordered class="graph-card">
        <q-toolbar class="q-px-md">
          <q-avatar size="34px" color="primary" text-color="white" :icon="views[slide].icon" />
          <q-toolbar-title class="text-subtitle1 text-weight-bold">{{ views[slide].title }}</q-toolbar-title>
          <q-badge outline color="primary">{{ slide + 1 }} / {{ views.length }}</q-badge>
        </q-toolbar>
        <q-separator />
        <q-carousel v-model="slide" animated :swipeable="slide!==0" infinite class="bg-transparent" height="350px">
          <q-carousel-slide :name="0" class="q-pa-none">
            <!-- 首屏骨架：异步组件加载完成前显示静态占位，避免白屏 -->
            <div v-if="!vizReady" class="viz-skeleton">
              <div class="sk-grid" />
              <div class="sk-hill" />
              <span class="sk-text">正在加载地形可视化…</span>
            </div>
            <component :is="ReliefPreview" v-else-if="supported" @unavailable="supported=false"/>
            <component :is="CaseGraph" v-else height="350px" :on-pick="onPick" />
          </q-carousel-slide>
          <q-carousel-slide :name="1" class="column no-wrap justify-evenly">
            <div v-for="item in ranking" :key="item.id">
              <div class="row justify-between items-center q-mb-xs">
                <span>{{ item.short }}</span>
                <span class="mono dim">{{ item.techs.length }} 项技术</span>
              </div>
              <q-linear-progress rounded size="8px" :value="item.techs.length / ranking[0].techs.length" :style="{ color: item.color }" />
            </div>
          </q-carousel-slide>
          <q-carousel-slide :name="2" class="column no-wrap justify-center">
            <q-item-label overline class="dim">{{ store.selectedCase.tag }} · {{ store.selectedCase.role }}</q-item-label>
            <div class="text-h6 q-my-sm">{{ store.selectedCase.name }}</div>
            <p class="dim">{{ store.selectedCase.demoDesc }}</p>
            <q-btn rounded unelevated color="primary" class="self-start" icon-right="arrow_forward" label="打开当前案例" :to="'/case/' + store.selectedCaseId" />
          </q-carousel-slide>
          <q-carousel-slide v-if="supported" :name="3" class="q-pa-none">
            <div v-if="!vizReady" class="viz-skeleton">
              <div class="sk-grid" />
              <span class="sk-text">正在加载关系图…</span>
            </div>
            <component :is="CaseGraph" v-else height="350px" :on-pick="onPick" />
          </q-carousel-slide>
        </q-carousel>
        <q-separator />
        <q-card-actions align="between">
          <q-btn round flat icon="chevron_left" aria-label="上一张" @click="slide = (slide + views.length - 1) % views.length" />
          <span class="text-caption dim">{{ views[slide].hint }}</span>
          <q-btn round flat icon="chevron_right" aria-label="下一张" @click="slide = (slide + 1) % views.length" />
        </q-card-actions>
      </q-card>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { cases } from '@/data/cases'
import { useLinkStore } from '@/stores/link'

// 首屏性能：ReliefPreview 引入 WebGL2 + geotiff（约 100KB），CaseGraph 引入 d3-force（约 30KB）。
// 等首屏骨架渲染完成、浏览器空闲后再异步 import 真正的可视化组件。
const ReliefPreview = ref(null)
const CaseGraph = ref(null)
const vizReady = ref(false)
onMounted(() => {
  const load = () => {
    Promise.all([import('./ReliefPreview.vue'), import('./CaseGraph.vue')]).then(([r, g]) => {
      ReliefPreview.value = r.default
      CaseGraph.value = g.default
      vizReady.value = true
    })
  }
  // requestIdleCallback 优先，setTimeout 兜底（Safari）
  if ('requestIdleCallback' in window) {
    ;(window as any).requestIdleCallback(load, { timeout: 1500 })
  } else {
    setTimeout(load, 200)
  }
})

const store = useLinkStore()
const slide = ref(0)
const ranking = [...cases].sort((a, b) => b.techs.length - a.techs.length)
const supported = ref(true)
const graphView = { icon: 'hub', title: '案例关系图', hint: '点选节点查看案例 · 数字为技术项数' }
const views = computed(() => [
  supported.value ? { icon: 'terrain', title: '坝上 · 数字高程模型', hint: '左右拖动旋转 · 滑动高亮等高线' } : graphView,
  { icon: 'bar_chart', title: '技术覆盖', hint: '按每个案例使用的技术数量排序' },
  { icon: 'play_circle', title: '当前案例', hint: '跟随案例探索器同步切换' },
  ...(supported.value ? [graphView] : []),
])

function goTo(id) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
}
function onPick() {
  goTo('explorer')
}
</script>

<style scoped lang="scss">
.hero { position: relative; padding: clamp(38px,5vw,84px) 24px 54px; overflow: hidden; }
.bg-glow { position: absolute; inset: 0; pointer-events: none; }
.bg-glow::before, .bg-glow::after { content: ''; position: absolute; border-radius: 50%; filter: blur(130px); }
.bg-glow::before { width: 620px; height: 620px; background: #5b8cff; top: -180px; left: -140px; opacity: .2; animation: drift1 14s ease-in-out infinite alternate; }
.bg-glow::after { width: 560px; height: 560px; background: #8b5cf6; bottom: -200px; right: -160px; opacity: .16; animation: drift2 18s ease-in-out infinite alternate; }
@keyframes drift1 { to { transform: translate(50px, 30px) scale(1.08); } }
@keyframes drift2 { to { transform: translate(-40px, -30px) scale(1.12); } }
.bg-grid { position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px); background-size: 56px 56px; mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, #000 40%, transparent 100%); }
.hero-inner { position: relative; max-width: 1352px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, .9fr) minmax(0,1.1fr); gap: 48px; align-items: center; }
.badge { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: .5px; color: var(--accent-3); background: color-mix(in srgb, var(--accent-3) 10%, transparent); border: 1px solid color-mix(in srgb, var(--accent-3) 30%, transparent); padding: 6px 14px; border-radius: 999px; margin-bottom: 22px; backdrop-filter: blur(6px); }
.badge .dot { width: 8px; height: 8px; background: #22d3ee; border-radius: 50%; animation: pulse 2s infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(34, 211, 238, .5); } 70% { box-shadow: 0 0 0 8px rgba(34, 211, 238, 0); } 100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0); } }
h1 { font-size: clamp(38px, 4.2vw, 64px); font-weight: 800; line-height: 1.16; letter-spacing: -1.4px; margin: 0 0 18px; }
.subtitle { font-size: 16px; color: var(--text-dim); line-height: 1.75; max-width: 530px; margin: 0 0 12px; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.btn-primary { background: var(--grad); color: #fff; padding: 12px 24px; border-radius: 13px; font-weight: 600; box-shadow: 0 8px 24px -8px rgba(91, 140, 255, .6); transition: transform .2s ease, box-shadow .2s ease; }
.btn-primary:hover { transform: translateY(-2px); box-shadow: 0 14px 32px -10px rgba(91, 140, 255, .7); }
.btn-ghost { color: var(--text); border-color: var(--border); background: color-mix(in srgb, var(--card) 60%, transparent); padding: 12px 24px; border-radius: 13px; font-weight: 600; transition: transform .2s ease, border-color .2s ease; }
.btn-ghost:hover { transform: translateY(-2px); border-color: var(--accent); }
.hero-stats { display: flex; gap: 26px; margin-top: 30px; font-size: 13px; color: var(--text-dim); }
.hero-stats b { color: var(--text); font-size: 19px; margin-right: 4px; }
.graph-card { border-radius: 22px; overflow: hidden; border-color: var(--border); background: color-mix(in srgb, var(--card) 82%, transparent); box-shadow: var(--shadow-lg); position: relative; }
.graph-card::before { content: ''; position: absolute; inset: 0; border-radius: 22px; padding: 1px; background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 45%, transparent), transparent 40%, transparent 70%, color-mix(in srgb, var(--accent-2) 40%, transparent)); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; pointer-events: none; }
@media (max-width: 1000px) { .hero-inner { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) {
  .hero { padding: 36px 16px 30px; }
  .hero-inner { gap: 26px; }
  h1 { font-size: clamp(27px, 8vw, 40px); letter-spacing: -1px; }
  .subtitle { font-size: 15px; line-height: 1.8; }
  .hero-stats { justify-content: space-between; gap: 4px; font-size: 11px; }
  .hero-stats b { display: block; }
  .hero-actions .q-btn { padding: 9px 12px; }
}
.graph-card .q-card__actions { flex-wrap: nowrap; }
.graph-card .text-caption { text-align: center; line-height: 1.5; }
@media (max-width: 370px) {
  .graph-card .q-toolbar__title { font-size: 14px; padding: 0 6px; }
  .graph-card .text-caption { font-size: 11px; }
}
.graph-card .q-carousel { background-image: radial-gradient(circle, #839ad427 1px, transparent 1.3px), radial-gradient(ellipse at center, #4167e215, transparent 75%); background-size: 20px 20px, cover; }
@media (max-width: 520px) {
  .hero-actions { gap: 8px; }
  .hero-actions .q-btn { padding: 8px 10px; font-size: 13px; }
  .hero-actions .q-btn:last-child { display: none; }
}
.hero .text-grad{background-image:linear-gradient(100deg,var(--accent-3),var(--accent) 58%,var(--accent-2))}
/* 首屏可视化占位骨架：纯 CSS 渐变，零 JS 依赖，秒出 */
.viz-skeleton{position:relative;width:100%;height:350px;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 70%,#1e637340,transparent 65%),linear-gradient(145deg,#10233ecc,#061320f2)}
.sk-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(125,211,252,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(125,211,252,.06) 1px,transparent 1px);background-size:24px 24px;mask-image:radial-gradient(ellipse 70% 60% at 50% 60%,#000 30%,transparent 80%)}
.sk-hill{position:absolute;inset:auto 0 0;height:60%;background:linear-gradient(180deg,transparent,rgba(34,211,238,.18));clip-path:polygon(0 100%,0 65%,12% 50%,25% 60%,38% 35%,52% 48%,65% 28%,78% 42%,90% 30%,100% 45%,100% 100%);animation:hill-pulse 3s ease-in-out infinite}
.sk-text{position:relative;color:#9cb7d1;font-size:13px;letter-spacing:.5px}
@keyframes hill-pulse{0%,100%{opacity:.6}50%{opacity:1}}
.hero-text .text-body2{font-size:12px;color:var(--text-faint);margin-bottom:24px}
.graph-card{box-shadow:0 22px 85px #0516323b;background:var(--card)}
.graph-card .q-toolbar{height:54px}
@media(max-width:600px){.hero-inner{gap:24px}.graph-card .q-carousel{height:290px!important}.hero-stats{margin-top:22px}.hero-actions .q-btn{min-height:44px}.badge{font-size:11px;letter-spacing:0}}
</style>
