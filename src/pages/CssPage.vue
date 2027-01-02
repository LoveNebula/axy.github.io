<template>
  <q-page class="css-page" :class="{ 'reduce-motion': reduceMotion }">
    <!-- Hero -->
    <header class="css-hero">
      <div class="eyebrow">CSS Gallery</div>
      <h1>CSS 样式馆</h1>
      <p class="dim">
        选一幅图案，试试改变它的颜色和节奏。也可以从下方收藏喜欢的效果，查看它们背后的 CSS。
      </p>
      <div class="hero-stats mono">
        <span><b>{{ cssEffects.length }}</b> 效果</span>
        <span><b>{{ cssCategories.length }}</b> 分类</span>
        <span><b>{{designs.length}}</b> 可调图案</span>
      </div>
    </header>

    <CssStudio ref="studio" gallery :quiet="reduceMotion" />

    <!-- 工具条 -->
    <div class="css-tools surf">
      <div class="cat-chips">
        <button class="cat-chip" :class="{ on: cat === '' }" @click="cat = ''">全部</button>
        <button v-for="c in cssCategories" :key="c.id" class="cat-chip" :class="{ on: cat === c.id }"
          :style="{ '--c': c.color }" @click="cat = cat === c.id ? '' : c.id">
          <q-icon :name="c.icon" size="15px" />{{ c.name }}
        </button>
      </div>
      <q-input v-model="query" dense outlined rounded placeholder="搜索效果 / 属性" clearable class="css-search">
        <template #prepend><q-icon name="search" size="16px" /></template>
      </q-input>
      <button class="cat-chip" :class="{on:onlySaved}" :aria-pressed="onlySaved" @click="onlySaved=!onlySaved"><q-icon name="favorite"/> 收藏 {{ saved.length }}</button>
      <q-toggle v-model="reduceMotion" label="减弱动效" dense />
    </div>

    <!-- 效果网格 -->
    <div class="css-grid">
      <article v-for="fx in filtered" :key="fx.id" class="fx-card surf" :style="{ '--cat': catColor(fx.cat) }">
        <!-- 预览舞台 -->
        <div class="fx-stage" :class="{art:fx.cat==='art'}">
          <!-- 布局 -->
          <CssArtwork v-if="fx.cat==='art'" :settings="{...initialArt,design:fx.id as Artwork,hue:artHue(fx.id),paused:true}" />
          <template v-else-if="fx.id === 'flex-center'">
            <div class="cx-flex-parent"><span class="cx-center-box">居中</span></div>
          </template>
          <template v-else-if="fx.id === 'grid-auto'">
            <div class="cx-auto-grid"><div v-for="i in 6" :key="i" class="cx-auto-cell">{{ i }}</div></div>
          </template>
          <template v-else-if="fx.id === 'aspect-ratio'">
            <div class="cx-ar-wrap"><div class="cx-ar-box"><q-icon name="image" size="26px" /><span>16 : 9</span></div></div>
          </template>
          <template v-else-if="fx.id === 'scroll-snap'">
            <div class="cx-snap-track">
              <div v-for="i in 5" :key="i" class="cx-snap-slide" :style="{ '--h': i * 60 }">Slide {{ i }}</div>
            </div>
          </template>
          <template v-else-if="fx.id === 'sticky'">
            <div class="cx-sticky-scroll thin-scroll">
              <section v-for="g in 3" :key="g">
                <h5>分组 {{ g }}</h5>
                <p v-for="r in 4" :key="r">内容行 {{ g }}-{{ r }}</p>
              </section>
            </div>
          </template>

          <!-- 动画 -->
          <template v-else-if="fx.id === 'float'">
            <div class="cx-float-box"><q-icon name="cloud" size="30px" /></div>
          </template>
          <template v-else-if="fx.id === 'spinner'">
            <div class="cx-spin-row"><div class="cx-spinner" /><div class="cx-spinner s2" /><div class="cx-spinner s3" /></div>
          </template>
          <template v-else-if="fx.id === 'typing'">
            <p class="cx-typing mono">Hello, CSS World</p>
          </template>
          <template v-else-if="fx.id === 'marquee'">
            <div class="cx-marquee"><div class="cx-marquee-track">
              <span v-for="i in 2" :key="i" class="cx-marquee-chunk">
                <b v-for="t in marqueeItems" :key="t">{{ t }}</b>
              </span>
            </div></div>
          </template>
          <template v-else-if="fx.id === 'shimmer'">
            <div class="cx-skeleton">
              <div class="cx-sk shimmer avatar" />
              <div class="cx-sk-lines">
                <div class="cx-sk shimmer" style="width:70%" />
                <div class="cx-sk shimmer" style="width:95%" />
                <div class="cx-sk shimmer" style="width:45%" />
              </div>
            </div>
          </template>

          <!-- 视觉 -->
          <template v-else-if="fx.id === 'glass'">
            <div class="cx-glass-scene"><i class="b1" /><i class="b2" /><i class="b3" />
              <div class="cx-glass-card"><strong>Glass</strong><span>backdrop-filter</span></div>
            </div>
          </template>
          <template v-else-if="fx.id === 'gradient-text'">
            <h3 class="cx-grad-text">让文字<br>拥有色彩</h3>
          </template>
          <template v-else-if="fx.id === 'neon'">
            <span class="cx-neon">NEON</span>
          </template>
          <template v-else-if="fx.id === 'flip-card'">
            <div class="cx-flip"><div class="cx-flip-inner">
              <div class="cx-flip-face front"><q-icon name="style" size="26px" /><span>悬停翻转</span></div>
              <div class="cx-flip-face back"><span>backface-visibility</span></div>
            </div></div>
          </template>
          <template v-else-if="fx.id === 'gradient-border'">
            <div class="cx-gborder"><span>conic-gradient 描边</span></div>
          </template>
          <template v-else-if="fx.id === 'blob'">
            <div class="cx-blob-stage"><i class="cx-blob a" /><i class="cx-blob b" /></div>
          </template>

          <!-- 文本 -->
          <template v-else-if="fx.id === 'balance'">
            <div class="cx-balance-compare">
              <h4 class="plain">普通换行：这是一段比较长的示例标题文字</h4>
              <h4 class="balanced">均衡换行：这是一段比较长的示例标题文字</h4>
            </div>
          </template>
          <template v-else-if="fx.id === 'drop-cap'">
            <p class="cx-dropcap">层叠样式表是一种用来表现文档样式的计算机语言，它可以对页面元素的布局、颜色、字体与动效进行精确控制，让内容与表现彻底分离。</p>
          </template>
          <template v-else-if="fx.id === 'vertical'">
            <p class="cx-vertical">山高月小<br>水落石出</p>
          </template>
          <template v-else-if="fx.id === 'stroke'">
            <span class="cx-stroke">OUTLINE</span>
          </template>
          <template v-else-if="fx.id === 'line-clamp'">
            <p class="cx-clamp">这是一段用于演示多行省略的长文本。当内容超出设定的三行之后，多余的部分会被自动截断并以省略号收尾，无需任何 JavaScript 参与计算，也不受字体与宽度变化的影响。</p>
          </template>

          <!-- 交互 -->
          <template v-else-if="fx.id === 'has-parent'">
            <div class="cx-has-list"><div v-for="i in 3" :key="i" class="cx-has-item">悬停第 {{ i }} 项</div></div>
          </template>
          <template v-else-if="fx.id === 'accordion'">
            <div class="cx-acc">
              <details v-for="(q, i) in faqs" :key="i" name="cx-faq" :open="i === 0">
                <summary>{{ q.q }}</summary><p>{{ q.a }}</p>
              </details>
            </div>
          </template>
          <template v-else-if="fx.id === 'tooltip'">
            <div class="cx-tip-row">
              <button class="cx-tip-btn" data-tip="attr() 读取的内容">悬停查看提示</button>
              <button class="cx-tip-btn" data-tip="纯 CSS 实现">再来一个</button>
            </div>
          </template>
          <template v-else-if="fx.id === 'switch'">
            <div class="cx-switch-row">
              <label v-for="(s, i) in switches" :key="i" class="cx-switch">
                <input type="checkbox" v-model="switches[i]" />
                <span class="cx-sw-track"><span class="cx-sw-knob" /></span>
                <em>{{ s ? 'ON' : 'OFF' }}</em>
              </label>
            </div>
          </template>
          <template v-else-if="fx.id === 'rating'">
            <div class="cx-stars"><span v-for="i in 5" :key="i" class="cx-star">★</span></div>
          </template>

          <!-- 前沿 -->
          <template v-else-if="fx.id === 'color-mix'">
            <div class="cx-mix-row">
              <div v-for="p in [20, 40, 60, 80]" :key="p" class="cx-mix-cell" :style="{ '--p': p + '%' }">{{ p }}%</div>
            </div>
          </template>
          <template v-else-if="fx.id === 'property'">
            <div class="cx-property-disc" />
          </template>
          <template v-else-if="fx.id === 'scroll-progress'">
            <div class="cx-sp-track thin-scroll">
              <div class="cx-sp-bar" />
              <p v-for="i in 6" :key="i">向下滚动 · 观察顶部进度条 {{ i }}</p>
            </div>
          </template>
          <template v-else-if="fx.id === 'nesting'">
            <div class="cx-nest-card"><strong>原生嵌套</strong><p>悬停我，&amp;:hover 生效</p></div>
          </template>
          <template v-else-if="fx.id === 'oklch'">
            <div class="cx-oklch-row">
              <div v-for="l in [45, 55, 65, 75, 85]" :key="l" class="cx-oklch-cell" :style="{ background: `oklch(${l}% .18 250)` }">{{ l }}</div>
            </div>
          </template>
          <template v-else-if="fx.id === 'user-valid'">
            <form class="cx-form" @submit.prevent>
              <input type="email" required placeholder="输入邮箱后离开焦点" />
              <input type="text" required minlength="3" placeholder="至少 3 个字符" />
            </form>
          </template>
        </div>

        <!-- 信息区 -->
        <div class="fx-info">
          <div class="fx-title">
            <strong>{{ fx.name }}</strong>
            <q-btn flat dense round :aria-pressed="saved.includes(fx.id)" :aria-label="'收藏'+fx.name" :icon="saved.includes(fx.id)?'favorite':'favorite_border'" :color="saved.includes(fx.id)?'pink':undefined" @click="favorite(fx.id)" />
            <q-badge v-if="fx.modern" outline color="positive" label="新特性" class="fx-new" />
          </div>
          <p class="fx-desc">{{ fx.desc }}</p>
          <div class="fx-foot">
            <div class="fx-tags"><span v-for="t in fx.tags" :key="t" class="mono">{{ t }}</span></div>
            <q-btn v-if="fx.cat==='art'" flat dense no-caps icon="tune" label="创作" @click="choose(fx.id)" />
            <q-btn flat dense no-caps icon="code" label="代码" size="sm" @click="openCode(fx)" />
          </div>
        </div>
      </article>
    </div>

    <div v-if="!filtered.length" class="empty dim">
      没有匹配的效果
      <q-btn flat dense color="primary" label="清空筛选" @click="query = ''; cat = ''; onlySaved=false" />
    </div>

    <!-- 代码弹窗 -->
    <q-dialog v-model="codeOpen">
      <q-card class="code-card surf">
        <q-card-section class="row items-center justify-between">
          <div><div class="eyebrow">{{ codeFx?.cat }}</div><strong>{{ codeFx?.name }}</strong></div>
          <q-btn flat round dense icon="close" v-close-popup aria-label="关闭" />
        </q-card-section>
        <q-separator />
        <q-card-section><pre class="code-pre mono">{{ codeFx?.code }}</pre></q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps icon="content_copy" label="复制代码" @click="copyCode" />
          <q-btn flat no-caps icon="science" label="去实验室调参" :to="codeFx?.cat==='art'?{path:'/lab/css',query:{params:JSON.stringify({scene:'art',design:codeFx.id,hue:artHue(codeFx.id)})}}:'/lab/css'" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <p class="foot-note dim">
      图案工坊可导出独立的 HTML 文件。部分新特性的呈现效果取决于浏览器支持。
      参数化版本见 <router-link to="/lab/css">实验室 · CSS 样式</router-link>。
    </p>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuasar } from 'quasar'
import { cssEffects as basics, cssCategories as categories, type CssEffect } from '@/data/cssEffects'

import CssStudio from '@/components/CssStudio.vue'
import CssArtwork from '@/components/CssArtwork.vue'
import { initialArt, artNames, recipes, artCode, type Artwork } from '@/data/cssArt'
const $q = useQuasar()
const studio = ref<InstanceType<typeof CssStudio>>()
const cssCategories = [{id:'art',name:'绘画',color:'#4ac9b8',icon:'palette'},...categories]
const designs = Object.keys(artNames) as Artwork[]
const artHue = (id:string) => (164 + designs.indexOf(id as Artwork)*49)%360
const cssEffects:CssEffect[] = [...designs.map(id=>({
  id, name:artNames[id], cat:'art', desc:recipes[id][1], tags:[recipes[id][0]],
  code:artCode({...initialArt,design:id,hue:artHue(id)})
})),...basics]
function choose(id:string){
  studio.value?.select(id as Artwork,artHue(id))
  studio.value?.$el.scrollIntoView({block:'start'})
}
const onlySaved = ref(false)
const saved = ref<string[]>([])
const storageKey = 'axy-css-favorites'
try {
  const ids:unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
  if(Array.isArray(ids)) saved.value=cssEffects.map(f=>f.id).filter(id=>ids.includes(id))
} catch { /* Storage may be unavailable in private browsing. */ }
function favorite(id:string){
  saved.value=saved.value.includes(id)?saved.value.filter(v=>v!==id):[...saved.value,id]
  try { localStorage.setItem(storageKey, JSON.stringify(saved.value)) }
  catch { $q.notify('当前浏览器只能在本页暂存收藏') }
}
const cat = ref('')
const query = ref('')
const reduceMotion = ref(false)
const codeOpen = ref(false)
const codeFx = ref<CssEffect | null>(null)
const switches = ref([true, false, true])

const marqueeItems = ['transform', 'opacity', 'filter', 'translate', 'scale', 'rotate']
const faqs = [
  { q: 'details 需要 JS 吗？', a: '不需要。浏览器原生支持展开与收起。' },
  { q: '如何互斥展开？', a: '给同组 details 设置相同的 name 属性即可。' },
  { q: '支持动画吗？', a: '可用 ::details-content 伪元素做过渡（较新特性）。' },
]

const catColor = (id: string) => cssCategories.find((c) => c.id === id)?.color || 'var(--accent)'
const filtered = computed(() => {
  const q = (query.value || '').trim().toLowerCase()
  return cssEffects.filter((fx) =>
    (!onlySaved.value || saved.value.includes(fx.id)) &&
    (!cat.value || fx.cat === cat.value) &&
    (!q || fx.name.toLowerCase().includes(q) || fx.desc.toLowerCase().includes(q) || fx.tags.some((t) => t.toLowerCase().includes(q))),
  )
})

function openCode(fx: CssEffect) {
  codeFx.value = fx
  codeOpen.value = true
}
async function copyCode() {
  try {
    await navigator.clipboard.writeText(codeFx.value?.code || '')
    $q.notify('代码已复制')
  } catch {
    $q.notify('复制失败，请手动选择文本')
  }
}
</script>

<style scoped>
.css-page { max-width: 1400px; margin: 0 auto; padding: 40px 24px 56px; }
.css-hero { max-width: 760px; margin-bottom: 26px; }
.css-hero h1 { font-size: clamp(30px, 4vw, 44px); font-weight: 800; letter-spacing: -1px; margin: 6px 0 12px; }
.css-hero p { line-height: 1.85; font-size: 14px; }
.eyebrow { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: var(--accent-3); }
.hero-stats { display: flex; gap: 26px; margin-top: 18px; font-size: 13px; color: var(--text-dim); }
.hero-stats b { color: var(--text); font-size: 20px; margin-right: 4px; }

.css-tools { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 12px 16px; border-radius: 14px; margin-bottom: 22px; position: sticky; top: 74px; z-index: 5; }
.cat-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.cat-chip { display: inline-flex; align-items: center; gap: 5px; font: inherit; font-size: 12px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--border); background: transparent; color: var(--text-dim); cursor: pointer; transition: all .18s; }
.cat-chip:hover { border-color: var(--c, var(--accent)); color: var(--text); }
.cat-chip.on { background: color-mix(in srgb, var(--c, var(--accent)) 16%, transparent); border-color: var(--c, var(--accent)); color: var(--text); }
.css-search { margin-left: auto; width: 200px; }
.css-search :deep(input) { color: var(--text); font-size: 13px; }

.css-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
.fx-card { overflow: hidden; border-radius: 16px; display: flex; flex-direction: column; transition: translate .2s, border-color .2s; }
.fx-card:hover { translate: 0 -3px; border-color: color-mix(in srgb, var(--cat) 45%, var(--border)); }
.fx-stage { height: 200px; display: grid; place-items: center; padding: 18px; background: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--cat) 7%, transparent), transparent 70%), #0a1120; overflow: hidden; position: relative; }
.fx-info { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
.fx-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.fx-title strong { font-size: 15px; }
.fx-new { font-size: 10px; }
.fx-desc { font-size: 12px; color: var(--text-dim); line-height: 1.7; margin: 0; flex: 1; }
.fx-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.fx-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.fx-tags span { font-size: 10px; color: var(--text-faint); background: var(--bg-soft); border: 1px solid var(--border-soft); padding: 2px 7px; border-radius: 6px; }
.empty { text-align: center; padding: 60px 0; }
.foot-note { margin-top: 26px; font-size: 12px; text-align: center; }
.foot-note a { color: var(--accent-3); text-decoration: none; }
.code-card { width: min(640px, 92vw); }
.code-pre { background: #0a1120; color: #c9e4ff; padding: 18px; border-radius: 10px; font-size: 13px; line-height: 1.8; overflow: auto; max-height: 50vh; margin: 0; white-space: pre-wrap; }

/* ═══ 布局 ═══ */
.cx-flex-parent { display: grid; place-items: center; width: 100%; height: 100%; border: 1px dashed #5b8cff55; border-radius: 10px; }
.cx-center-box { background: var(--grad); color: #fff; padding: 14px 26px; border-radius: 10px; font-weight: 700; }
.cx-auto-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(46px, 1fr)); gap: 8px; width: 100%; }
.cx-auto-cell { background: #5b8cff26; border: 1px solid #5b8cff55; color: #9db9ff; border-radius: 8px; padding: 14px 0; text-align: center; font-weight: 700; }
.cx-ar-wrap { width: 100%; }
.cx-ar-box { aspect-ratio: 16/9; background: linear-gradient(135deg, #5b8cff33, #8b5cf633); border: 1px solid #5b8cff44; border-radius: 10px; display: grid; place-items: center; align-content: center; gap: 6px; color: #9db9ff; }
.cx-snap-track { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; width: 100%; padding-bottom: 6px; }
.cx-snap-slide { scroll-snap-align: center; flex: 0 0 72%; height: 110px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-weight: 700; background: hsl(var(--h) 65% 45% / .8); }
.cx-sticky-scroll { height: 100%; width: 100%; overflow-y: auto; font-size: 12px; padding: 0 10px; }
.cx-sticky-scroll h5 { position: sticky; top: 0; background: #0a1120f2; margin: 0 -10px; padding: 8px 10px; color: #9db9ff; border-bottom: 1px solid #5b8cff33; }
.cx-sticky-scroll p { color: var(--text-dim); margin: 8px 0; }

/* ═══ 动画 ═══ */
.cx-float-box { width: 84px; height: 84px; border-radius: 22px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #5b8cff, #8b5cf6); box-shadow: 0 18px 30px -12px #5b8cff88; animation: cx-float 3s ease-in-out infinite; }
@keyframes cx-float { 50% { transform: translateY(-16px); box-shadow: 0 34px 40px -14px #5b8cff66; } }
.cx-spin-row { display: flex; gap: 22px; }
.cx-spinner { width: 40px; height: 40px; border-radius: 50%; border: 4px solid #ffffff1c; border-top-color: #5b8cff; animation: cx-spin .9s linear infinite; }
.cx-spinner.s2 { width: 28px; height: 28px; border-top-color: #f472b6; animation-duration: .6s; }
.cx-spinner.s3 { width: 52px; height: 52px; border-top-color: #22d3ee; animation-duration: 1.4s; animation-direction: reverse; }
@keyframes cx-spin { to { transform: rotate(1turn); } }
.cx-typing { width: 0; overflow: hidden; white-space: nowrap; border-right: 2px solid #22d3ee; color: #a5f3fc; font-size: 17px; animation: cx-type 3.2s steps(16) infinite alternate, cx-caret .8s step-end infinite; }
@keyframes cx-type { from { width: 0; } to { width: 16ch; } }
@keyframes cx-caret { 50% { border-color: transparent; } }
.cx-marquee { width: 100%; overflow: hidden; mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent); }
.cx-marquee-track { display: flex; width: max-content; animation: cx-scroll 14s linear infinite; }
.cx-marquee-chunk { display: flex; gap: 26px; padding-right: 26px; }
.cx-marquee-chunk b { color: #9db9ff; font-size: 16px; white-space: nowrap; }
@keyframes cx-scroll { to { transform: translateX(-50%); } }
.cx-skeleton { display: flex; gap: 14px; width: 100%; align-items: center; }
.cx-sk { background: linear-gradient(90deg, #ffffff08 25%, #ffffff1c 50%, #ffffff08 75%); background-size: 200% 100%; animation: cx-shimmer 1.6s infinite; border-radius: 8px; }
.cx-sk.avatar { width: 52px; height: 52px; border-radius: 50%; flex: none; }
.cx-sk-lines { display: flex; flex-direction: column; gap: 10px; flex: 1; }
.cx-sk-lines .cx-sk { height: 12px; }
@keyframes cx-shimmer { to { background-position: -200% 0; } }

/* ═══ 视觉 ═══ */
.cx-glass-scene { position: relative; width: 100%; height: 100%; display: grid; place-items: center; }
.cx-glass-scene i { position: absolute; width: 90px; height: 90px; border-radius: 50%; filter: blur(24px); }
.cx-glass-scene .b1 { background: #5b8cff; top: 6%; left: 12%; }
.cx-glass-scene .b2 { background: #f472b6; bottom: 8%; right: 12%; }
.cx-glass-scene .b3 { background: #22d3ee; bottom: 20%; left: 30%; width: 60px; height: 60px; }
.cx-glass-card { position: relative; padding: 20px 34px; border-radius: 16px; background: #ffffff14; border: 1px solid #ffffff30; backdrop-filter: blur(12px) saturate(1.4); -webkit-backdrop-filter: blur(12px) saturate(1.4); color: #fff; display: grid; gap: 4px; text-align: center; box-shadow: 0 12px 32px -12px #0009; }
.cx-glass-card span { font-size: 11px; opacity: .8; }
.cx-grad-text { font-size: 34px; font-weight: 800; line-height: 1.3; text-align: center; margin: 0; background: linear-gradient(100deg, #5b8cff, #22d3ee 45%, #f472b6); -webkit-background-clip: text; background-clip: text; color: transparent; }
.cx-neon { font-size: 40px; font-weight: 800; letter-spacing: 8px; color: #fff; text-shadow: 0 0 6px #22d3ee, 0 0 18px #22d3ee, 0 0 42px #0ea5e9; animation: cx-neon-flicker 4s infinite; }
@keyframes cx-neon-flicker { 0%, 92%, 96%, 100% { opacity: 1; } 94% { opacity: .55; } }
.cx-flip { perspective: 800px; width: 180px; height: 120px; cursor: pointer; }
.cx-flip-inner { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform .6s; }
.cx-flip:hover .cx-flip-inner { transform: rotateY(180deg); }
.cx-flip-face { position: absolute; inset: 0; border-radius: 14px; display: grid; place-items: center; align-content: center; gap: 8px; backface-visibility: hidden; -webkit-backface-visibility: hidden; font-size: 13px; }
.cx-flip-face.front { background: linear-gradient(135deg, #5b8cff, #8b5cf6); color: #fff; }
.cx-flip-face.back { background: #14243f; color: #9db9ff; border: 1px solid #5b8cff55; transform: rotateY(180deg); }
.cx-gborder { padding: 24px 34px; border-radius: 14px; border: 2px solid transparent; background: linear-gradient(#101c33, #101c33) padding-box, conic-gradient(#5b8cff, #f472b6, #22d3ee, #5b8cff) border-box; color: #dbeafe; font-weight: 600; }
.cx-blob-stage { display: flex; align-items: center; justify-content: center; gap: 0; width: 100%; height: 100%; background: #0a1120; filter: blur(7px) contrast(18); }
.cx-blob { width: 56px; height: 56px; border-radius: 50%; background: #5b8cff; }
.cx-blob.a { animation: cx-blob-a 3.4s ease-in-out infinite alternate; }
.cx-blob.b { background: #22d3ee; animation: cx-blob-b 3.4s ease-in-out infinite alternate; }
@keyframes cx-blob-a { to { transform: translateX(34px); } }
@keyframes cx-blob-b { to { transform: translateX(-34px); } }

/* ═══ 文本 ═══ */
.cx-balance-compare { display: grid; gap: 14px; width: 100%; }
.cx-balance-compare h4 { margin: 0; font-size: 15px; line-height: 1.5; color: #dbeafe; max-width: 240px; }
.cx-balance-compare .plain { border-left: 3px solid #f87171; padding-left: 10px; }
.cx-balance-compare .balanced { border-left: 3px solid #34d399; padding-left: 10px; text-wrap: balance; }
.cx-dropcap { font-size: 13px; line-height: 1.9; color: var(--text-dim); margin: 0; }
.cx-dropcap::first-letter { font-size: 3.1em; float: left; line-height: .85; padding: 4px 8px 0 0; color: #5b8cff; font-weight: 800; }
.cx-vertical { writing-mode: vertical-rl; letter-spacing: .45em; font-size: 22px; color: #dbeafe; margin: 0; line-height: 2.2; }
.cx-stroke { font-size: 40px; font-weight: 800; letter-spacing: 4px; color: transparent; -webkit-text-stroke: 1.5px #22d3ee; }
.cx-clamp { font-size: 13px; line-height: 1.85; color: var(--text-dim); margin: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }

/* ═══ 交互 ═══ */
.cx-has-list { display: grid; gap: 8px; width: 100%; padding: 10px; border-radius: 12px; transition: background .25s; }
.cx-has-item { padding: 10px 14px; border-radius: 8px; background: #5b8cff14; border: 1px solid #5b8cff33; color: #c7dcff; font-size: 13px; transition: opacity .2s, background .2s; cursor: default; }
.cx-has-item:hover { background: #5b8cff33; }
.cx-has-list:has(.cx-has-item:hover) { background: #5b8cff10; }
.cx-has-list:has(.cx-has-item:hover) .cx-has-item:not(:hover) { opacity: .45; }
.cx-acc { width: 100%; display: grid; gap: 6px; }
.cx-acc details { background: #5b8cff0d; border: 1px solid #5b8cff2e; border-radius: 8px; padding: 8px 12px; font-size: 12px; }
.cx-acc summary { cursor: pointer; color: #c7dcff; font-weight: 600; }
.cx-acc p { color: var(--text-dim); margin: 8px 0 2px; line-height: 1.7; }
.cx-tip-row { display: flex; gap: 14px; }
.cx-tip-btn { position: relative; font: inherit; font-size: 12px; padding: 10px 16px; border-radius: 9px; border: 1px solid #5b8cff55; background: #5b8cff1a; color: #c7dcff; cursor: pointer; }
.cx-tip-btn::after { content: attr(data-tip); position: absolute; bottom: calc(100% + 8px); left: 50%; translate: -50% 4px; white-space: nowrap; background: #1e293b; color: #e2e8f0; padding: 6px 10px; border-radius: 7px; font-size: 11px; opacity: 0; pointer-events: none; transition: opacity .2s, translate .2s; }
.cx-tip-btn:hover::after { opacity: 1; translate: -50% 0; }
.cx-switch-row { display: flex; gap: 22px; }
.cx-switch { display: grid; place-items: center; gap: 8px; cursor: pointer; }
.cx-switch input { position: absolute; opacity: 0; width: 0; }
.cx-sw-track { display: block; width: 52px; height: 28px; border-radius: 999px; background: #334155; padding: 3px; transition: background .25s; }
.cx-sw-knob { display: block; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: translate .25s; box-shadow: 0 2px 6px #0006; }
.cx-switch input:checked + .cx-sw-track { background: #16a34a; }
.cx-switch input:checked + .cx-sw-track .cx-sw-knob { translate: 24px 0; }
.cx-switch input:focus-visible + .cx-sw-track { outline: 2px solid #5b8cff; outline-offset: 3px; }
.cx-switch em { font-style: normal; font-size: 11px; color: var(--text-dim); }
.cx-stars { direction: rtl; display: flex; gap: 6px; font-size: 34px; cursor: pointer; }
.cx-star { color: #334155; transition: color .15s, scale .15s; }
.cx-star:hover, .cx-star:hover ~ .cx-star { color: #facc15; }
.cx-star:hover { scale: 1.2; }

/* ═══ 前沿 ═══ */
.cx-mix-row { display: flex; gap: 10px; width: 100%; }
.cx-mix-cell { flex: 1; aspect-ratio: 1; border-radius: 12px; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: #fff; background: color-mix(in srgb, #5b8cff var(--p), #f472b6); }
.cx-property-disc { width: 120px; height: 120px; border-radius: 50%; background: conic-gradient(from var(--cx-angle, 0deg), #5b8cff, #f472b6, #22d3ee, #5b8cff); animation: cx-angle-spin 4s linear infinite; }
@property --cx-angle { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
@keyframes cx-angle-spin { to { --cx-angle: 360deg; } }
.cx-sp-track { position: relative; width: 100%; height: 100%; overflow-y: auto; font-size: 12px; padding: 14px; }
.cx-sp-bar { position: sticky; top: -14px; margin: -14px -14px 10px; height: 5px; background: var(--grad); transform-origin: left; animation: cx-sp-grow linear both; animation-timeline: scroll(nearest); }
@keyframes cx-sp-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.cx-sp-track p { color: var(--text-dim); line-height: 2; }
.cx-nest-card { padding: 22px 30px; border-radius: 14px; background: #16a34a14; border: 1px solid #16a34a44; color: #bbf7d0; transition: translate .2s, background .2s; text-align: center; }
.cx-nest-card:hover { translate: 0 -4px; background: #16a34a26; }
.cx-nest-card p { font-size: 12px; opacity: .75; margin: 6px 0 0; }
.cx-oklch-row { display: flex; gap: 8px; width: 100%; }
.cx-oklch-cell { flex: 1; aspect-ratio: .8; border-radius: 10px; display: grid; place-items: center; font-size: 12px; font-weight: 700; color: #fff; text-shadow: 0 1px 3px #0008; }
.cx-form { display: grid; gap: 12px; width: 100%; }
.cx-form input { font: inherit; font-size: 13px; padding: 10px 14px; border-radius: 9px; border: 2px solid #334155; background: #0f1b30; color: #e2e8f0; outline: none; transition: border-color .2s; }
.cx-form input:user-invalid { border-color: #f87171; }
.cx-form input:user-valid { border-color: #16a34a; }

/* ═══ 动效降级 ═══ */
.reduce-motion *, .reduce-motion *::before, .reduce-motion *::after {
  animation-duration: .01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: .01ms !important;
}
@media (prefers-reduced-motion: reduce) {
  .css-page *, .css-page *::before, .css-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
  }
}

@media (max-width: 760px) {
  .css-page { padding: 26px 14px 40px; }
  .css-tools { position: static; }
  .css-search { width: 100%; margin-left: 0; }
  .css-grid { grid-template-columns: 1fr; }
}
.studio{scroll-margin-top:85px}
.fx-card{content-visibility:auto;contain-intrinsic-size:auto 355px;min-width:0}
.fx-stage.art{padding:0}
.fx-title .q-btn{margin-left:auto}
.fx-foot{flex-wrap:wrap}
.fx-tags{min-width:0;overflow-wrap:anywhere}
.fx-card .fx-stage{grid-template-columns:minmax(0,1fr)}
.css-hero h1{line-height:1.25}
@media(max-width:760px){.cat-chips{flex-wrap:nowrap;overflow-x:auto;width:100%;padding-bottom:4px}.cat-chip{flex:none}.hero-stats{gap:16px}.css-tools{gap:10px}.css-search{min-width:0}}
</style>
