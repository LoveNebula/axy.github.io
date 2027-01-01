<template>
  <q-layout view="hHh lpR fff" class="lab">
    <q-header bordered class="top">
      <q-toolbar class="bar">
        <router-link to="/" class="brand"><img src="/axy.github.io/icons/favicon.svg?v=2" alt="" width="32">爱星云</router-link>
        <q-separator vertical inset class="q-mx-sm" />
        <strong>技术实验室</strong>
        <q-space />
        <q-btn flat dense icon="home" to="/" aria-label="返回首页" :label="$q.screen.gt.sm ? '返回首页' : ''" />
        <q-btn flat round dense :icon="full ? 'fullscreen_exit' : 'fullscreen'" aria-label="切换全屏" @click="fullscreen" />
        <q-btn unelevated rounded dense color="primary" icon="tune" aria-label="参数设置" :label="$q.screen.gt.xs ? '参数' : ''" @click="drawer = !drawer" />
      </q-toolbar>
      <q-tabs :model-value="id" align="left" outside-arrows mobile-arrows inline-label active-color="primary" class="tabs">
        <q-route-tab v-for="(item, key) in labs" :key="key" :name="key" :icon="item.icon" :label="item.title" :to="'/lab/' + key" no-caps />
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
          <div v-for="(field, key) in lab.fields" v-show="!field.mode || field.mode===settings.mode" :key="id + key" class="field">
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
            <div class="eyebrow">Lab / 0{{ Object.keys(labs).indexOf(id) + 1 }}</div>
            <h1>{{ lab.title }}</h1>
          </div>
          <q-btn flat no-caps icon-right="arrow_forward" label="案例详情" :to="'/case/' + lab.caseId" />
        </div>
        <div class="text-caption">实验来源与致谢 · <strong class="text-primary">CoderFly</strong></div>
        <p class="dim">{{ lab.tip }}</p>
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
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, h, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { labs } from '@/data/labs'
import { getCase } from '@/data/cases'
import { useLinkStore } from '@/stores/link'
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
const lab = computed(() => labs[id.value])
const demoName = computed(() => id.value === 'canvas' ? 'ParticleDemo' : getCase(lab.value.caseId).demo)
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
function reset() {
  settings.value = Object.fromEntries(Object.entries(lab.value.fields).map(([key, f]) => [key, f.initial]))
  if(id.value==='field' && route.query.tool==='roam')settings.value.mode='roam'
  revision.value++
  log('已加载默认参数 · ' + lab.value.title)
}
function choices(f) {
  return Object.entries(f.options).map(([key, label]) => ({ label, value: typeof f.initial === 'number' ? Number(key) : key }))
}
watch(()=>route.query.tool,tool=>{if(id.value==='field')settings.value.mode=tool==='roam'?'roam':'contour'})
watch(id, () => {
  logs.value = []
  samples.value = []
  baseline.value = 0
  store.selectCase(lab.value.caseId)
  store.hoverCase(null)
  reset()
}, { immediate: true })
watch(() => ({ ...settings.value }), (next, prev) => {
  for (const [key, value] of Object.entries(next)) {
    if (prev[key] !== value) log(lab.value.fields[key].label + ' → ' + (lab.value.fields[key].options?.[value] ?? value))
  }
})
const sources = import.meta.glob(['../lib/graph.worker.ts','../lib/hex.ts','../lib/battle.ts','../lib/replay.ts','../lib/itinerary.ts','../components/field/FieldRoam.vue','../lib/contours.ts','../lib/field.ts','../components/field/Transect.vue','../components/field/FieldTerrain.vue','../demos/ParticleDemo.vue','../components/MonitorGlobe.vue'], { query: '?raw', import: 'default' })
watch([tab, id], async (_, __, cleanup) => {
  if (tab.value !== 'source') return
  let stale = false
  cleanup(() => { stale = true })
  source.value = '正在加载…'
  try {
    const files = id.value === 'field' ? ['lib/itinerary.ts','components/field/FieldRoam.vue',lab.value.source,'components/field/Transect.vue','lib/field.ts','components/field/FieldTerrain.vue'] : [lab.value.source]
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
    const values = {}
    for (const [key, f] of Object.entries(lab.value.fields)) {
      const value = data.params[key]
      if (typeof value !== typeof f.initial) throw Error()
      if (f.options && !choices(f).some(item => item.value === value)) throw Error()
      if (f.min != null && (value < f.min || value > f.max || (value - f.min) % f.step !== 0)) throw Error()
      values[key] = value
    }
    Object.assign(settings.value, values)
    log('已导入参数')
    $q.notify('已导入参数')
  } catch {
    $q.notify('请选择当前实验导出的有效 JSON 文件')
  }
}

let frames = 0, last = 0, raf
function sample(time) {
  if (!last) last = time
  frames++
  if (time - last >= 1000) {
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
  $q.dark.set(store.dark)
  document.addEventListener('fullscreenchange', syncFull)
  raf = requestAnimationFrame(sample)
})
onUnmounted(() => {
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
</style>
