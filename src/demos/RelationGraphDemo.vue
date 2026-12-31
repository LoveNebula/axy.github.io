<template>
  <DemoFrame title="RelationGraph · Canvas 力导向" color="#8b5cf6" :fps="fps">
    <template #tools>
      <span class="ctl faint">节点</span>
      <q-slider v-model="count" :min="500" :max="8000" :step="500" dense snap color="accent" style="width: 130px" />
      <span class="mono faint ctl">{{ count }}</span>
      <q-toggle v-model="brushMode" dense size="sm" label="框选" />
      <q-toggle v-model="showLinks" dense size="sm" label="连线" />
      <q-btn dense flat size="sm" icon="shuffle" @click="reheat"><q-tooltip>重新布局</q-tooltip></q-btn>
      <q-btn dense flat size="sm" icon="center_focus_strong" @click="resetZoom"><q-tooltip>复位视图</q-tooltip></q-btn>
    </template>

    <div class="rg">
      <div class="rg-canvas" :class="{ brushing: brushMode }">
        <canvas ref="canvas" @mousemove="onHover" />
      </div>
      <aside class="rg-side thin-scroll">
        <div class="block">
          <div class="blk-h">集群分布 <span class="faint">点击跳转案例</span></div>
          <div v-for="c in cases" :key="c.id" class="cluster-row lk" :class="{ 'is-hot': store.selectedCaseId === c.id }"
            @click="store.selectCase(c.id)" @mouseenter="store.hoverCase(c.id)" @mouseleave="store.hoverCase(null)">
            <span class="sw" :style="{ background: c.color }" />
            <span class="name">{{ c.short }}</span>
            <span class="mono faint">{{ clusterCount(c.id) }}</span>
            <span v-if="selByCluster(c.id)" class="mono sel">选中 {{ selByCluster(c.id) }}</span>
          </div>
        </div>
        <div class="block">
          <div class="blk-h">悬停节点</div>
          <div v-if="hovered" class="mono detail">
            <div>#{{ hovered.id }} · {{ caseName(hovered.cluster) }}</div>
            <div>度 {{ hovered.degree }} · 连线 {{ Math.round(hovered.r * 10) / 10 }}</div>
          </div>
          <div v-else class="faint small">移动鼠标查看节点；点击可固定/解锁节点</div>
        </div>
        <div class="block">
          <div class="blk-h">框选结果 <span class="mono faint">{{ selected.size }}</span></div>
          <div v-if="!selected.size" class="faint small">开启「框选」后在画布上拖出选区</div>
          <div v-else class="sel-list mono thin-scroll">
            <div v-for="n in topSelected" :key="n.id" class="sel-row">
              <span class="sw" :style="{ background: caseColor(n.cluster) }" />#{{ n.id }} 度 {{ n.degree }}
            </div>
          </div>
          <q-btn v-if="selected.size" dense flat size="sm" icon="clear" label="清除选区" @click="selected.clear()" />
        </div>
      </aside>
    </div>

    <template #metrics>
      <div class="metric"><span class="k">节点</span><span class="v mono">{{ nodes.length }}</span></div>
      <div class="metric"><span class="k">连线</span><span class="v mono">{{ links.length }}</span></div>
      <div class="metric"><span class="k">渲染</span><span class="v mono">{{ renderMs.toFixed(1) }} ms</span></div>
      <div class="metric"><span class="k">布局</span><span class="v mono">{{ simActive ? '运行中' : '已收敛' }}</span></div>
      <div class="metric"><span class="k">缩放</span><span class="v mono">×{{ transform.k.toFixed(2) }}</span></div>
      <div class="metric"><span class="k">选中</span><span class="v mono">{{ selected.size }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import { quadtree } from 'd3-quadtree'
import { select } from 'd3-selection'
import { zoom, zoomIdentity } from 'd3-zoom'
import DemoFrame from '@/components/DemoFrame.vue'
import { useCanvas } from '@/lib/useCanvas'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { alpha, palette } from '@/lib/theme'

const store = useLinkStore()
const canvas = ref(null)
const count = ref(5000)
const brushMode = ref(false)
const showLinks = ref(true)
const transform = reactive({ k: 1, x: 0, y: 0 })
const hovered = ref(null)
const selected = reactive(new Set())
const renderMs = ref(0)
const simActive = ref(false)
const nodes = shallowRef([])
const links = shallowRef([])
const counts = ref({})
let sim = null
let tree = null

const caseName = (id) => cases.find((c) => c.id === id)?.name || id
const caseColor = (id) => cases.find((c) => c.id === id)?.color || '#888'
const clusterCount = (id) => counts.value[id] || 0
const selByCluster = (id) => [...selected].filter((n) => n.cluster === id).length
const topSelected = computed(() => [...selected].sort((a, b) => b.degree - a.degree).slice(0, 12))

function build(n) {
  const clusters = cases.map((c) => c.id)
  const centers = {}
  clusters.forEach((id, i) => {
    const a = (Math.PI * 2 * i) / clusters.length - Math.PI / 2
    centers[id] = { x: Math.cos(a) * 260, y: Math.sin(a) * 200 }
  })
  const list = []
  const edges = []
  const cnt = {}
  let id = 0
  clusters.forEach((cid, ci) => {
    const share = Math.round(n * (ci === 0 ? 0.28 : ci === 1 ? 0.24 : ci === 2 ? 0.2 : ci === 3 ? 0.16 : 0.12))
    cnt[cid] = share
    const local = []
    for (let i = 0; i < share; i++) {
      const node = { id: ++id, cluster: cid, degree: 0, r: 1 }
      local.push(node)
      list.push(node)
      // 优先连接：偏向已高度数的节点，形成枢纽
      if (i > 0) {
        const linksN = 1 + (Math.random() < 0.25 ? 1 : 0)
        for (let k = 0; k < linksN; k++) {
          const j = Math.floor(Math.pow(Math.random(), 1.6) * i)
          const target = local[j]
          edges.push({ source: node, target })
          node.degree++; target.degree++
        }
      }
      // 跨集群弱连接
      if (Math.random() < 0.02 && ci > 0) {
        const t = list[Math.floor(Math.random() * (list.length - share))]
        if (t && t !== node) { edges.push({ source: node, target: t }); node.degree++; t.degree++ }
      }
    }
  })
  for (const nd of list) nd.r = 1.5 + Math.sqrt(nd.degree) * 0.8
  nodes.value = list
  links.value = edges
  counts.value = cnt

  sim = forceSimulation(list)
    .force('charge', forceManyBody().strength(-18).distanceMax(160))
    .force('link', forceLink(edges).id((d) => d.id).distance(16).strength(0.15))
    .force('collide', forceCollide().radius((d) => d.r + 1))
    .force('cx', forceX((d) => centers[d.cluster].x).strength(0.12))
    .force('cy', forceY((d) => centers[d.cluster].y).strength(0.12))
    .alphaDecay(0.045)
    .velocityDecay(0.5)
    .on('tick', () => {
      tree = null
      simActive.value = true
      requestDraw()
    })
    .on('end', () => { simActive.value = false; requestDraw() })
  simActive.value = true
}

function ensureTree() {
  if (!tree) tree = quadtree(nodes.value, (d) => d.x, (d) => d.y)
  return tree
}
function reheat() { if (sim) { sim.alpha(0.8).restart() } }
function centerTransform() {
  const c = canvas.value
  return zoomIdentity.translate((c?.clientWidth || 600) / 2, (c?.clientHeight || 420) / 2)
}
function resetZoom() {
  select(canvas.value).transition().duration(400).call(zoomBehavior.transform, centerTransform())
}

// ---- 拾取 / 交互 ----
function nodeAt(e) {
  const rect = canvas.value.getBoundingClientRect()
  const mx = (e.clientX - rect.left - transform.x) / transform.k
  const my = (e.clientY - rect.top - transform.y) / transform.k
  const t = ensureTree()
  const r = Math.max(6, 10 / transform.k)
  return t.find(mx, my, r)
}
function onHover(e) {
  if (brushMode.value) return
  const n = nodeAt(e)
  hovered.value = n || null
  canvas.value.style.cursor = n ? 'pointer' : 'grab'
  requestDraw()
}
function onClick(e) {
  const n = nodeAt(e)
  if (!n) return
  if (n.fx !== undefined && n.fx !== null) { n.fx = null; n.fy = null }
  else { n.fx = n.x; n.fy = n.y }
  reheat()
}
let brushStart = null
let brushRect = reactive({ x: 0, y: 0, w: 0, h: 0 })
function toWorld(e) {
  const rect = canvas.value.getBoundingClientRect()
  return { x: (e.clientX - rect.left - transform.x) / transform.k, y: (e.clientY - rect.top - transform.y) / transform.k }
}
function onDown(e) {
  if (!brushMode.value || e.button !== 0) return
  brushStart = toWorld(e)
  brushRect = { x: brushStart.x, y: brushStart.y, w: 0, h: 0 }
  window.addEventListener('mousemove', onBrushMove)
  window.addEventListener('mouseup', onBrushUp, { once: true })
}
function onBrushMove(e) {
  if (!brushStart) return
  const p = toWorld(e)
  brushRect = { x: Math.min(brushStart.x, p.x), y: Math.min(brushStart.y, p.y), w: Math.abs(p.x - brushStart.x), h: Math.abs(p.y - brushStart.y) }
  requestDraw()
}
function onBrushUp() {
  window.removeEventListener('mousemove', onBrushMove)
  if (!brushStart) return
  const r = brushRect
  selected.clear()
  ensureTree().visit((quad, x0, y0, x1, y1) => {
    if (!quad.length) {
      const d = quad.data
      if (d.x >= r.x && d.x <= r.x + r.w && d.y >= r.y && d.y <= r.y + r.h) selected.add(d)
      return
    }
    return r.x > x1 || r.x + r.w < x0 || r.y > y1 || r.y + r.h < y0
  })
  brushStart = null
  brushRect = { x: 0, y: 0, w: 0, h: 0 }
  requestDraw()
}

let zoomBehavior = null
const { fps, requestDraw } = useCanvas(canvas, {
  continuous: false,
  name: '关系图谱',
  onFrame(ctx, w, h) {
    const t0 = performance.now()
    ctx.save()
    const pal = palette()
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
    ctx.translate(transform.x, transform.y)
    ctx.scale(transform.k, transform.k)
    const k = transform.k
    const nds = nodes.value
    const sel = selected
    const hv = hovered.value
    // 连线：按缩放级别 LOD
    if (showLinks.value && k > 0.5) {
      ctx.lineWidth = 0.6 / k
      ctx.strokeStyle = alpha(pal.dim, 0.18)
      ctx.beginPath()
      for (const l of links.value) { ctx.moveTo(l.source.x, l.source.y); ctx.lineTo(l.target.x, l.target.y) }
      ctx.stroke()
    }
    // 节点：按集群分批绘制，减少切换样式的次数
    for (const c of cases) {
      const col = c.color
      const focus = store.hoverCaseId
      ctx.fillStyle = focus && focus !== c.id ? alpha(col, 0.15) : alpha(col, 0.85)
      ctx.beginPath()
      for (const n of nds) {
        if (n.cluster !== c.id) continue
        ctx.moveTo(n.x + n.r, n.y)
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    // 选中态
    if (sel.size) {
      ctx.strokeStyle = '#22d3ee'
      ctx.lineWidth = 1.5 / k
      ctx.beginPath()
      for (const n of sel) { ctx.moveTo(n.x + n.r + 1, n.y); ctx.arc(n.x, n.y, n.r + 1, 0, Math.PI * 2) }
      ctx.stroke()
    }
    // 枢纽标签（LOD：放大且度数足够高时显示）
    if (k > 1.4) {
      ctx.fillStyle = alpha(pal.text, 0.9)
      ctx.font = `${10 / k}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (const n of nds) {
        if (n.degree >= 8) ctx.fillText(`#${n.id}`, n.x, n.y - n.r - 5 / k)
      }
    }
    if (hv) {
      ctx.beginPath()
      ctx.arc(hv.x, hv.y, hv.r + 3 / k, 0, Math.PI * 2)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.5 / k
      ctx.stroke()
    }
    // 框选矩形
    if (brushStart) {
      ctx.fillStyle = 'rgba(34,211,238,0.12)'
      ctx.fillRect(brushRect.x, brushRect.y, brushRect.w, brushRect.h)
      ctx.strokeStyle = '#22d3ee'
      ctx.lineWidth = 1 / k
      ctx.strokeRect(brushRect.x, brushRect.y, brushRect.w, brushRect.h)
    }
    ctx.restore()
    renderMs.value = performance.now() - t0
  },
})

onMounted(() => {
  build(count.value)
  zoomBehavior = zoom()
    .scaleExtent([0.25, 10])
    .filter((e) => !brushMode.value && !e.button)
    .on('zoom', (e) => { Object.assign(transform, e.transform); requestDraw() })
  Object.assign(transform, centerTransform())
  select(canvas.value).call(zoomBehavior).on('mousedown.brush', onDown)
  canvas.value.addEventListener('click', onClick)
})
onBeforeUnmount(() => { sim && sim.stop() })
watch([count, brushMode, showLinks], () => { if (count.value !== nodes.value.length) build(count.value); requestDraw() })
watch(() => store.hoverCaseId, requestDraw)
watch(selected, requestDraw, { deep: true })
</script>

<style scoped lang="scss">
.rg { display: grid; grid-template-columns: 1fr 260px; height: 480px; }
.rg-canvas { position: relative; }
canvas { width: 100%; height: 100%; cursor: grab; }
.brushing canvas { cursor: crosshair; }
.rg-side { border-left: 1px solid var(--border-soft); padding: 12px 14px; display: flex; flex-direction: column; gap: 14px; overflow-y: auto; }
.block { display: flex; flex-direction: column; gap: 6px; }
.blk-h { font-size: 12px; font-weight: 700; color: var(--text-dim); display: flex; justify-content: space-between; }
.cluster-row { display: grid; grid-template-columns: 10px 1fr auto auto; gap: 8px; align-items: center; font-size: 12px; padding: 4px 6px; border-radius: 6px; border: 1px solid transparent; cursor: pointer; }
.cluster-row:hover { background: var(--card-hover); }
.sw { width: 10px; height: 10px; border-radius: 3px; }
.sel { color: var(--accent-3); }
.detail { font-size: 11px; color: var(--text-dim); display: flex; flex-direction: column; gap: 2px; }
.small { font-size: 11px; }
.sel-list { max-height: 140px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; font-size: 11px; }
.sel-row { display: flex; gap: 6px; align-items: center; color: var(--text-dim); }
.ctl { font-size: 11px; }
.metric { display: flex; gap: 6px; font-size: 12px; }
.metric .k { color: var(--text-faint); }
.metric .v { color: var(--text); }
@media (max-width: 900px) { .rg { grid-template-columns: 1fr; height: auto; } .rg-canvas { height: 320px; } }
</style>
