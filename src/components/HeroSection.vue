<template>
  <header id="hero" class="hero">
    <div class="bg-glow" />
    <div class="bg-grid" />
    <div class="hero-inner">
      <div class="hero-text">
        <div class="badge"><span class="dot" />Vue 3 · Quasar · Web GIS · Canvas</div>
        <h1>你好，我是 <span class="text-grad">爱星云</span><br>用代码呈现空间与数据</h1>
        <p class="subtitle">
          我是一名全栈开发者，专注于 Web GIS 和交互可视化。在这里，你可以对比两期遥感影像、探索五千个节点的网络，或改一个参数，看看路径如何改变。
        </p>
        <p class="text-body2 q-mb-md">本站所有项目与实践均源自 <strong class="text-primary">CoderFly</strong>，在此特别致谢。</p>
        <div class="hero-actions">
          <q-btn no-caps unelevated class="btn-primary" label="查看案例演示" icon-right="arrow_forward" @click="goTo('explorer')" />
          <q-btn no-caps outline class="btn-ghost" label="技术实验室" icon="science" to="/lab" />
          <q-btn no-caps flat label="关于我" icon="person_outline" @click="goTo('about')" />
        </div>
        <div class="hero-stats mono">
          <span><b>5000</b> 图节点</span>
          <span><b>3</b> 升级阶段</span>
          <span><b>5</b> 可交互演示</span>
        </div>
      </div>
      <q-card flat bordered class="graph-card">
        <q-toolbar class="q-px-md">
          <q-avatar size="34px" color="primary" text-color="white" :icon="views[slide].icon" />
          <q-toolbar-title class="text-subtitle1 text-weight-bold">{{ views[slide].title }}</q-toolbar-title>
          <q-badge outline color="primary">{{ slide + 1 }} / {{ views.length }}</q-badge>
        </q-toolbar>
        <q-separator />
        <q-carousel v-model="slide" animated swipeable infinite class="bg-transparent" height="350px">
          <q-carousel-slide :name="0" class="q-pa-none">
            <CaseGraph height="350px" :on-pick="onPick" />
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

<script setup>
import { ref } from 'vue'
import { cases } from '@/data/cases'
import { useLinkStore } from '@/stores/link'
import CaseGraph from '@/components/CaseGraph.vue'

const store = useLinkStore()
const slide = ref(0)
const ranking = [...cases].sort((a, b) => b.techs.length - a.techs.length)
const views = [
  { icon: 'hub', title: '案例关系图', hint: '点选节点查看案例 · 数字为技术项数' },
  { icon: 'bar_chart', title: '技术覆盖', hint: '按每个案例使用的技术数量排序' },
  { icon: 'play_circle', title: '当前案例', hint: '跟随案例探索器同步切换' },
]

function goTo(id) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
}
function onPick() {
  goTo('explorer')
}
</script>

<style scoped lang="scss">
.hero { position: relative; padding: 72px 24px 40px; overflow: hidden; }
.bg-glow { position: absolute; inset: 0; pointer-events: none; }
.bg-glow::before, .bg-glow::after { content: ''; position: absolute; border-radius: 50%; filter: blur(120px); opacity: .22; }
.bg-glow::before { width: 560px; height: 560px; background: #5b8cff; top: -160px; left: -120px; }
.bg-glow::after { width: 520px; height: 520px; background: #8b5cf6; bottom: -180px; right: -140px; }
.bg-grid { position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px); background-size: 56px 56px; mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, #000 40%, transparent 100%); }
.hero-inner { position: relative; max-width: 1400px; margin: 0 auto; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 48px; align-items: center; }
.badge { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: .5px; color: var(--accent-3); background: color-mix(in srgb, var(--accent-3) 10%, transparent); border: 1px solid color-mix(in srgb, var(--accent-3) 30%, transparent); padding: 6px 14px; border-radius: 999px; margin-bottom: 22px; }
.badge .dot { width: 8px; height: 8px; background: #22d3ee; border-radius: 50%; animation: pulse 2s infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(34, 211, 238, .5); } 70% { box-shadow: 0 0 0 8px rgba(34, 211, 238, 0); } 100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0); } }
h1 { font-size: clamp(36px, 4.1vw, 56px); font-weight: 800; line-height: 1.24; letter-spacing: -2px; margin: 0 0 18px; }
.subtitle { font-size: 16px; color: var(--text-dim); line-height: 1.8; max-width: 530px; margin: 0 0 12px; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.btn-primary { background: var(--grad); color: #fff; padding: 10px 20px; border-radius: 12px; font-weight: 600; }
.btn-ghost { color: var(--text); border-color: var(--border); background: var(--card); padding: 10px 20px; border-radius: 12px; font-weight: 600; }
.hero-stats { display: flex; gap: 22px; margin-top: 28px; font-size: 13px; color: var(--text-dim); }
.hero-stats b { color: var(--text); font-size: 18px; margin-right: 4px; }
.graph-card { border-radius: 22px; overflow: hidden; border-color: var(--border); background: color-mix(in srgb, var(--card) 80%, transparent); box-shadow: var(--shadow); }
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
</style>
