<template>
  <DemoFrame title="CSS · 现代样式实验室" :fps="fps" color="#22d3ee">
    <template #tools>
      <q-select v-model="scene" dense outlined size="sm" :options="sceneOptions" emit-value map-options label="场景" style="min-width:150px" />
      <q-toggle dense v-model="reduceMotion" label="减弱动效" />
      <q-btn flat dense icon="refresh" label="重播" @click="replay++" />
    </template>

    <div class="css-stage" :key="replay" :class="{ 'reduce-motion': reduceMotion }">
      <!-- 1 · 玻璃拟态 + backdrop-filter + 渐变文字 -->
      <section v-show="scene === 'glass'" class="pane">
        <div class="pane-h"><span class="eyebrow">Glassmorphism</span><h3>backdrop-filter · 玻璃拟态</h3></div>
        <div class="glass-grid">
          <div class="glass-card" v-for="i in 6" :key="i" :style="{ '--i': i }">
            <div class="glass-blob" />
            <strong>Card {{ i }}</strong>
            <p>背景模糊与饱和，透过卡片看到后方的彩色光斑。</p>
          </div>
        </div>
      </section>

      <!-- 2 · 渐变与锥形渐变 + color-mix + mask -->
      <section v-show="scene === 'gradient'" class="pane">
        <div class="pane-h"><span class="eyebrow">Gradient & Mix</span><h3>conic-gradient · color-mix</h3></div>
        <div class="mix-grid">
          <div class="mix-swatch" v-for="(c, i) in mixColors" :key="i" :style="{ '--a': c.a, '--b': c.b }">
            <span class="swatch-disc" />
            <code>{{ c.label }}</code>
          </div>
        </div>
        <div class="conic-row">
          <div class="conic" v-for="n in 4" :key="n" :style="{ '--s': n }"><span>{{ n * 25 }}%</span></div>
        </div>
      </section>

      <!-- 3 · 容器查询 + :has() 父选择器 -->
      <section v-show="scene === 'container'" class="pane">
        <div class="pane-h"><span class="eyebrow">Container Query</span><h3>@container · :has()</h3></div>
        <div class="cq-demo">
          <div class="cq-box" :style="{ width: cqWidth + 'px' }">
            <article class="cq-card">
              <img src="" alt="" class="cq-thumb" />
              <div class="cq-body">
                <h4>随容器宽度响应</h4>
                <p>拖动下方滑块，卡片布局在窄 / 宽容器间切换，而非视口。</p>
                <div class="cq-actions"><button>详情</button><button>收藏</button></div>
              </div>
            </article>
          </div>
          <q-slider v-model="cqWidth" :min="260" :max="680" :step="1" label class="q-mt-md" />
          <div class="cq-note">容器宽度 {{ cqWidth }}px · 阈值 460px 处切换为纵向布局</div>
        </div>
        <div class="has-demo">
          <div class="has-item">悬停看父级联动</div>
          <div class="has-item">:has() 让父元素感知子状态</div>
          <div class="has-item">无需 JS 即可高亮整行</div>
        </div>
      </section>

      <!-- 4 · 滚动驱动动画 + 视差 -->
      <section v-show="scene === 'scroll'" class="pane">
        <div class="pane-h"><span class="eyebrow">Scroll-driven</span><h3>animation-timeline: scroll()</h3></div>
        <div class="scroll-track thin-scroll">
          <div class="scroll-progress" />
          <div class="scroll-box">
            <div class="para" v-for="i in 8" :key="i" :style="{ '--d': (i % 4) }">
              <div class="para-disc" /><span>元素 {{ i }} · 随滚动进入动画</span>
            </div>
          </div>
        </div>
        <p class="hint-text">在轨道内滚动，观察元素入场、进度条填充与视差位移 —— 全部由 CSS 驱动，无 JS 滚动监听。</p>
      </section>

      <!-- 5 · 3D 变换 + perspective -->
      <section v-show="scene === '3d'" class="pane">
        <div class="pane-h"><span class="eyebrow">3D Transform</span><h3>perspective · rotate3d</h3></div>
        <div class="cube-wrap" :style="{ '--tilt': tilt + 'deg' }">
          <div class="cube" :class="{ spin: spinning }">
            <div class="face f1" /><div class="face f2" /><div class="face f3" />
            <div class="face f4" /><div class="face f5" /><div class="face f6" />
          </div>
        </div>
        <div class="row q-gutter-sm q-mt-md items-center">
          <q-toggle v-model="spinning" label="自动旋转" />
          <q-slider v-model="tilt" :min="0" :max="90" label class="col" />
        </div>
      </section>

      <!-- 6 · 排版新特性 -->
      <section v-show="scene === 'type'" class="pane">
        <div class="pane-h"><span class="eyebrow">Typography</span><h3>text-wrap · clamp · 变量字体</h3></div>
        <div class="type-demo">
          <h2 class="balanced">text-wrap: balance 让多行标题在换行时保持均衡美观。</h2>
          <p class="fluid">clamp() 让字号在最小与最大之间随视口平滑缩放，无需媒体查询。</p>
          <p class="nowrap-demo">这一行用 text-wrap: nowrap 配合省略号处理超长文本：aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</p>
          <p class="vfont">可变字体 weight 从 100 到 900 连续过渡，用 font-variation-settings 精确控制。</p>
        </div>
      </section>

      <!-- 7 · 子网格 -->
      <section v-show="scene === 'grid'" class="pane">
        <div class="pane-h"><span class="eyebrow">Grid Subgrid</span><h3>subgrid · 对齐跨卡片</h3></div>
        <div class="subgrid-wrap">
          <div class="sg-item" v-for="i in 6" :key="i">
            <h4>标题 {{ i }}</h4>
            <p>卡片高度与下方操作行跨卡片对齐，得益于 subgrid。</p>
            <button>操作</button>
          </div>
        </div>
      </section>

      <!-- 8 · 滤镜与混合模式 -->
      <section v-show="scene === 'filter'" class="pane">
        <div class="pane-h"><span class="eyebrow">Filter & Blend</span><h3>filter · mix-blend-mode</h3></div>
        <div class="blend-row">
          <div class="blend-target" v-for="b in blends" :key="b.mode" :style="{ '--bm': b.mode, '--hue': b.hue }">
            <div class="blend-overlay" /><span>{{ b.mode }}</span>
          </div>
        </div>
        <div class="filter-row">
          <div class="fimg" v-for="f in filters" :key="f.filter" :style="{ '--f': f.filter }"><span>{{ f.filter }}</span></div>
        </div>
      </section>
    </div>

    <template #metrics>
      <span class="mono">纯 CSS 驱动</span>
      <span class="mono">合成层 <b>{{ gpuLayer }}</b></span>
      <span class="mono">动效开关已按 prefers-reduced-motion 降级</span>
    </template>
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

// 场景由参数面板控制，但顶部 tools 也提供快捷切换（二者同步）。
const scene = param('scene', 'glass')
const reduceMotion = param('reduceMotion', false)
const spinning = param('spinning', true)

const fps = ref(0)
const replay = ref(0)
const cqWidth = ref(460)
const tilt = ref(24)

// 仅统计页面刷新率（本实验几乎无 JS 动画，FPS 接近显示器刷新率）。
let raf = 0
let frames = 0
let last = performance.now()
let disposed = false
function loop(t) {
  if (disposed) return
  frames++
  if (t - last >= 1000) {
    fps.value = Math.round((frames * 1000) / (t - last))
    frames = 0
    last = t
  }
  raf = requestAnimationFrame(loop)
}

const gpuLayer = ref<number | string>('—')
function countGpuLayers() {
  // 粗略统计使用 transform/opacity/filter 可合成加速的元素数量
  const n = document.querySelectorAll('.css-stage .glass-card, .css-stage .cube, .css-stage .para, .css-stage .conic, .css-stage .glass-blob').length
  gpuLayer.value = n || '—'
}

const sceneOptions = [
  { label: '玻璃拟态', value: 'glass' },
  { label: '渐变与混色', value: 'gradient' },
  { label: '容器查询', value: 'container' },
  { label: '滚动驱动', value: 'scroll' },
  { label: '3D 变换', value: '3d' },
  { label: '排版', value: 'type' },
  { label: '子网格', value: 'grid' },
  { label: '滤镜混合', value: 'filter' },
]

const mixColors = [
  { a: '#5b8cff', b: '#22d3ee', label: 'color-mix 80/20' },
  { a: '#8b5cf6', b: '#f472b6', label: 'color-mix 60/40' },
  { a: '#f59e0b', b: '#38bdf8', label: 'color-mix 40/60' },
  { a: '#16a34a', b: '#facc15', label: 'color-mix 50/50' },
]

const blends = [
  { mode: 'multiply', hue: '200deg' },
  { mode: 'screen', hue: '150deg' },
  { mode: 'overlay', hue: '280deg' },
  { mode: 'difference', hue: '30deg' },
  { mode: 'color-dodge', hue: '340deg' },
  { mode: 'soft-light', hue: '120deg' },
]

const filters = [
  { filter: 'blur' },
  { filter: 'hue-rotate' },
  { filter: 'saturate' },
  { filter: 'grayscale' },
  { filter: 'contrast' },
  { filter: 'sepia' },
]

// 场景切换时刷新合成层统计
watch(scene, () => {
  requestAnimationFrame(countGpuLayers)
})

onMounted(() => {
  disposed = false
  raf = requestAnimationFrame(loop)
  requestAnimationFrame(countGpuLayers)
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(raf)
})
</script>

<style scoped>
.css-stage { min-height: 420px; padding: 18px; }
.pane { animation: fade-in .4s ease both; }
@keyframes fade-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
.pane-h { display: flex; align-items: baseline; gap: 14px; margin-bottom: 16px; }
.pane-h h3 { font-size: 18px; margin: 0; font-weight: 700; }
.eyebrow { font-size: 11px; letter-spacing: 1.5px; color: var(--accent-3); text-transform: uppercase; }
.hint-text, .cq-note { color: var(--text-dim); font-size: 12px; margin-top: 10px; line-height: 1.7; }

/* ── 1 玻璃拟态 ─────────────────────────── */
.glass-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.glass-card {
  position: relative; overflow: hidden; border-radius: 16px; padding: 20px;
  color: #fff; isolation: isolate;
  background: linear-gradient(135deg, color-mix(in srgb, #ffffff 12%, transparent), color-mix(in srgb, #ffffff 3%, transparent));
  border: 1px solid color-mix(in srgb, #ffffff 30%, transparent);
  backdrop-filter: blur(14px) saturate(1.4);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  box-shadow: 0 12px 32px -12px rgba(0, 0, 0, .45);
  transition: transform .25s ease;
}
.glass-card:hover { transform: translateY(-4px); }
.glass-card strong { font-size: 16px; }
.glass-card p { font-size: 12px; opacity: .82; margin: 6px 0 0; line-height: 1.6; }
.glass-blob {
  position: absolute; width: 130px; height: 130px; border-radius: 50%; z-index: -1;
  filter: blur(36px); opacity: .85;
  background: hsl(calc(var(--i) * 60deg) 90% 62%);
  top: calc(var(--i) * 8% - 20px); left: calc(var(--i) * 12% - 20px);
  animation: blob-float 6s ease-in-out infinite alternate;
}
@keyframes blob-float { to { transform: translate(18px, 14px) scale(1.15); } }
/* 玻璃拟态需要一个彩色背景，否则看不到 blur */
.pane:has(.glass-card) { background: radial-gradient(circle at 20% 20%, #5b8cff55, transparent 45%), radial-gradient(circle at 80% 70%, #f472b655, transparent 45%), #0d1736; padding: 18px; border-radius: 16px; }

/* ── 2 渐变与混色 ─────────────────────────── */
.mix-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.mix-swatch { display: grid; place-items: center; gap: 8px; padding: 16px; border-radius: 14px; background: var(--bg-soft); }
.swatch-disc {
  width: 64px; height: 64px; border-radius: 50%;
  background: conic-gradient(from 0deg, var(--a), color-mix(in srgb, var(--a) 50%, var(--b)), var(--b), var(--a));
  animation: spin-disc 5s linear infinite;
}
@keyframes spin-disc { to { transform: rotate(360deg); } }
.mix-swatch code { font-size: 11px; color: var(--text-dim); }
.conic-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 14px; }
.conic {
  aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center;
  background: conic-gradient(#5b8cff, #22d3ee, #8b5cf6, #f472b6, #5b8cff);
  animation: spin-disc calc(6s - var(--s) * 1s) linear infinite;
}
.conic span { color: #fff; font-weight: 700; text-shadow: 0 1px 4px rgba(0,0,0,.5); }

/* ── 3 容器查询 + :has ─────────────────────────── */
.cq-demo { container-type: inline-size; }
.cq-box { container-type: inline-size; width: 100%; }
.cq-card { display: flex; gap: 16px; align-items: center; background: var(--bg-soft); border: 1px solid var(--border); border-radius: 16px; padding: 16px; }
.cq-thumb { width: 110px; height: 110px; border-radius: 12px; flex: none; background: linear-gradient(135deg, #5b8cff, #8b5cf6); }
.cq-body h4 { margin: 0 0 6px; font-size: 16px; }
.cq-body p { font-size: 12px; color: var(--text-dim); margin: 0 0 10px; line-height: 1.6; }
.cq-actions { display: flex; gap: 8px; }
.cq-actions button { font: inherit; font-size: 12px; padding: 6px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; }
.cq-actions button:first-child { background: var(--grad); border-color: transparent; color: #fff; }
@container (max-width: 460px) {
  .cq-card { flex-direction: column; text-align: center; }
  .cq-thumb { width: 100%; height: 90px; }
  .cq-actions { justify-content: center; }
}
.has-demo { display: flex; flex-direction: column; gap: 8px; margin-top: 16px; }
.has-item { padding: 12px 16px; border-radius: 10px; background: var(--bg-soft); border: 1px solid var(--border); font-size: 13px; transition: background .2s; }
.has-item:hover { background: var(--card-hover); }
/* :has() —— 悬停任意子项，整组高亮背景 */
.has-demo:has(.has-item:hover) { padding: 8px; border-radius: 12px; background: color-mix(in srgb, var(--accent) 8%, transparent); }
.has-demo:has(.has-item:hover) .has-item { border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }
.has-demo:has(.has-item:hover) .has-item:not(:hover) { opacity: .55; }

/* ── 4 滚动驱动动画 ─────────────────────────── */
.scroll-track { position: relative; height: 320px; overflow-y: auto; border: 1px solid var(--border); border-radius: 16px; background: var(--bg-soft); }
.scroll-progress {
  position: sticky; top: 0; left: 0; height: 4px; z-index: 2;
  background: var(--grad); transform-origin: left;
  animation: progress-grow linear both;
  animation-timeline: scroll(nearest); animation-range: 0% 100%;
}
@keyframes progress-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.scroll-box { padding: 14px 18px 24px; display: flex; flex-direction: column; gap: 12px; }
.para { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 10px; background: var(--card); border: 1px solid var(--border); animation: para-in linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
.para-disc { width: 14px; height: 14px; border-radius: 50%; background: hsl(calc(var(--d) * 90deg) 80% 60%); flex: none; }
@keyframes para-in { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: none; } }

/* ── 5 3D 变换 ─────────────────────────── */
.cube-wrap { perspective: 900px; display: grid; place-items: center; padding: 30px 0; }
.cube { position: relative; width: 120px; height: 120px; transform-style: preserve-3d; transform: rotateX(var(--tilt, 24deg)) rotateY(0deg); }
.cube.spin { animation: cube-spin 10s linear infinite; }
@keyframes cube-spin { from { transform: rotateX(var(--tilt, 24deg)) rotateY(0); } to { transform: rotateX(var(--tilt, 24deg)) rotateY(360deg); } }
.face { position: absolute; inset: 0; border: 1px solid color-mix(in srgb, #fff 40%, transparent); background: color-mix(in srgb, #5b8cff 45%, transparent); }
.f1 { transform: translateZ(60px); }
.f2 { transform: rotateY(180deg) translateZ(60px); }
.f3 { transform: rotateY(90deg) translateZ(60px); }
.f4 { transform: rotateY(-90deg) translateZ(60px); }
.f5 { transform: rotateX(90deg) translateZ(60px); }
.f6 { transform: rotateX(-90deg) translateZ(60px); }

/* ── 6 排版 ─────────────────────────── */
.type-demo { display: flex; flex-direction: column; gap: 14px; max-width: 760px; }
.balanced { text-wrap: balance; font-size: clamp(20px, 2.6vw, 28px); line-height: 1.4; margin: 0; }
.fluid { font-size: clamp(15px, 1.6vw, 20px); color: var(--text-dim); }
.nowrap-demo { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; background: var(--bg-soft); padding: 10px 14px; border-radius: 8px; font-size: 13px; }
.vfont { font-variation-settings: 'wght' 620; font-size: 17px; color: var(--text); }

/* ── 7 子网格 ─────────────────────────── */
.subgrid-wrap { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.sg-item { display: grid; grid-template-rows: subgrid; grid-row: span 3; gap: 8px; background: var(--bg-soft); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
.sg-item h4 { margin: 0; font-size: 15px; }
.sg-item p { font-size: 12px; color: var(--text-dim); margin: 0; line-height: 1.6; }
.sg-item button { justify-self: start; font: inherit; font-size: 12px; padding: 6px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; }

/* ── 8 滤镜与混合 ─────────────────────────── */
.blend-row, .filter-row { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; }
.blend-target { position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden; background: hsl(var(--hue) 70% 55%); display: grid; place-items: center; }
.blend-overlay { position: absolute; inset: 0; background: linear-gradient(135deg, #fff, #5b8cff); mix-blend-mode: var(--bm); }
.blend-target span { position: relative; color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 1px 3px rgba(0,0,0,.5); }
.filter-row { margin-top: 14px; }
.fimg { aspect-ratio: 1; border-radius: 12px; display: grid; place-items: center; background: conic-gradient(#f472b6, #8b5cf6, #22d3ee, #facc15, #f472b6); filter: var(--f)(1.4); }
.fimg span { color: #fff; font-size: 11px; font-weight: 700; text-shadow: 0 1px 3px rgba(0,0,0,.5); background: rgba(0,0,0,.3); padding: 2px 8px; border-radius: 6px; }

/* ── 动效降级 ─────────────────────────── */
.css-stage.reduce-motion *, .css-stage.reduce-motion *::before, .css-stage.reduce-motion *::after {
  animation-duration: .01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: .01ms !important;
}

@media (prefers-reduced-motion: reduce) {
  .css-stage *, .css-stage *::before, .css-stage *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
  }
}

@media (max-width: 700px) {
  .glass-grid, .mix-grid, .subgrid-wrap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .blend-row, .filter-row { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 440px) {
  .glass-grid, .mix-grid, .subgrid-wrap { grid-template-columns: 1fr; }
  .blend-row, .filter-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
