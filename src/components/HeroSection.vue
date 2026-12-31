<template>
  <header id="hero" class="hero">
    <div class="bg-glow" />
    <div class="bg-grid" />
    <div class="hero-inner">
      <div class="hero-text">
        <div class="badge"><span class="dot" />Quasar 2 · Vue 3 · Pinia · Canvas · D3</div>
        <h1>你好，我是 <span class="text-grad">axy</span><br>一名全栈开发者</h1>
        <p class="subtitle">
          热衷于把复杂系统变得优雅 —— 专注兵棋推演与仿真系统、农业遥感一张图、关系图谱可视化，以及高性能前端工程。
          这里的每个案例都可以当场操作。
        </p>
        <div class="hero-actions">
          <q-btn no-caps unelevated class="btn-primary" label="查看案例演示" icon-right="arrow_forward" @click="goTo('explorer')" />
          <q-btn no-caps outline class="btn-ghost" label="技术栈联动" @click="goTo('tech')" />
        </div>
        <div class="hero-stats mono">
          <span><b>5000+</b> 图节点</span>
          <span><b>3</b> 升级阶段</span>
          <span><b>5</b> 可交互演示</span>
        </div>
      </div>
      <div class="hero-visual">
        <div class="graph-card surf">
          <div class="gc-head">
            <span class="eyebrow">案例关系图 · 实时布局</span>
            <span class="faint">悬停查看共享技术 · 点击切换案例</span>
          </div>
          <CaseGraph height="400px" :on-pick="onPick" />
        </div>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useRouter } from 'vue-router'
import CaseGraph from '@/components/CaseGraph.vue'
import { useLinkStore } from '@/stores/link'

const router = useRouter()
const store = useLinkStore()

function goTo(id) {
  if (router.currentRoute.value.path !== '/') router.push('/')
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
function onPick() {
  document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<style scoped lang="scss">
.hero { position: relative; padding: 72px 24px 40px; overflow: hidden; }
.bg-glow { position: absolute; inset: 0; pointer-events: none; }
.bg-glow::before, .bg-glow::after { content: ''; position: absolute; border-radius: 50%; filter: blur(120px); opacity: .35; }
.bg-glow::before { width: 560px; height: 560px; background: #5b8cff; top: -160px; left: -120px; }
.bg-glow::after { width: 520px; height: 520px; background: #8b5cf6; bottom: -180px; right: -140px; }
.bg-grid { position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(var(--grid-line) 1px, transparent 1px), linear-gradient(90deg, var(--grid-line) 1px, transparent 1px); background-size: 56px 56px; mask-image: radial-gradient(ellipse 80% 60% at 50% 0%, #000 40%, transparent 100%); }
.hero-inner { position: relative; max-width: 1400px; margin: 0 auto; display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; }
.badge { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; letter-spacing: .5px; color: var(--accent-3); background: color-mix(in srgb, var(--accent-3) 10%, transparent); border: 1px solid color-mix(in srgb, var(--accent-3) 30%, transparent); padding: 6px 14px; border-radius: 999px; margin-bottom: 22px; }
.badge .dot { width: 8px; height: 8px; background: #22d3ee; border-radius: 50%; animation: pulse 2s infinite; }
@keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(34, 211, 238, .5); } 70% { box-shadow: 0 0 0 8px rgba(34, 211, 238, 0); } 100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0); } }
h1 { font-size: clamp(36px, 4.6vw, 58px); font-weight: 800; line-height: 1.1; letter-spacing: -2px; margin: 0 0 18px; }
.subtitle { font-size: 16px; color: var(--text-dim); max-width: 520px; margin: 0 0 28px; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.btn-primary { background: var(--grad); color: #fff; padding: 10px 20px; border-radius: 12px; font-weight: 600; }
.btn-ghost { color: var(--text); border-color: var(--border); background: var(--card); padding: 10px 20px; border-radius: 12px; font-weight: 600; }
.hero-stats { display: flex; gap: 22px; margin-top: 28px; font-size: 13px; color: var(--text-dim); }
.hero-stats b { color: var(--text); font-size: 18px; margin-right: 4px; }
.graph-card { padding: 14px 12px 6px; background: color-mix(in srgb, var(--card) 80%, transparent); backdrop-filter: blur(8px); }
.gc-head { display: flex; justify-content: space-between; padding: 0 8px 4px; font-size: 11px; }
@media (max-width: 1000px) { .hero-inner { grid-template-columns: 1fr; } }
</style>
