<template>
  <DemoFrame title="六边形网格引擎 · 寻路" color="#22d3ee" :fps="fps">
    <template #tools>
      <q-btn-toggle v-model="flat" dense size="sm" unelevated toggle-color="accent"
        :options="[{ label: '尖顶', value: false }, { label: '平顶', value: true }]" />
      <q-btn-toggle v-model="costMode" dense size="sm" unelevated toggle-color="accent"
        :options="[{ label: '等代价', value: 'uniform' }, { label: '地形代价', value: 'terrain' }]" />
      <q-toggle v-model="showCoords" dense size="sm" label="坐标" />
      <q-toggle v-model="showRange" dense size="sm" label="3 格范围" />
      <q-btn dense flat size="sm" icon="refresh" @click="reset">
        <q-tooltip>重置网格与障碍</q-tooltip>
      </q-btn>
    </template>

    <div class="hex-wrap">
      <canvas ref="canvas" @mousemove="onMove" @mouseleave="onLeave" @click="onClick" @contextmenu.prevent="onRight" />
      <div class="hint mono">
        <span>左键：依次设定起点 → 终点</span>
        <span>右键 / 右键拖拽：切换障碍</span>
      </div>
    </div>

    <template #metrics>
      <div class="metric"><span class="k">网格</span><span class="v mono">{{ cols }}×{{ rows }} · {{ cells.size }} 格</span></div>
      <div class="metric"><span class="k">悬停</span><span class="v mono">{{ hoverLabel }}</span></div>
      <div class="metric"><span class="k">路径</span><span class="v mono">{{ path.length ? `${path.length - 1} 步` : '不可达' }}</span></div>
      <div class="metric"><span class="k">A* 扩展</span><span class="v mono">{{ visited }} 格 · {{ ms.toFixed(2) }} ms</span></div>
      <div class="metric"><span class="k">障碍</span><span class="v mono">{{ blockedCount }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup>
import { computed, onMounted, reactive, shallowRef, ref, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { useCanvas } from '@/lib/useCanvas'
import { buildGrid, cellAt, findPath, range, axialToOffset, axialToCube } from '@/lib/hex'
import { drawMap, fitGrid, eventToHex } from '@/lib/hexRender'
import { palette } from '@/lib/theme'

const COLS = 30
const ROWS = 18
const flat = ref(false)
const costMode = ref('terrain')
const showCoords = ref(false)
const showRange = ref(false)

const canvas = ref(null)
const cells = shallowRef(buildGrid(COLS, ROWS, flat.value))
const hover = ref(null)
const marks = reactive({ start: { q: 0, r: 2 }, goal: { q: 13, r: 14 } })
const result = reactive({ path: [], visited: 0, ms: 0 })
const view = { size: 18, ox: 0, oy: 0 }
let brushing = false
let brushValue = true

const path = computed(() => result.path)
const visited = computed(() => result.visited)
const ms = computed(() => result.ms)
const blockedCount = computed(() => [...cells.value.values()].filter((c) => c.blocked).length)
const hoverLabel = computed(() => {
  const h = hover.value
  if (!h) return '—'
  const c = axialToCube(h)
  const o = axialToOffset(h, flat.value)
  return `axial(${h.q},${h.r})  cube(${c.q},${c.r},${c.s})  offset(${o.col},${o.row})`
})

function solve() {
  if (!cellAt(cells.value, marks.start) || !cellAt(cells.value, marks.goal)) { result.path = []; return }
  const fn = costMode.value === 'terrain'
    ? undefined
    : (c) => (c.blocked ? Infinity : 1)
  const r = findPath(cells.value, marks.start, marks.goal, fn)
  result.path = r.path; result.visited = r.visited; result.ms = r.ms
}

function rebuild() {
  cells.value = buildGrid(COLS, ROWS, flat.value)
  if (!cellAt(cells.value, marks.start)) marks.start = { q: -COLS / 2, r: 0 }
  if (!cellAt(cells.value, marks.goal)) marks.goal = { q: COLS / 2 - 1, r: 0 }
  solve()
}

function hit(e) { return eventToHex(e, canvas.value, view, flat.value) }

function onMove(e) {
  hover.value = hit(e)
  if (brushing) toggleBlock(hover.value, brushValue)
}
function onLeave() { hover.value = null; brushing = false }
function onClick(e) {
  const h = hit(e)
  if (!cellAt(cells.value, h) || cellAt(cells.value, h).blocked) return
  // 两次点击为一组：先起点，再终点；已有终点时重新从起点开始
  if (!marks.pending) { marks.start = h; marks.goal = null; marks.pending = true }
  else { marks.goal = h; marks.pending = false }
  solve()
}
function onRight(e) {
  const h = hit(e)
  const cell = cellAt(cells.value, h)
  if (!cell) return
  brushing = true
  brushValue = !cell.blocked
  toggleBlock(h, brushValue)
  window.addEventListener('mouseup', () => { brushing = false }, { once: true })
}
function toggleBlock(h, val) {
  const cell = cellAt(cells.value, h)
  if (!cell || cell.terrain === 3) return
  cell.blocked = val
  const isMark = (m) => m && m.q === h.q && m.r === h.r
  if (val && isMark(marks.start)) marks.start = null
  if (val && isMark(marks.goal)) marks.goal = null
  if (marks.start && !marks.goal) marks.pending = true
  solve()
  requestDraw()
}
function reset() {
  marks.start = { q: 0, r: 2 }; marks.goal = { q: 13, r: 14 }; marks.pending = false
  rebuild()
}

const { fps, requestDraw } = useCanvas(canvas, {
  continuous: false,
  name: '六边形引擎',
  onFrame(ctx, w, h) {
    Object.assign(view, fitGrid(w, h, cells.value, flat.value))
    drawMap(ctx, w, h, cells.value, {
      ...view, flat: flat.value, pal: palette(), hover: hover.value, path: result.path,
      range: showRange.value && marks.start ? range(marks.start, 3) : [],
      units: [], showCoords: showCoords.value,
    })
  },
})

onMounted(() => { rebuild() })
watch([flat, costMode, showCoords, showRange, hover, cells], () => requestDraw())
watch([flat, costMode], () => solve())
</script>

<style scoped lang="scss">
.hex-wrap { position: relative; height: 420px; background: var(--bg); }
canvas { width: 100%; height: 100%; cursor: crosshair; }
.hint {
  position: absolute; left: 12px; bottom: 10px; display: flex; gap: 14px;
  font-size: 11px; color: var(--text-faint); pointer-events: none;
}
.metric { display: flex; gap: 6px; font-size: 12px; }
.metric .k { color: var(--text-faint); }
.metric .v { color: var(--text); }
</style>
