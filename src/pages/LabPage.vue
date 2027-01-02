<template>
  <q-layout view="hHh lpR fff" class="lab">
    <q-header bordered class="top">
      <q-toolbar class="bar">
        <router-link to="/" class="brand"><img src="/axy.github.io/icons/favicon.svg?v=2" alt="" width="32">爱星云</router-link>
        <q-separator vertical inset class="q-mx-sm" />
        <strong>技术实验室</strong>
        <q-space />
        <q-btn flat round dense :icon="playing ? 'graphic_eq' : 'music_note'" :color="playing ? 'accent' : undefined" aria-label="音乐播放器" @click="panel=!panel" />
        <q-btn flat dense icon="home" to="/" aria-label="返回首页" :label="$q.screen.gt.sm ? '返回首页' : ''" />
        <q-btn flat round dense :icon="full ? 'fullscreen_exit' : 'fullscreen'" aria-label="切换全屏" @click="fullscreen" />
        <q-btn unelevated rounded dense color="primary" icon="tune" aria-label="参数设置" :label="$q.screen.gt.xs ? '参数' : ''" @click="drawer = !drawer" />
      </q-toolbar>
      <q-tabs :model-value="id" align="left" :outside-arrows="!compact" :mobile-arrows="!compact" :inline-label="!compact" active-color="primary" class="tabs">
        <q-route-tab v-for="(item, key) in labs" :key="key" :name="key" :icon="item.icon" :aria-label="item.title" :label="compact ? shortTitles[key] : item.title" :to="'/lab/' + key" no-caps />
      </q-tabs>
    </q-header>
    <q-drawer v-model="drawer" bordered side="right" :breakpoint="1340" :width="Math.min(304, $q.screen.width - 28)">
      <q-scroll-area class="fit">
        <div class="settings">
          <div class="row items-center justify-between q-mb-md">
            <strong>参数控制</strong>
            <q-btn flat dense icon="restart_alt" label="重置" color="primary" @click="reset" />
            <q-btn flat round dense icon="close" aria-label="收起参数" @click="drawer = false" />
          </div>
          <div v-for="(field, key) in lab.fields" v-show="!field.mode || field.mode===(id==='css'?settings.scene:settings.mode)" :key="id + key" class="field">
            <q-toggle v-if="typeof field.initial === 'boolean'" v-model="settings[key]" :label="field.label" left-label class="full-width justify-between" />
            <q-select v-else-if="field.options" v-model="settings[key]" dense outlined emit-value map-options :label="field.label" :options="choices(field)" />
            <template v-else>
              <div class="row justify-between">{{ field.label }}<b class="mono">{{ settings[key] }}</b></div>
              <q-slider :model-value="Number(settings[key])" @update:model-value="settings[key] = $event" :min="field.min" :max="field.max" :step="field.step" :aria-label="field.label" snap />
            </template>
          </div>
          <q-separator class="q-my-md" />
          <div class="row justify-between">
            <q-btn flat dense icon="file_upload" label="导入参数" @click="file.click()" />
            <q-btn flat dense icon="file_download" label="导出参数" @click="save" />
            <input ref="file" type="file" hidden accept=".json" @change="restore">
          </div>
          <p class="dim text-caption q-mt-sm">JSON 仅保存当前面板参数，不含实时场景和选区。</p>
        </div>
      </q-scroll-area>
    </q-drawer>
    <q-page-container>
      <q-page class="workspace">
        <div class="intro">
          <div>
            <div class="eyebrow">Lab / {{ String(Object.keys(labs).indexOf(id)+1).padStart(2,'0') }}</div>
            <h1>{{ lab.title }}</h1>
          </div>
          <q-btn flat no-caps icon-right="arrow_forward" label="案例详情" :to="'/case/' + lab.caseId" />
        </div>
        <div class="experiments">
          <div class="scenario">
            <button v-for="preset in presets[id]" :key="preset.name" :aria-pressed="choiceName===preset.name" @click="applyPreset(preset)">
              <q-icon name="play_circle" />{{preset.name}}
            </button>
          </div>
          <div class="session">
            <q-btn dense flat no-caps icon="bookmark_add" label="暂存" @click="remember" />
            <q-btn v-if="saved" dense flat no-caps icon="swap_horiz" label="交换" @click="swap" />
            <q-btn dense flat no-caps icon="link" label="分享参数" @click="share" />
          </div>
        </div>
        <details v-if="$q.screen.lt.sm" class="dim tip"><summary>操作提示</summary>{{presets[id].find(p=>p.name===choiceName)?.hint || lab.tip}}</details>
        <p v-else class="dim tip">{{ presets[id].find(p=>p.name===choiceName)?.hint || lab.tip }}</p>
        <details v-if="saved" class="diff">
          <summary>与暂存参数对比 · {{ differences.length }} 项变化</summary>
          <div v-for="item in differences" :key="item.label">{{item.label}}　{{item.before}} → {{item.current}}</div>
        </details>
        <div v-if="shareLink" class="manual"><input readonly :value="shareLink" @focus="($event.target as HTMLInputElement).select()" aria-label="复制参数链接"><q-btn flat dense icon="close" @click="shareLink=''" /></div>
        <LabStage :key="id + revision" :settings="settings" :name="demoName" />
        <div class="console surf q-mt-md">
          <q-tabs v-model="tab" dense align="left" active-color="primary" inline-label>
            <q-tab name="perf" icon="monitor_heart" label="性能" />
            <q-tab name="log" icon="terminal" label="日志" />
            <q-tab name="guide" icon="lightbulb" label="原理" />
            <q-tab name="source" icon="code" label="源码" />
          </q-tabs>
          <q-separator />
          <div class="q-pa-md">
            <div v-if="tab === 'perf'" class="perf">
              <div>
                <strong class="mono">{{ rate || '—' }} FPS</strong>
                <div class="dim">页面刷新率 · 平均帧间隔 {{ rate ? (1000 / rate).toFixed(1) + ' ms' : '采样中' }}</div>
                <div class="timing mono" title="最近约一秒内的第 95 百分位帧间隔">P95 {{ p95 || '—' }} ms · 超过 50 ms 的帧 {{ slowFrames }}</div>
                <q-btn dense flat color="primary" icon="push_pin" label="记录基准" :disable="!rate" @click="baseline = rate" />
                <span v-if="baseline">基准 {{ baseline }} FPS · 差值 {{ rate - baseline }}</span>
              </div>
              <svg viewBox="0 0 480 76" preserveAspectRatio="none" aria-label="最近 30 秒页面刷新率">
                <path d="M0 20H480 M0 40H480 M0 60H480" stroke="var(--border)" />
                <polyline :points="chart" fill="none" stroke="var(--accent-3)" stroke-width="2" />
              </svg>
            </div>
            <div v-else-if="tab === 'log'" class="log"><div v-for="(line, i) in logs" :key="i" class="mono">{{ line }}</div></div>
            <p v-else-if="tab === 'guide'">{{ lab.principle }}</p>
            <template v-else>
              <strong class="mono">src/{{ lab.source }}</strong>
              <pre tabindex="0">{{ source }}</pre>
            </template>
          </div>
        </div>
        <div class="text-caption faint q-mt-md">实验来源与致谢 · CoderFly</div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, h, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { defaults, presets, validate, type Settings } from '@/lib/experiment'
import { useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { labs } from '@/data/labs'
import { getCase } from '@/data/cases'
import { useLinkStore } from '@/stores/link'
import { playing, panel } from '@/lib/soundtrack'
import { labKey } from '@/lib/lab'

const loaders = import.meta.glob('../demos/*.vue')
const demos = Object.fromEntries(Object.entries(loaders).map(([path, load]) => [path.split('/').pop().slice(0, -4), defineAsyncComponent(load)]))
const LabStage = defineComponent({
  props: { settings: Object, name: String },
  setup(props) {
    provide(labKey, props.settings)
    return () => h(demos[props.name])
  },
})
const route = useRoute()
const store = useLinkStore()
const $q = useQuasar()
const id = computed(() => String(route.params.id || 'graph') as keyof typeof labs)
const compact = computed(() => $q.screen.width < 940)
const shortTitles: Record<keyof typeof labs,string> = {
  vector:'瓦片', graph:'图谱', hexgrid:'六角', wargame:'推演', sse:'回放', gis:'遥感', field:'实习', canvas:'粒子', terrain:'地形',
  'reaction-diffusion':'反应', lsystem:'分形',
  fluid:'流体', raymarching:'光追', 'audio-synth':'音频', css:'CSS',
}
const lab = computed(() => labs[id.value])
const demoName = computed(() => getCase(lab.value.caseId).demo)
const drawer = ref($q.screen.width > 1340)
const full = ref(false)
const revision = ref(0)
const settings = ref<Record<string, string | number | boolean>>({})
const file = ref(null)
const tab = ref('perf')
const source = ref('')
const logs = ref([])
const baseline = ref(0)
const samples = ref([])
const rate = computed(() => samples.value.at(-1) || 0)
const chart = computed(() => {
  const peak = Math.max(60, ...samples.value)
  return samples.value.map((v, i) => [(31 - samples.value.length + i) * 16, 74 - v * 70 / peak].join(',')).join(' ')
})

function log(text) {
  logs.value.unshift(new Date().toLocaleTimeString() + '  ' + text)
  logs.value.length = Math.min(logs.value.length, 60)
}
const choiceName = ref('')
const shareLink = ref('')
const snapshots = ref<Record<string,Settings>>({})
const saved = computed(()=>snapshots.value[id.value])
const differences = computed(()=>{
  if(!saved.value) return []
  return Object.entries(lab.value.fields).flatMap(([key,field])=>{
    const a=saved.value[key], b=settings.value[key]
    const label=(v:string|boolean|number)=>typeof v==='boolean'?(v?'开':'关'):field.options?.[v] ?? v
    return a===b ? [] : [{label:field.label,before:label(a),current:label(b)}]
  })
})
const p95 = ref(0), slowFrames = ref(0)
const intervals: number[] = []
let prevTime = 0
function clearSampling() {
  frames = last = prevTime = p95.value = slowFrames.value = 0
  intervals.length = 0
  samples.value = []
}
function applyPreset(preset:{name:string;values:Settings}) {
  settings.value = validate(id.value,preset.values)
  choiceName.value = preset.name
  revision.value++
  clearSampling()
  log('载入场景 · '+preset.name)
}
function remember() {
  snapshots.value[id.value] = {...settings.value}
  if(rate.value) baseline.value = rate.value
  $q.notify('已暂存本页参数，可修改后交换两组参数')
}
function swap() {
  if (!saved.value) return
  const previous = saved.value
  snapshots.value[id.value] = {...settings.value}
  settings.value = {...previous}
  revision.value++
  choiceName.value = ''
  clearSampling()
  log('已交换两组参数')
}
async function share() {
  const url = new URL(location.href)
  url.hash = '/lab/'+id.value+'?params='+encodeURIComponent(JSON.stringify(settings.value))
  try {
    await navigator.clipboard.writeText(url.href)
    $q.notify('参数链接已复制，不含本地数据或实时进度')
  } catch { shareLink.value = url.href }
}
function reset() {
  choiceName.value = ''
  shareLink.value = ''
  settings.value = defaults(id.value)
  if(id.value==='field' && route.query.tool==='roam')settings.value.mode='roam'
  revision.value++
  log('已加载默认参数 · ' + lab.value.title)
}
function choices(f) {
  return Object.entries(f.options).map(([key, label]) => ({ label, value: typeof f.initial === 'number' ? Number(key) : key }))
}
let frames = 0, last = 0, raf
watch([id,()=>route.query.tool,()=>route.query.params], () => {
  logs.value = []
  clearSampling()
  baseline.value = 0
  store.selectCase(lab.value.caseId)
  store.hoverCase(null)
  reset()
  const params = route.query.params
  if (typeof params === 'string') {
    try {
      if(params.length>4096) throw Error()
      settings.value = validate(id.value,JSON.parse(params))
      choiceName.value = presets[id.value].find(p=>JSON.stringify(validate(id.value,p.values))===JSON.stringify(settings.value))?.name || ''
      log('已应用分享参数')
    } catch { $q.notify('分享参数无效，已使用默认值') }
  }
}, { immediate: true })
watch(() => ({ ...settings.value }), (next, prev) => {
  shareLink.value = ''
  if (choiceName.value) {
    const preset = presets[id.value].find(p=>p.name===choiceName.value)
    if (preset && JSON.stringify(next)!==JSON.stringify(validate(id.value,preset.values))) choiceName.value=''
  }
  for (const [key, value] of Object.entries(next)) {
    if (prev[key] !== value) log(lab.value.fields[key].label + ' → ' + (lab.value.fields[key].options?.[value] ?? value))
  }
})
const sources = import.meta.glob(['../lib/graph.worker.ts','../lib/hex.ts','../lib/battle.ts','../lib/replay.ts','../lib/itinerary.ts','../components/field/FieldRoam.vue','../lib/contours.ts','../lib/field.ts','../components/field/Transect.vue','../components/field/FieldTerrain.vue','../demos/ParticleDemo.vue','../demos/TerrainDemo.vue','../demos/ReactionDiffusionDemo.vue','../demos/LSystemDemo.vue','../demos/FluidDemo.vue','../demos/RayMarchingDemo.vue','../demos/AudioSynthDemo.vue','../demos/CssDemo.vue','../components/CssStudio.vue','../components/CssArtwork.vue','../data/cssArt.ts','../components/MonitorGlobe.vue'], { query: '?raw', import: 'default' })
watch([tab, id], async (_, __, cleanup) => {
  if (tab.value !== 'source') return
  let stale = false
  cleanup(() => { stale = true })
  source.value = '正在加载…'
  try {
    const files = id.value === 'css' ? [lab.value.source,'components/CssStudio.vue','components/CssArtwork.vue','data/cssArt.ts'] : id.value === 'field' ? ['lib/itinerary.ts','components/field/FieldRoam.vue',lab.value.source,'components/field/Transect.vue','lib/field.ts','components/field/FieldTerrain.vue'] : [lab.value.source]
    const text = (await Promise.all(files.map(async f => (files.length>1?'// src/'+f+'\n':'') + await sources['../'+f]()))).join('\n\n')
    if (!stale) source.value = text
  } catch {
    if (!stale) source.value = '源码加载失败，请重新打开此标签。'
  }
})

function save() {
  const json = JSON.stringify({ lab: id.value, params: settings.value }, null, 2)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  link.download = id.value + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  log('已导出面板参数')
}
async function restore(event) {
  const input = event.target
  const entry = input.files[0]
  if (!entry) return
  input.value = ''
  try {
    if (entry.size > 65536) throw Error()
    const data = JSON.parse(await entry.text())
    if (data.lab !== id.value) throw Error()
    Object.assign(settings.value,validate(id.value,data.params))
    log('已导入参数')
    $q.notify('已导入参数')
  } catch {
    $q.notify('请选择当前实验导出的有效 JSON 文件')
  }
}

let sampleDisposed = false
function sample(time:number) {
  if (sampleDisposed) return
  if (prevTime && time-prevTime < 2000) intervals.push(time-prevTime)
  prevTime = time
  if (!last) last = time
  frames++
  if (time - last >= 1000) {
    intervals.sort((a,b)=>a-b)
    p95.value = Number(intervals[Math.ceil(intervals.length*.95)-1]?.toFixed(1)) || 0
    slowFrames.value = intervals.filter(t=>t>50).length
    intervals.length = 0
    if (time - last < 2000) samples.value = [...samples.value.slice(-29), Math.round(frames * 1000 / (time - last))]
    frames = 0
    last = time
  }
  raf = requestAnimationFrame(sample)
}
function syncFull() { full.value = Boolean(document.fullscreenElement) }
async function fullscreen() {
  try {
    if (full.value) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { $q.notify('当前浏览器无法进入全屏') }
}
onMounted(() => {
  sampleDisposed = false
  $q.dark.set(store.dark)
  document.addEventListener('fullscreenchange', syncFull)
  raf = requestAnimationFrame(sample)
})
onUnmounted(() => {
  sampleDisposed = true
  document.removeEventListener('fullscreenchange', syncFull)
  cancelAnimationFrame(raf)
  if (full.value) document.exitFullscreen()
})
</script>

<style scoped>
.lab { background: radial-gradient(ellipse at 20% 0%, #477bff14, transparent 50%), var(--bg); color: var(--text); }
.top, .lab :deep(.q-drawer) { background: var(--card); color: var(--text); }
.bar { height: 58px; padding: 0 20px; gap: 10px; }
.brand { display: inline-flex; gap: 8px; align-items: center; text-decoration: none; color: var(--text); font-size: 18px; font-weight: 800; }
.tabs { padding: 0 8px; color: var(--text-dim); }
.tabs :deep(.q-tab__icon) { font-size: 20px; }
.workspace { max-width: 1540px; padding: 26px; margin: auto; }
.intro { display: flex; justify-content: space-between; align-items: center; }
h1 { font-size: 28px; line-height: 1.3; margin: 5px 0 10px; font-weight: 700; }
p { line-height: 1.8; }
.settings { padding: 22px; }
.field { margin: 12px 0; }
.field b, .perf strong { color: var(--accent-3); }
.console { overflow: hidden; }
.perf { display: grid; grid-template-columns: 1fr 1fr; align-items: center; gap: 10px; font-size: 13px; }
.perf strong { font-size: 21px; }
.perf svg { width: 100%; height: 76px; }
.log, pre { max-height: 360px; overflow: auto; font-size: 13px; line-height: 1.85; background: var(--bg-soft); padding: 14px; }
@media(max-width: 939px) {
  .tabs { padding: 0 4px; }
  .tabs :deep(.q-tab) { min-width:0; padding:0 2px; flex:1; min-height:54px; }
  .tabs :deep(.q-tab__content) { min-width:0; min-height:54px; gap:2px; }
  .tabs :deep(.q-tab__label) { font-size:12px; line-height:1.3; }
  .tabs :deep(.q-tab--active) { background:color-mix(in srgb,var(--accent) 8%,transparent); border-radius:10px 10px 0 0; }
}
@media(max-width: 760px) {
  .bar { gap: 4px; padding: 0 8px; }
  .brand { font-size: 14px; gap: 4px; }
  .brand img { width: 24px; }
  .bar .q-separator { margin: 0 3px; }
  .workspace { padding: 18px 12px; }
  .perf { grid-template-columns: minmax(0,1fr); }
  .console :deep(.q-tab) { padding: 0 9px; }
  .console :deep(.q-tab__icon) { display: none; }
}
.experiments,.session,.scenario,.manual{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.experiments{justify-content:space-between;border-bottom:1px solid var(--border);padding:6px 0 13px;margin-top:4px}
.scenario button{display:flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--accent) 8%,var(--card));color:var(--text);border:1px solid var(--border);border-radius:9px;padding:8px 12px;cursor:pointer;font:inherit;font-size:13px}
.scenario button:hover,.scenario button[aria-pressed=true]{border-color:var(--accent-3);color:var(--accent-3)}
.scenario .q-icon{color:var(--accent-3);font-size:17px}
.session{color:var(--text-dim);font-size:13px}
.session .q-btn{font-size:13px}
.tip{margin:12px 0 16px;font-size:13px}
.timing{color:var(--accent-3);margin:6px 0}
.manual input{flex:1;min-width:0;color:var(--text);background:var(--card);padding:8px;border:1px solid var(--border)}
@media(max-width:620px){
 .intro h1{font-size:23px}
 .scenario{flex-wrap:nowrap;max-width:100%;overflow:auto}
 .scenario button{flex:none;min-height:40px;padding:7px 9px}
 .session{gap:3px}
 .tip{font-size:12px;margin:6px 0 10px}.tip summary{cursor:pointer}.workspace{padding-top:10px}.intro h1{margin-bottom:4px}.experiments{padding-bottom:2px;gap:0}
}
@media(max-width:370px){.bar strong,.bar .q-separator{display:none}}
.diff{padding:8px 12px;border-radius:9px;background:var(--card);font-size:13px;line-height:1.9;margin-bottom:12px}
.diff summary{cursor:pointer;color:var(--accent-3)}
@media(max-width:680px) {
  .lab .tabs :deep(.q-tabs__arrow){display:none}
  .lab .tabs :deep(.q-tabs__content){display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
  .lab .tabs :deep(.q-tab),.lab .tabs :deep(.q-tab__content){min-height:44px}
  .lab .tabs :deep(.q-tab__icon){font-size:18px}
}
</style>
