<template>
  <canvas ref="canvas" class="case-graph" :style="{ height }" @mousemove="onMove" @mouseleave="onLeave" @click="onClick" />
</template>

<script setup lang="ts">
// 案例关系图：节点 = 案例，边 = 共享技术数量（d3-force 布局 + Canvas 渲染）
// 与全局 store 双向联动：悬停 / 点击节点会改变全局焦点，而全局焦点又会反过来影响节点高亮。
import { onUnmounted, onMounted, shallowRef, watch } from 'vue'
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import { useCanvas } from '@/lib/useCanvas'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { palette, alpha } from '@/lib/theme'

const props = defineProps({
  height: { type: String, default: '420px' },
  // 点击节点时的行为：'select' 仅改变全局焦点；'navigate' 跳转案例页
  onPick: { type: Function, default: null },
})

const store = useLinkStore()
const canvas = shallowRef(null)
const nodes = cases.map((c) => ({ ...c, x: 0, y: 0, r: 14 + c.techs.length * 1.6 }))
const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
const links = store.caseEdges.map((e) => ({ ...e, source: byId[e.source], target: byId[e.target] }))
const hoverId = shallowRef(null)
const size = { w: 800, h: 400 }

const sim = forceSimulation(nodes)
  .force('charge', forceManyBody().strength(-420))
  .force('link', forceLink(links).distance(150).strength(0.5))
  .force('collide', forceCollide().radius((d) => d.r + 34))
  .force('x', forceX().strength(0.08))
  .force('y', forceY().strength(0.12))
  .alphaDecay(0.035)
  .on('tick', () => api && api.requestDraw())
  .on('end', () => api && api.requestDraw())

let api = null
api = useCanvas(canvas, {
  continuous: false,
  onFrame(ctx, w, h) {
    const resized = w !== size.w || h !== size.h
    size.w = w; size.h = h
    if (w < 10) return
    sim.force('x').x(w / 2); sim.force('y').y(h / 2)
    if (resized) {
      sim.force('link').distance(Math.min(150, w * .36))
      sim.force('collide').radius(d => d.r + (w < 390 ? 20 : 34))
      sim.alpha(.7).restart()
    }
    for (const n of nodes) {
      n.x = Math.max(42, Math.min(w - 42, n.x))
      n.y = Math.max(38, Math.min(h - 58, n.y))
    }
    const pal = palette()
    ctx.clearRect(0, 0, w, h)
    const focus = store.hoverCaseId || store.selectedCaseId
    const hoverTech = store.hoverTechId
    // 边
    for (const l of links) {
      const active = !focus || l.source.id === focus || l.target.id === focus
      const shared = hoverTech && l.shared.includes(hoverTech)
      ctx.beginPath()
      ctx.moveTo(l.source.x, l.source.y)
      const dx = l.target.x - l.source.x, dy = l.target.y - l.source.y
      ctx.quadraticCurveTo(l.source.x + dx / 2 - dy * .12, l.source.y + dy / 2 + dx * .12, l.target.x, l.target.y)
      ctx.strokeStyle = shared ? pal.accent : alpha(pal.dim, active ? 0.35 : 0.08)
      ctx.lineWidth = shared ? 3 : 1 + l.weight * 0.3
      ctx.stroke()
    }
    // 节点
    for (const n of nodes) {
      const active = !focus || n.id === focus
      const dimByTech = store.isCaseDim(n.id)
      const isSel = store.selectedCaseId === n.id
      const isHover = hoverId.value === n.id
      if (active) {
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r + 6, 0, Math.PI * 2)
        ctx.fillStyle = alpha(n.color, .18)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
      ctx.fillStyle = alpha(n.color, dimByTech ? 0.15 : active ? 0.9 : 0.35)
      ctx.fill()
      ctx.lineWidth = isSel ? 3 : isHover ? 2 : 1
      ctx.strokeStyle = isSel ? pal.text : alpha(pal.text, 0.25)
      ctx.stroke()
      // 标签
      ctx.fillStyle = alpha(pal.text, dimByTech ? 0.35 : active ? 1 : 0.78)
      ctx.font = `${isHover || isSel ? '700 13px' : '500 12px'} sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(n.short, n.x, n.y + n.r + 14)
      // 数值：技术数量
      ctx.fillStyle = alpha(pal.text, 0.75)
      ctx.font = '700 11px monospace'
      ctx.fillText(String(n.techs.length), n.x, n.y + 1)
    }
    // 悬停边标签
    if (hoverId.value) {
      for (const e of links) {
        if (e.source.id !== hoverId.value && e.target.id !== hoverId.value) continue
        const mx = (e.source.x + e.target.x) / 2, my = (e.source.y + e.target.y) / 2
        const label = `${e.shared.length} 项共享技术`
        ctx.font = '600 11px sans-serif'
        const tw = ctx.measureText(label).width + 12
        ctx.fillStyle = alpha(pal.card, 0.95)
        ctx.strokeStyle = alpha(pal.border, 1)
        ctx.beginPath()
        ctx.roundRect(mx - tw / 2, my - 19, tw, 18, 9)
        ctx.fill(); ctx.stroke()
        ctx.fillStyle = pal.text
        ctx.fillText(label, mx, my - 10)
      }
    }
  },
})

function nodeAt(e) {
  const rect = canvas.value.getBoundingClientRect()
  const x = e.clientX - rect.left, y = e.clientY - rect.top
  return nodes.find((n) => Math.hypot(n.x - x, n.y - y) < n.r + 6) || null
}
function onMove(e) {
  const n = nodeAt(e)
  if (hoverId.value === (n?.id || null)) return
  hoverId.value = n?.id || null
  store.hoverCase(n?.id || null)
  canvas.value.style.cursor = n ? 'pointer' : 'default'
  api.requestDraw()
}
function onLeave() { hoverId.value = null; store.hoverCase(null); api.requestDraw() }
function onClick(e) {
  const n = nodeAt(e)
  if (!n) return
  store.selectCase(n.id)
  props.onPick && props.onPick(n)
  api.requestDraw()
}

watch(() => [store.hoverTechId, store.selectedCaseId, store.hoverCaseId, store.filterTechId, store.activePhaseId], () => api && api.requestDraw())
onMounted(() => sim.alpha(1).restart())
onUnmounted(() => { sim.stop(); if (hoverId.value) store.hoverCase(null) })
</script>

<style scoped>
.case-graph { width: 100%; }
</style>
