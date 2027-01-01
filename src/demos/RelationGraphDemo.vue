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
        <canvas ref="canvas" @mousemove="onHover" @mouseleave="hovered = null; requestDraw()" />
      </div>
      <aside class="rg-side thin-scroll">
        <form class="locate" @submit.prevent="inspect(nodeId)">
          <input v-model.number="nodeId" aria-label="节点编号" type="number" min="1" :max="count" placeholder="节点编号" required />
          <button type="submit">定位</button>
          <button type="button" @click="inspect(hub)">最大枢纽</button>
        </form>
        <div v-if="focusNode" class="neighborhood">
          <div class="blk-h">#{{ focusNode.id }} · {{ adjacent.length }} 个邻居
            <button @click="resetZoom">退出聚焦</button>
          </div>
          <button v-for="n in adjacent.slice(0,8)" :key="n.id" @click="inspect(n.id)">#{{n.id}}</button>
        </div>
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
            <div>度 {{ hovered.degree }} · 半径 {{ Math.round(hovered.r * 10) / 10 }}</div>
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
      <div class="metric"><span class="k">布局</span><span class="v mono">{{ !running ? '已暂停' : simActive ? '运行中' : '已收敛' }}</span></div>
      <div class="metric"><span class="k">缩放</span><span class="v mono">×{{ transform.k.toFixed(2) }}</span></div>
      <div class="metric"><span class="k">选中</span><span class="v mono">{{ selected.size }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup lang="ts">
import { param } from '@/lib/lab'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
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
const running = param('running', true)
const charge = param('charge', 18)
const gap = param('gap', 1)
const distance = param('distance', 16)
const count = param('count', 5000)
const brushMode = param('brushMode', false)
const showLinks = param('showLinks', true)
const transform = reactive({ k: 1, x: 0, y: 0 })
const hovered = shallowRef(null)
type GraphNode = {id:number; cluster:string; degree:number; r:number; x?:number; y?:number}
const selected = reactive(new Set<GraphNode>())
const renderMs = ref(0)
const simActive = ref(false)
const nodes = shallowRef([])
const links = shallowRef([])
const counts = ref({})
let worker, resizeObserver, rebuildTimer
const groups = new Map()
let tree = null

const caseName = (id) => cases.find((c) => c.id === id)?.name || id
const caseColor = (id) => cases.find((c) => c.id === id)?.color || '#888'
const clusterCount = (id) => counts.value[id] || 0
const selectionCounts = computed(() => {
  const totals = {}
  for (const n of selected) totals[n.cluster] = (totals[n.cluster] || 0) + 1
  return totals
})
const selByCluster = id => selectionCounts.value[id]
const topSelected = computed(() => [...selected].sort((a, b) => b.degree - a.degree).slice(0, 12))

let resumeLayout = false
const focusNode = shallowRef<GraphNode>(null)
const nodeId = ref<number>()
const hub = computed(()=>nodes.value.reduce((best,n)=>n.degree>best.degree?n:best, {id:0,degree:-1}).id)
const adjacent = computed<GraphNode[]>(()=>{
  const node = focusNode.value
  if (!node) return []
  const unique = new Set<GraphNode>()
  for(const {source,target} of links.value) {
    if(source===node) unique.add(target)
    if(target===node) unique.add(source)
  }
  return [...unique].sort((a,b)=>b.degree-a.degree)
})
function inspect(id:number) {
  const node = nodes.value[id-1]
  if (!node) return
  if(!focusNode.value) resumeLayout=running.value
  nodeId.value = id
  focusNode.value = node
  running.value = false
  const next = centerTransform().scale(2.1).translate(-node.x,-node.y)
  select(canvas.value).interrupt().call(zoomBehavior.transform,next)
  requestDraw()
}
function build(n) {
  focusNode.value = null
  nodeId.value = undefined
  worker?.terminate()
  groups.clear()
  tree = null
  hovered.value = null
  selected.clear()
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
    const share = Math.floor(n / clusters.length) + Number(ci < n % clusters.length)
    const previousCount = list.length
    cnt[cid] = share
    const local = []
    groups.set(cid, local)
    for (let i = 0; i < share; i++) {
      const node:GraphNode = { id: ++id, cluster: cid, degree: 0, r: 1 }
      const angle = i * 2.39996
      const radius = Math.sqrt(i) * 5
      node.x = centers[cid].x + Math.cos(angle) * radius
      node.y = centers[cid].y + Math.sin(angle) * radius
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
        const t = list[Math.floor(Math.random() * previousCount)]
        if (t && t !== node) { edges.push({ source: node, target: t }); node.degree++; t.degree++ }
      }
    }
  })
  for (const nd of list) nd.r = 1.5 + Math.sqrt(nd.degree) * 0.8
  nodes.value = list
  links.value = edges
  counts.value = cnt

  worker = new Worker(new URL('../lib/graph.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data: { positions, done } }) => {
    for (let i = 0; i < list.length; i++) {
      list[i].x = positions[2 * i]
      list[i].y = positions[2 * i + 1]
    }
    tree = null
    simActive.value = !done
    requestDraw()
  }
  worker.postMessage({
    nodes: list, centers, running: running.value, charge: charge.value, gap: gap.value, distance: distance.value,
    links: edges.map(e => ({ source: e.source.id - 1, target: e.target.id - 1 })),
  })
  simActive.value = true
  requestDraw()
}

function ensureTree() {
  if (!tree) tree = quadtree(nodes.value, (d) => d.x, (d) => d.y)
  return tree
}
function reheat() {
  simActive.value = true
  worker.postMessage({})
}
function centerTransform() {
  const c = canvas.value
  return zoomIdentity.translate((c?.clientWidth || 600) / 2, (c?.clientHeight || 420) / 2)
}
function resetZoom() {
  if(focusNode.value && resumeLayout) running.value=true
  focusNode.value = null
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
  if (brushMode.value || e.buttons) return
  const n = nodeAt(e)
  if (hovered.value === (n || null)) return
  hovered.value = n || null
  canvas.value.style.cursor = n ? 'pointer' : 'grab'
  requestDraw()
}
function onClick(e) {
  if (brushMode.value || e.defaultPrevented) return
  const n = nodeAt(e)
  if (!n) return
  if (n.fx !== undefined && n.fx !== null) { n.fx = null; n.fy = null }
  else { n.fx = n.x; n.fy = n.y }
  simActive.value = true
  worker.postMessage({ pin: { id: n.id, fx: n.fx, fy: n.fy } })
}
let brushStart = null
let brushRect = reactive({ x: 0, y: 0, w: 0, h: 0 })
function toWorld(e) {
  const rect = canvas.value.getBoundingClientRect()
  return { x: (e.clientX - rect.left - transform.x) / transform.k, y: (e.clientY - rect.top - transform.y) / transform.k }
}
function onDown(e) {
  if (!brushMode.value || e.button !== 0) return
  e.currentTarget.setPointerCapture(e.pointerId)
  brushStart = toWorld(e)
  window.addEventListener('pointercancel',onBrushUp,{once:true})
  brushRect = { x: brushStart.x, y: brushStart.y, w: 0, h: 0 }
  window.addEventListener('pointermove', onBrushMove)
  window.addEventListener('pointerup', onBrushUp, { once: true })
}
function onBrushMove(e) {
  if (!brushStart) return
  const p = toWorld(e)
  brushRect = { x: Math.min(brushStart.x, p.x), y: Math.min(brushStart.y, p.y), w: Math.abs(p.x - brushStart.x), h: Math.abs(p.y - brushStart.y) }
  requestDraw()
}
function onBrushUp() {
  window.removeEventListener('pointercancel',onBrushUp)
  window.removeEventListener('pointerup',onBrushUp)
  window.removeEventListener('pointermove', onBrushMove)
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
    const left = -transform.x / k - 12, right = left + w / k + 24
    const top = -transform.y / k - 12, bottom = top + h / k + 24
    const nds = nodes.value
    const sel = selected
    const hv = hovered.value
    // 连线：按缩放级别 LOD
    if (showLinks.value && k > 0.5) {
      ctx.lineWidth = 0.6 / k
      ctx.strokeStyle = alpha(pal.dim, 0.18)
      ctx.beginPath()
      for (const { source: a, target: b } of links.value) {
        if ((a.x < left && b.x < left) || (a.x > right && b.x > right) ||
            (a.y < top && b.y < top) || (a.y > bottom && b.y > bottom)) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
      }
      ctx.stroke()
    }
    // 节点：按集群分批绘制，减少切换样式的次数
    for (const c of cases) {
      const col = c.color
      const focus = store.hoverCaseId
      ctx.fillStyle = focus && focus !== c.id ? alpha(col, 0.15) : alpha(col, 0.85)
      ctx.beginPath()
      for (const n of groups.get(c.id) || []) {
        if (n.x < left || n.x > right || n.y < top || n.y > bottom) continue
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
        if (n.degree >= 8 && n.x >= left && n.x <= right && n.y >= top && n.y <= bottom) ctx.fillText(`#${n.id}`, n.x, n.y - n.r - 5 / k)
      }
    }
    if(focusNode.value){
      const root=focusNode.value
      ctx.strokeStyle=pal.accent
      ctx.lineWidth=1.5/k
      ctx.beginPath()
      for(const n of adjacent.value){ctx.moveTo(root.x,root.y);ctx.lineTo(n.x,n.y)}
      ctx.stroke()
      ctx.strokeStyle='#ffcf68'
      ctx.beginPath()
      ctx.arc(root.x,root.y,root.r+5/k,0,Math.PI*2)
      ctx.stroke()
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
  resizeObserver = new ResizeObserver(() => select(canvas.value).call(zoomBehavior.transform, centerTransform()))
  resizeObserver.observe(canvas.value)
  select(canvas.value).call(zoomBehavior).on('pointerdown.brush', onDown)
  canvas.value.addEventListener('click', onClick)
})
onBeforeUnmount(() => {
  clearTimeout(rebuildTimer)
  worker?.terminate()
  resizeObserver?.disconnect()
  window.removeEventListener('pointercancel',onBrushUp)
  window.removeEventListener('pointermove', onBrushMove)
  window.removeEventListener('pointerup', onBrushUp)
})
watch(running, value => {
  if(value) focusNode.value=null
  worker?.postMessage({running:value && !document.hidden})
})
const syncVisibility=()=>worker?.postMessage({running:running.value && !document.hidden})
onMounted(()=>document.addEventListener('visibilitychange',syncVisibility))
onBeforeUnmount(()=>document.removeEventListener('visibilitychange',syncVisibility))
watch([count, charge, gap, distance], () => {
  clearTimeout(rebuildTimer)
  rebuildTimer = setTimeout(() => build(count.value), 180)
})
watch([brushMode, showLinks, () => store.hoverCaseId, () => selected.size], requestDraw)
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
.locate{display:flex;gap:4px;flex:none}
.locate input,.locate button,.neighborhood button{min-width:0;padding:7px;color:var(--text);background:var(--bg-soft);border:1px solid var(--border);border-radius:7px;font-size:12px}
.locate input{width:0;flex:1}
.locate button,.neighborhood button{cursor:pointer;color:var(--accent-3)}
.neighborhood button{margin:2px}
.brushing canvas{touch-action:none}
@container(max-width:780px){.rg{grid-template-columns:minmax(0,1fr);height:auto}.rg-canvas{height:320px}.rg-side{max-height:360px}}
</style>
