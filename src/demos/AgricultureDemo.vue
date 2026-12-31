<template>
  <DemoFrame title="遥感监测 · 一张图" color="#16a34a">
    <template #tools>
      <q-badge outline color="positive">真实项目能力复刻 · 演示数据</q-badge>
      <q-btn dense flat size="sm" icon="refresh" aria-label="重置农业遥感演示" @click="resetDemo">
        <q-tooltip>重置项目、影像与预警</q-tooltip>
      </q-btn>
    </template>

    <div class="agri-shell">
      <aside class="project-panel">
        <div class="panel-title">
          <span>监测项目</span>
          <span class="mono faint">{{ projects.length }}</span>
        </div>
        <div class="project-list">
          <button v-for="p in projects" :key="p.id" type="button" class="project-card"
            :class="{ selected: selectedProjectId === p.id }" @click="selectProject(p.id)">
            <span class="project-top">
              <span class="project-type" :class="{ build: p.type === '建筑工程' }">{{ p.type }}</span>
              <span v-if="openByProject(p.id)" class="open-badge">{{ openByProject(p.id) }} 条预警</span>
            </span>
            <b>{{ p.name }}</b>
            <span class="project-meta">{{ p.crop }} · {{ p.area }}</span>
            <span class="project-code mono">{{ p.code }}</span>
          </button>
        </div>
        <div class="panel-note">项目卡片、地块、预警三处双向定位</div>
      </aside>

      <main class="map-panel">
        <div class="map-controls">
          <label>前期
            <select v-model.number="previousIndex" aria-label="选择前期影像" @change="normalizePeriods('previous')">
              <option v-for="(p, i) in periods" :key="p.date" :value="i">{{ p.date }} · {{ p.stage }}</option>
            </select>
          </label>
          <q-icon name="compare_arrows" color="positive" size="18px" />
          <label>本期
            <select v-model.number="currentIndex" aria-label="选择本期影像" @change="normalizePeriods('current')">
              <option v-for="(p, i) in periods" :key="p.date" :value="i">{{ p.date }} · {{ p.stage }}</option>
            </select>
          </label>
        </div>

        <div class="map-wrap">
          <svg viewBox="0 0 620 340" role="img" aria-label="多期遥感影像地块卷帘对比演示">
            <defs>
              <linearGradient id="agri-ground" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#18251d" />
                <stop offset="1" stop-color="#273326" />
              </linearGradient>
              <pattern id="agri-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#dbe7d0" stroke-opacity="0.055" stroke-width="1" />
              </pattern>
              <clipPath id="agri-current-clip">
                <rect :x="splitPx" y="0" :width="620 - splitPx" height="340" />
              </clipPath>
            </defs>
            <rect width="620" height="340" fill="url(#agri-ground)" />
            <rect width="620" height="340" fill="url(#agri-grid)" />
            <path d="M-20 277 C90 236 148 308 262 266 S440 201 650 245" fill="none" stroke="#5b8cff" stroke-opacity="0.26" stroke-width="20" />
            <path d="M-20 277 C90 236 148 308 262 266 S440 201 650 245" fill="none" stroke="#a5d8ff" stroke-opacity="0.35" stroke-width="2" />
            <path d="M18 206 L602 80 M108 340 L512 0" fill="none" stroke="#d7cda8" stroke-opacity="0.22" stroke-width="6" />

            <g pointer-events="none">
              <polygon v-for="plot in selectedProject.plots" :key="'previous-' + plot.id" :points="plot.points"
                :fill="plotColor(plot, previousIndex)" fill-opacity="0.88" stroke="#ecf7e7" stroke-opacity="0.42" stroke-width="1.5" />
            </g>
            <g clip-path="url(#agri-current-clip)" pointer-events="none">
              <polygon v-for="plot in selectedProject.plots" :key="'current-' + plot.id" :points="plot.points"
                :fill="plotColor(plot, currentIndex)" fill-opacity="0.92" stroke="#ffffff" stroke-opacity="0.56" stroke-width="1.5" />
            </g>

            <g v-for="plot in selectedProject.plots" :key="'label-' + plot.id" pointer-events="none">
              <text :x="plot.label[0]" :y="plot.label[1] - 5" text-anchor="middle" class="plot-name">{{ plot.name }}</text>
              <text :x="plot.label[0]" :y="plot.label[1] + 12" text-anchor="middle" class="plot-value">{{ metricText(plot, currentIndex) }}</text>
            </g>
            <polygon v-for="plot in selectedProject.plots" :key="'hit-' + plot.id" :points="plot.points" class="plot-hit"
              :class="{ selected: selectedPlotId === plot.id, warned: plotWarning(plot.id) }" fill="transparent"
              :stroke="selectedPlotId === plot.id ? '#ffffff' : plotWarning(plot.id) ? '#ef4444' : 'transparent'"
              :stroke-width="selectedPlotId === plot.id ? 4 : 3" tabindex="0" role="button"
              :aria-label="`选择地块 ${plot.name}`" @click="selectPlot(plot.id)" @keydown.enter="selectPlot(plot.id)" />

            <line :x1="splitPx" y1="0" :x2="splitPx" y2="340" stroke="#ffffff" stroke-width="2" />
            <circle :cx="splitPx" cy="170" r="15" fill="#ffffff" />
            <text :x="splitPx" y="175" text-anchor="middle" class="swipe-icon">‹ ›</text>
            <text x="14" y="326" class="period-label">{{ periods[previousIndex].date }} · 前期</text>
            <text x="606" y="326" text-anchor="end" class="period-label">{{ periods[currentIndex].date }} · 本期</text>
          </svg>
          <span class="map-source mono">ArcGIS · WGS84</span>
          <span class="map-demo-tag">多期影像卷帘</span>
        </div>

        <input v-model.number="split" class="swipe-range" type="range" min="10" max="90" aria-label="拖动影像卷帘分界线">
        <div class="map-caption">
          <span><i class="legend low" />低值 / 风险</span>
          <span><i class="legend mid" />过渡</span>
          <span><i class="legend high" />正常</span>
          <span class="caption-hint">点击地块查看当前期指标</span>
        </div>
      </main>

      <aside class="warning-panel">
        <div class="panel-title">
          <span>预警处置</span>
          <span class="open-count">{{ openByProject(selectedProjectId) }} 未解除</span>
        </div>
        <div class="warning-filters" role="group" aria-label="筛选预警状态">
          <button v-for="f in warningFilters" :key="f.value" type="button" :class="{ active: warningFilter === f.value }"
            @click="warningFilter = f.value">{{ f.label }}</button>
        </div>
        <div class="warning-list thin-scroll">
          <article v-for="w in visibleWarnings" :key="w.id" class="warning-card"
            :class="{ active: activeWarningId === w.id, resolved: w.status === 'resolved' }"
            role="button" tabindex="0" @click="focusWarning(w)" @keydown.enter="focusWarning(w)">
            <div class="warning-head">
              <span class="warning-level" :class="w.level">{{ levelName(w.level) }}</span>
              <span class="mono warning-id">{{ w.id }}</span>
            </div>
            <b>{{ w.indicator }}</b>
            <div class="warning-values"><span>{{ w.value }}</span><small>标准 {{ w.threshold }}</small></div>
            <div class="warning-meta">{{ plotName(w.plotId) }} · {{ w.area }}</div>
            <div class="warning-meta mono">{{ w.time }}</div>
            <button v-if="w.status === 'open'" type="button" class="resolve-btn" @click.stop="resolveWarning(w.id)">解除并留痕</button>
            <div v-else class="resolve-trace"><q-icon name="verified" size="14px" />{{ w.resolvedAt }} · {{ w.note }}</div>
          </article>
          <div v-if="!visibleWarnings.length" class="warning-empty">当前筛选下暂无预警</div>
        </div>
        <div class="panel-note">线下核实处理，线上保留解除记录</div>
      </aside>
    </div>

    <template #metrics>
      <div class="metric"><span class="k">当前项目</span><span class="v">{{ selectedProject.name }}</span></div>
      <div class="metric"><span class="k">选中地块</span><span class="v mono">{{ selectedPlot?.name || '—' }}</span></div>
      <div class="metric"><span class="k">{{ selectedProject.type === '建筑工程' ? '建设进度' : 'NDVI' }}</span><span class="v mono">{{ selectedPlot ? metricText(selectedPlot, currentIndex) : '—' }}</span></div>
      <div class="metric"><span class="k">影像链路</span><span class="v mono">GeoTIFF · 解码缓存 · 卷帘</span></div>
    </template>
  </DemoFrame>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { useLinkStore } from '@/stores/link'

const periods = [
  { date: '03-15', stage: '返青期' },
  { date: '05-20', stage: '拔节期' },
  { date: '08-12', stage: '灌浆期' },
  { date: '10-28', stage: '成熟期' },
]

const projects = [
  {
    id: 'wheat', name: '冬小麦信贷监测', type: '种植监测', crop: '冬小麦', area: '1,280 亩', code: 'AGRI-2026-001',
    plots: [
      { id: 'A-01', name: 'A-01 麦田', points: '42,55 190,35 225,132 78,153', label: [132, 96], values: [0.43, 0.67, 0.82, 0.76] },
      { id: 'A-02', name: 'A-02 麦田', points: '246,46 405,66 385,166 230,142', label: [315, 109], values: [0.39, 0.63, 0.79, 0.41] },
      { id: 'A-03', name: 'A-03 麦田', points: '423,78 566,48 590,154 438,176', label: [506, 113], values: [0.46, 0.70, 0.84, 0.73] },
      { id: 'A-04', name: 'A-04 麦田', points: '108,182 254,161 288,282 143,301', label: [199, 231], values: [0.40, 0.61, 0.74, 0.68] },
    ],
  },
  {
    id: 'rice', name: '水稻长势遥感监测', type: '种植监测', crop: '水稻', area: '860 亩', code: 'AGRI-2026-002',
    plots: [
      { id: 'B-01', name: 'B-01 稻田', points: '52,68 208,38 230,151 76,166', label: [141, 106], values: [0.50, 0.72, 0.86, 0.78] },
      { id: 'B-02', name: 'B-02 稻田', points: '263,47 447,54 424,173 247,155', label: [344, 109], values: [0.47, 0.69, 0.77, 0.48] },
      { id: 'B-03', name: 'B-03 稻田', points: '358,195 566,158 590,286 383,307', label: [475, 235], values: [0.52, 0.75, 0.83, 0.71] },
    ],
  },
  {
    id: 'build', name: '仓储中心建设工程', type: '建筑工程', crop: '施工进度', area: '86.5 亩', code: 'BUILD-2026-003',
    plots: [
      { id: 'C-01', name: 'C-01 仓储区', points: '80,67 302,45 327,177 102,190', label: [204, 119], values: [0.32, 0.51, 0.69, 0.84] },
      { id: 'C-02', name: 'C-02 施工区', points: '359,66 554,80 536,208 340,187', label: [446, 135], values: [0.28, 0.46, 0.62, 0.58] },
      { id: 'C-03', name: 'C-03 配套区', points: '143,218 344,195 367,305 165,317', label: [256, 259], values: [0.22, 0.43, 0.65, 0.79] },
    ],
  },
]

function initialWarnings() {
  return [
    { id: 'W-001', projectId: 'wheat', plotId: 'A-02', level: 'red', indicator: 'NDVI 植被指数异常', value: '0.41', threshold: '≥ 0.55', area: '126.4 亩', time: '10-28 09:30', status: 'open', resolvedAt: '', note: '' },
    { id: 'W-002', projectId: 'rice', plotId: 'B-02', level: 'orange', indicator: '长势较上期下降', value: '-0.29', threshold: '波动 ≤ 0.20', area: '82.0 亩', time: '10-28 09:30', status: 'open', resolvedAt: '', note: '' },
    { id: 'W-003', projectId: 'build', plotId: 'C-02', level: 'orange', indicator: '工程进度偏差', value: '-18%', threshold: '偏差 ≥ -10%', area: '21.6 亩', time: '10-28 10:10', status: 'open', resolvedAt: '', note: '' },
    { id: 'W-004', projectId: 'wheat', plotId: 'A-04', level: 'yellow', indicator: '短时植被指数波动', value: '0.58', threshold: '≥ 0.55', area: '64.8 亩', time: '08-12 14:20', status: 'resolved', resolvedAt: '08-13 16:40', note: '现场核实为短时云影响' },
  ]
}

const store = useLinkStore()
const selectedProjectId = ref('wheat')
const selectedPlotId = ref('A-02')
const previousIndex = ref(1)
const currentIndex = ref(3)
const split = ref(52)
const warnings = ref(initialWarnings())
const warningFilter = ref('all')
const activeWarningId = ref('W-001')
const warningFilters = [{ label: '全部', value: 'all' }, { label: '未解除', value: 'open' }, { label: '已解除', value: 'resolved' }]

const selectedProject = computed(() => projects.find((p) => p.id === selectedProjectId.value) || projects[0])
const selectedPlot = computed(() => selectedProject.value.plots.find((p) => p.id === selectedPlotId.value))
const splitPx = computed(() => Math.round(620 * split.value / 100))
const visibleWarnings = computed(() => warnings.value.filter((w) => w.projectId === selectedProjectId.value && (warningFilter.value === 'all' || w.status === warningFilter.value)))

function openByProject(id) { return warnings.value.filter((w) => w.projectId === id && w.status === 'open').length }
function plotName(id) { return selectedProject.value.plots.find((p) => p.id === id)?.name || id }
function plotWarning(id) { return warnings.value.some((w) => w.projectId === selectedProjectId.value && w.plotId === id && w.status === 'open') }
function levelName(level) { return { red: '红色预警', orange: '橙色预警', yellow: '黄色预警' }[level] || '预警' }

function selectProject(id) {
  selectedProjectId.value = id
  const project = projects.find((p) => p.id === id)
  const firstWarning = warnings.value.find((w) => w.projectId === id && w.status === 'open')
  selectedPlotId.value = firstWarning?.plotId || project?.plots[0]?.id || ''
  activeWarningId.value = firstWarning?.id || ''
}
function selectPlot(id) {
  selectedPlotId.value = id
  activeWarningId.value = warnings.value.find((w) => w.projectId === selectedProjectId.value && w.plotId === id)?.id || ''
}
function focusWarning(w) {
  if (selectedProjectId.value !== w.projectId) selectProject(w.projectId)
  selectedPlotId.value = w.plotId
  activeWarningId.value = w.id
}
function resolveWarning(id) {
  const warning = warnings.value.find((w) => w.id === id)
  if (!warning || warning.status === 'resolved') return
  warning.status = 'resolved'
  warning.resolvedAt = '刚刚'
  warning.note = '现场核实完成，解除并留痕'
}
function normalizePeriods(changed) {
  if (previousIndex.value !== currentIndex.value) return
  if (changed === 'previous') currentIndex.value = (previousIndex.value + 1) % periods.length
  else previousIndex.value = (currentIndex.value + periods.length - 1) % periods.length
}
function metricText(plot, periodIndex) {
  const value = plot.values[periodIndex]
  return selectedProject.value.type === '建筑工程' ? `${Math.round(value * 100)}%` : value.toFixed(2)
}
function plotColor(plot, periodIndex) {
  const value = plot.values[periodIndex]
  if (selectedProject.value.type === '建筑工程') {
    if (value < 0.6) return '#b45309'
    if (value < 0.75) return '#ca8a04'
    return '#3b82c4'
  }
  if (value < 0.5) return '#b93832'
  if (value < 0.65) return '#c68a2d'
  if (value < 0.75) return '#8a9a3b'
  return '#2f7d42'
}
function resetDemo() {
  selectedProjectId.value = 'wheat'
  selectedPlotId.value = 'A-02'
  previousIndex.value = 1
  currentIndex.value = 3
  split.value = 52
  warnings.value = initialWarnings()
  warningFilter.value = 'all'
  activeWarningId.value = 'W-001'
}

onMounted(() => store.setLive({ fps: 0, label: '一张图交互演示', value: '' }))
onUnmounted(() => store.setLive({ fps: 0, label: '', value: '' }))
</script>

<style scoped lang="scss">
.agri-shell { display: grid; grid-template-columns: 220px minmax(0, 1fr) 300px; min-height: 470px; }
.project-panel, .warning-panel { padding: 14px; background: var(--bg-soft); min-width: 0; }
.project-panel { border-right: 1px solid var(--border-soft); display: flex; flex-direction: column; }
.warning-panel { border-left: 1px solid var(--border-soft); display: flex; flex-direction: column; }
.panel-title { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 700; color: var(--text); margin-bottom: 12px; }
.project-list { display: flex; flex-direction: column; gap: 9px; }
.project-card { text-align: left; padding: 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; transition: border-color .2s, transform .2s; }
.project-card:hover { transform: translateY(-1px); border-color: #16a34a; }
.project-card.selected { border-color: #16a34a; box-shadow: inset 3px 0 #16a34a; }
.project-card b { display: block; font-size: 12px; margin: 8px 0 5px; line-height: 1.45; }
.project-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.project-type { color: #22c55e; background: color-mix(in srgb, #16a34a 12%, transparent); border-radius: 4px; padding: 2px 5px; font-size: 9px; }
.project-type.build { color: #60a5fa; background: color-mix(in srgb, #3b82f6 12%, transparent); }
.open-badge, .open-count { color: #f87171; font-size: 9px; white-space: nowrap; }
.project-meta, .project-code { display: block; color: var(--text-dim); font-size: 10px; margin-top: 4px; }
.project-code { color: var(--text-faint); }
.panel-note { color: var(--text-faint); font-size: 10px; line-height: 1.55; margin-top: auto; padding-top: 12px; }
.map-panel { padding: 12px; min-width: 0; }
.map-controls { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.map-controls label { display: flex; align-items: center; gap: 6px; color: var(--text-dim); font-size: 11px; }
.map-controls select { max-width: 155px; border: 1px solid var(--border); background: var(--bg-soft); color: var(--text); border-radius: 6px; padding: 5px 7px; font-size: 11px; }
.map-wrap { position: relative; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; background: #18251d; }
.map-wrap svg { display: block; width: 100%; height: auto; }
.map-source, .map-demo-tag { position: absolute; top: 10px; padding: 4px 7px; border-radius: 5px; background: rgba(7, 15, 10, .72); color: #e8f5e9; font-size: 9px; backdrop-filter: blur(4px); }
.map-source { left: 10px; }
.map-demo-tag { right: 10px; }
.plot-name { fill: #ffffff; font-size: 11px; font-weight: 700; paint-order: stroke; stroke: #102316; stroke-width: 3px; }
.plot-value { fill: #ffffff; font-size: 10px; font-family: monospace; paint-order: stroke; stroke: #102316; stroke-width: 3px; }
.plot-hit { cursor: pointer; outline: none; vector-effect: non-scaling-stroke; }
.plot-hit:hover, .plot-hit:focus { stroke: #ffffff; stroke-width: 3; }
.period-label { fill: #ffffff; font-size: 10px; font-weight: 700; paint-order: stroke; stroke: #102316; stroke-width: 3px; }
.swipe-icon { fill: #17395f; font-size: 13px; font-weight: 800; }
.swipe-range { width: 100%; margin: 12px 0 4px; accent-color: #16a34a; cursor: ew-resize; }
.map-caption { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; color: var(--text-dim); font-size: 10px; }
.map-caption span { display: inline-flex; align-items: center; gap: 4px; }
.legend { width: 8px; height: 8px; border-radius: 2px; }
.legend.low { background: #b93832; }.legend.mid { background: #c68a2d; }.legend.high { background: #2f7d42; }
.caption-hint { margin-left: auto; color: var(--text-faint); }
.warning-filters { display: flex; gap: 4px; padding: 3px; background: var(--card); border: 1px solid var(--border); border-radius: 7px; margin-bottom: 10px; }
.warning-filters button { flex: 1; border: 0; border-radius: 5px; padding: 5px; background: transparent; color: var(--text-dim); font-size: 10px; cursor: pointer; }
.warning-filters button.active { background: var(--card-hover); color: var(--text); }
.warning-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; max-height: 390px; }
.warning-card { border: 1px solid var(--border); border-left: 3px solid #ef4444; border-radius: 8px; background: var(--card); padding: 9px 10px; cursor: pointer; }
.warning-card.active { border-color: #f59e0b; border-left-color: #ef4444; }
.warning-card.resolved { border-left-color: #16a34a; opacity: .76; }
.warning-card b { display: block; color: var(--text); font-size: 11px; margin: 7px 0 5px; }
.warning-head { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.warning-level { font-size: 9px; padding: 2px 5px; border-radius: 4px; }
.warning-level.red { color: #f87171; background: rgba(239, 68, 68, .12); }
.warning-level.orange { color: #fb923c; background: rgba(249, 115, 22, .12); }
.warning-level.yellow { color: #facc15; background: rgba(234, 179, 8, .12); }
.warning-id { color: var(--text-faint); font-size: 9px; }
.warning-values { display: flex; align-items: baseline; gap: 8px; }
.warning-values span { color: #f87171; font: 700 16px monospace; }
.warning-values small, .warning-meta { color: var(--text-dim); font-size: 9px; }
.warning-meta { margin-top: 4px; }
.resolve-btn { width: 100%; margin-top: 8px; padding: 5px 8px; border: 1px solid #dc2626; border-radius: 5px; background: rgba(220, 38, 38, .08); color: #f87171; font-size: 10px; cursor: pointer; }
.resolve-btn:hover { background: #dc2626; color: #ffffff; }
.resolve-trace { display: flex; align-items: flex-start; gap: 4px; color: #22c55e; font-size: 9px; line-height: 1.5; margin-top: 7px; }
.warning-empty { color: var(--text-faint); text-align: center; font-size: 11px; padding: 28px 0; }
.metric { display: flex; flex-direction: column; gap: 2px; }
.metric .k { color: var(--text-faint); font-size: 10px; }
.metric .v { color: var(--text); font-size: 11px; }
@media (max-width: 1100px) {
  .agri-shell { grid-template-columns: 190px minmax(0, 1fr); }
  .warning-panel { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--border-soft); }
  .warning-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: none; }
  .warning-panel .panel-note { margin-top: 8px; }
}
@media (max-width: 700px) {
  .agri-shell { grid-template-columns: 1fr; }
  .project-panel { border-right: 0; border-bottom: 1px solid var(--border-soft); }
  .project-list { flex-direction: row; overflow-x: auto; }
  .project-card { min-width: 200px; }
  .project-panel .panel-note { display: none; }
  .warning-list { grid-template-columns: 1fr; }
  .caption-hint { margin-left: 0; }
}
</style>
