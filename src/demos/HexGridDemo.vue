<template>
  <DemoFrame title="Leaflet 六角网格 · 寻路" color="#22d3ee" :fps="fps">
    <template #tools>
      <q-btn-toggle v-model="flat" dense size="sm" unelevated toggle-color="accent"
        :options="[{ label: '尖顶', value: false }, { label: '平顶', value: true }]" />
      <q-btn-toggle v-model="costMode" dense size="sm" unelevated toggle-color="accent"
        :options="[{ label: '等代价', value: 'uniform' }, { label: '地形代价', value: 'terrain' }]" />
      <q-toggle v-model="editBlocks" dense label="编辑障碍" />
      <q-toggle v-model="showCoords" dense size="sm" label="坐标" />
      <q-toggle v-model="showRange" dense size="sm" :label="radius + ' 格范围'" />
      <q-toggle v-model="budgetMode" dense size="sm" label="代价等时圈" />
      <q-btn dense flat icon="undo" aria-label="撤销障碍" :disable="!history.length" @click="travel(history,future)"><q-tooltip>撤销障碍</q-tooltip></q-btn>
      <q-btn dense flat icon="redo" aria-label="重做障碍" :disable="!future.length" @click="travel(future,history)"><q-tooltip>重做障碍</q-tooltip></q-btn>
      <q-btn dense flat size="sm" icon="center_focus_strong" aria-label="全图" @click="fit" />
      <q-btn dense flat size="sm" icon="refresh" aria-label="重置网格与障碍" @click="reset">
        <q-tooltip>重置网格与障碍</q-tooltip>
      </q-btn>
    </template>

    <div class="hex-wrap">
      <div ref="host" class="hex-map" />
      <canvas ref="canvas" />
      <div class="legend mono"><span v-for="(label,i) in ['平原 1','森林 2','山地 3','水域 ∞']" :key="label">
        <i :style="{background: colors.terrain[i]}" />{{ costMode === 'terrain' ? label : label.split(' ')[0] }}
      </span></div>
      <div class="hint mono">
        <span>{{ editBlocks ? '点选网格添加或移除障碍' : '拖动平移 · 滚轮缩放 · 点选起终点' }}</span>
      </div>
    </div>

    <template #metrics>
      <div class="metric mono">底图累计绘制 {{ tiles }} 瓦片 · 覆盖层 {{ draws }} 次</div>
      <div v-if="budgetMode" class="metric mono">预算 {{ radius }} · 可达 {{ area.size }} 格</div>
      <div class="metric"><span class="k">网格</span><span class="v mono">{{ cols }}×{{ rows }} · {{ cells.size }} 格</span></div>
      <div class="metric"><span class="k">悬停</span><span class="v mono">{{ hoverLabel }}</span></div>
      <div class="metric"><span class="k">路径</span><span class="v mono">{{ path.length ? `${path.length - 1} 步 · 代价 ${routeCost}` : marks.pending ? '请选择终点' : '不可达' }}</span></div>
      <div class="metric"><span class="k">A* 扩展</span><span class="v mono">{{ visited }} 格 · {{ ms.toFixed(2) }} ms</span></div>
      <div class="metric"><span class="k">障碍</span><span class="v mono">{{ blockedCount }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup lang="ts">
import { param } from '@/lib/lab'
import { triggerRef, computed, onMounted, onBeforeUnmount, reactive, shallowRef, ref, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { useCanvas } from '@/lib/useCanvas'
import { type HexCell, buildGrid, cellAt, findPath, range, reachable, hexToPixel, axialToOffset, axialToCube } from '@/lib/hex'
import { drawMap, drawHex, eventToHex } from '@/lib/hexRender'
import L from 'leaflet'
import { BASE_SIZE, terrainLayer, gridBounds } from '@/lib/hexTiles'
import { useLinkStore } from '@/stores/link'
import { palette, alpha } from '@/lib/theme'

const cols = param('cols', 30)
const rows = param('rows', 18)
const editBlocks = param('editBlocks', false)
const flat = param('flat', false)
const costMode = param('costMode', 'terrain')
const showCoords = param('showCoords', false)
const radius = param('radius', 3)
const showRange = param('showRange', false)

const store = useLinkStore()
const colors = ref(palette())
const host = ref(null)
const budgetMode = param('budgetMode', false)
const tiles = ref(0)
const draws = ref(0)
let map, terrain, observer
const canvas = ref(null)
const cells = shallowRef(buildGrid(cols.value, rows.value, flat.value))
const hover = ref(null)
const marks = reactive({ pending: false, start: { q: 0, r: 2 }, goal: { q: 13, r: 14 } })
const result = reactive({ path: [], visited: 0, ms: 0 })
const view = { size: 18, ox: 0, oy: 0 }
let brushing = false
let brushValue = true

const area = computed(() => budgetMode.value && marks.start
  ? reachable(cells.value, marks.start, radius.value, costMode.value === 'uniform') : new Map())
const path = computed(() => result.path)
const visited = computed(() => result.visited)
const ms = computed(() => result.ms)
const blocked = computed(() => [...cells.value.values()].filter(c => c.blocked))
const blockedCount = computed(() => blocked.value.length)
const routeCost = computed(() => path.value.slice(1).reduce((sum,h) =>
  sum + (costMode.value === 'uniform' ? 1 : cellAt(cells.value,h).cost), 0))
const hoverLabel = computed(() => {
  const h = hover.value
  if (!h) return '—'
  const c = axialToCube(h)
  const o = axialToOffset(h, flat.value)
  return `axial(${h.q},${h.r})  cube(${c.q},${c.r},${c.s})  offset(${o.col},${o.row})`
})

function solve() {
  requestDraw()
  if (!marks.start || !marks.goal || !cellAt(cells.value, marks.start) || !cellAt(cells.value, marks.goal)) {
    Object.assign(result, { path: [], visited: 0, ms: 0 })
    return
  }
  if (costMode.value === 'terrain' && !Number.isFinite(cellAt(cells.value, marks.start).cost)) {
    Object.assign(result, { path: [], visited: 0, ms: 0 })
    return
  }
  const fn = costMode.value === 'terrain'
    ? undefined
    : (c) => (c.blocked ? Infinity : 1)
  const r = findPath(cells.value, marks.start, marks.goal, fn)
  result.path = r.path; result.visited = r.visited; result.ms = r.ms
}

type BlockEdit = {cell: HexCell; value: boolean; before: typeof marks; after: typeof marks}
const history = shallowRef<BlockEdit[]>([])
const future = shallowRef<BlockEdit[]>([])
function travel(from:BlockEdit[],to:BlockEdit[]) {
  const edit = from.pop()
  if (!edit) return
  const undo = from === history.value
  edit.cell.blocked = undo ? !edit.value : edit.value
  Object.assign(marks,undo ? edit.before : edit.after)
  to.push(edit)
  triggerRef(history)
  triggerRef(future)
  triggerRef(cells)
  solve()
}
function rebuild() {
  history.value = []
  future.value = []
  hover.value = null
  cells.value = buildGrid(cols.value, rows.value, flat.value)
  const available = [...cells.value.values()].filter(c => !c.blocked && Number.isFinite(c.cost))
  if (!marks.start || !Number.isFinite(cellAt(cells.value, marks.start)?.cost)) marks.start = available[0]
  if (!marks.goal || !Number.isFinite(cellAt(cells.value, marks.goal)?.cost)) marks.goal = available.at(-1)
  marks.pending = false
  terrain?.remove()
  terrain = terrainLayer(cells.value, cols.value, rows.value, flat.value, () => showCoords.value, () => tiles.value++)
  fit()
  terrain.addTo(map)
  solve()
}

function fit() {
  const bounds = gridBounds(cols.value, rows.value, flat.value)
  map.setMaxBounds(null)
  map.fitBounds(bounds, { padding: [16,24], animate:false })
  map.setMaxBounds(bounds.pad(.45))
}
function syncView() {
  const origin = map.latLngToContainerPoint([0,0])
  Object.assign(view, { size: BASE_SIZE * map.getZoomScale(map.getZoom(),0), ox:origin.x, oy:origin.y })
}
function hit(e) {
  syncView()
  return eventToHex(e.originalEvent, canvas.value, view, flat.value)
}

function onMove(e) {
  const h = hit(e)
  hover.value = cellAt(cells.value, h)
  if (!hover.value) return
  if (brushing) toggleBlock(hover.value, brushValue)
}
function onLeave() { hover.value = null; brushing = false }
function onClick(e) {
  const h = hit(e)
  const cell = cellAt(cells.value, h)
  if (!cell) return
  if (editBlocks.value) return toggleBlock(h, !cell.blocked)
  if (cell.blocked || (costMode.value === 'terrain' && !Number.isFinite(cell.cost))) return
  // 点选新的起点后，历史记录中的标记坐标已失效。
  history.value = []
  future.value = []
  // 两次点击为一组：先起点，再终点；已有终点时重新从起点开始
  if (!marks.pending) { marks.start = h; marks.goal = null; marks.pending = true }
  else { marks.goal = h; marks.pending = false }
  solve()
}
function onRight(e) {
  if (e.originalEvent.button !== 2) return
  const h = hit(e)
  const cell = cellAt(cells.value, h)
  if (!cell) return
  brushing = Boolean(e.originalEvent.buttons & 2)
  brushValue = !cell.blocked
  toggleBlock(h, brushValue)
  if (brushing) window.addEventListener('mouseup', onLeave, { once: true })
}
function toggleBlock(h, val) {
  const cell = cellAt(cells.value, h)
  if (!cell || cell.terrain === 3) return
  if (cell.blocked === val) return
  const before = {...marks}
  cell.blocked = val
  triggerRef(cells)
  const isMark = (m) => m && m.q === h.q && m.r === h.r
  if (val && isMark(marks.start)) marks.start = null
  if (val && isMark(marks.goal)) marks.goal = null
  marks.pending = Boolean(marks.start && !marks.goal)
  history.value = [...history.value.slice(-99),{cell,value:val,before,after:{...marks}}]
  future.value = []
  solve()
  requestDraw()
}
function reset() {
  editBlocks.value = false
  marks.start = { q: 0, r: 2 }; marks.goal = { q: 13, r: 14 }; marks.pending = false
  rebuild()
}

const { fps, requestDraw } = useCanvas(canvas, {
  continuous: false,
  name: '六边形引擎',
  onFrame(ctx, w, h) {
    if (!terrain) return
    syncView()
    draws.value++
    drawMap(ctx, w, h, cells.value, {
      ...view, overlay: true, flat: flat.value, pal: palette(), hover: hover.value, path: result.path,
      range: !budgetMode.value && showRange.value && marks.start ? range(marks.start, radius.value) : [],
      units: [], showCoords: showCoords.value,
    })
    for (const cell of blocked.value) {
      const p = hexToPixel(cell,view.size,flat.value)
      drawHex(ctx,p.x+view.ox,p.y+view.oy,view.size,flat.value)
      ctx.fillStyle = colors.value.faint
      ctx.fill()
    }
    for (const [cell,cost] of area.value) {
      const p = hexToPixel(cell,view.size,flat.value)
      drawHex(ctx,p.x+view.ox,p.y+view.oy,view.size,flat.value)
      ctx.fillStyle = alpha('#22d3ee', .48 - .36 * cost / radius.value)
      ctx.fill()
    }
    for (const [cell,label] of [[marks.start,'起'],[marks.goal,'终']] as const) {
      if (!cell) continue
      const p = hexToPixel(cell,view.size,flat.value)
      ctx.fillStyle = label === '起' ? '#22d3ee' : '#fbbf24'
      ctx.beginPath()
      ctx.arc(p.x+view.ox,p.y+view.oy,10,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = '#061721'
      ctx.font = 'bold 11px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label,p.x+view.ox,p.y+view.oy)
    }
  },
})

onMounted(() => {
  map = L.map(host.value, { crs: L.CRS.Simple, zoomSnap:.25, minZoom:-4, maxZoom:4, zoomAnimation:false, doubleClickZoom:false })
  map.on('move', requestDraw).on('mousemove',onMove).on('mouseout',onLeave)
    .on('click',onClick).on('contextmenu',onRight)
  rebuild()
  observer = new ResizeObserver(() => map.invalidateSize())
  observer.observe(host.value)
})
onBeforeUnmount(() => { window.removeEventListener('mouseup',onLeave); observer?.disconnect(); map?.remove() })
watch(() => store.dark, () => { colors.value = palette(); terrain.redraw() })
watch(showCoords, () => terrain.redraw())
watch(budgetMode, requestDraw)
watch([flat, costMode, showCoords, showRange, radius, hover, cells], () => requestDraw())
watch([cols, rows, flat], rebuild)
watch(costMode, solve)
</script>

<style scoped lang="scss">
.hex-wrap { position: relative; height: 420px; background: var(--bg); }
.hex-map, canvas { position:absolute; inset:0; width:100%; height:100%; z-index:0; }
.hex-map { background:var(--bg); }
canvas { pointer-events:none; z-index:1; }
.legend, .hint { z-index:2; padding:5px 9px; border-radius:6px; background:var(--card); }
.legend { position:absolute; top:10px; right:10px; pointer-events:none; display:flex; gap:9px; font-size:11px; }
.legend i { display:inline-block; width:10px; height:10px; margin-right:4px; border:1px solid var(--border); }
.hint {
  position: absolute; left: 12px; bottom: 10px; display: flex; gap: 14px;
  font-size: 11px; color: var(--text-faint); pointer-events: none;
}
.metric { display: flex; gap: 6px; font-size: 12px; }
.metric .k { color: var(--text-faint); }
.metric .v { color: var(--text); }
</style>
