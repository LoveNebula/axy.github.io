<template>
  <div class="tree surf">
    <div class="tree-h">
      <span>技术树 <span class="faint">d3-hierarchy 布局</span></span>
      <span class="faint">悬停 / 点击技术 → 联动矩阵与案例</span>
    </div>
    <svg :viewBox="`0 0 ${W} ${H}`" class="svg">
      <path v-for="(l, i) in links" :key="'l' + i" :d="l.d" fill="none" :stroke="l.stroke" :stroke-width="1.2" opacity="0.5" />
      <g v-for="n in nodes" :key="n.key" class="node lk" :tabindex="n.tech ? 0 : undefined" :role="n.tech?'button':undefined" @keydown.enter="click(n)" :class="{ dim: n.dim, hot: n.hot }" @mouseenter="enter(n)" @mouseleave="leave()" @click="click(n)">
        <circle :cx="n.x" :cy="n.y" :r="n.r" :fill="n.fill" :stroke="n.stroke" :stroke-width="n.hot ? 2.5 : 1" />
        <text :x="n.root ? n.x : n.x + 14" :y="n.root ? n.y - 14 : n.y + 4" :text-anchor="n.root ? 'middle' : 'start'" :fill="n.hot || !n.dim ? 'var(--text)' : 'var(--text-faint)'" font-size="12" :font-weight="n.hot ? 700 : 500">{{ n.label }}</text>
        <text v-if="n.count !== undefined" :x="n.x - 8" :y="n.y + 4" text-anchor="end" fill="var(--text-faint)" font-size="11" class="mono">{{ n.count }}</text>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { hierarchy, tree } from 'd3-hierarchy'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { techs, techCategories } from '@/data/techs'

const store = useLinkStore()
const W = 560, H = (Object.keys(techs).length + techCategories.length + 2) * 22

const root = computed(() => {
  const data = {
    name: '技术栈',
    children: techCategories.map((cat) => ({
      name: cat.name,
      color: cat.color,
      children: Object.entries(techs).filter(([, t]) => t.cat === cat.id).map(([id, t]) => ({ id, name: t.name, note: t.note, cat: cat.id })),
    })),
  }
  const rootH = hierarchy(data)
  const layout = tree().size([H - 40,280])(rootH)
  layout.each(d=>{d.y+=40;d.x+=20-H/2})
  return layout
})

const nodes = computed(() => {
  const list = []
  root.value.each((d) => {
    const isTech = d.depth === 2
    const cat = d.data.color || techCategories.find((c) => c.id === d.data.cat)?.color
    const used = isTech ? cases.filter((c) => c.techs.includes(d.data.id)) : []
    list.push({
      key: d.data.id || d.data.name,
      x: d.y + 40, y: d.x + H / 2,
      r: d.depth === 0 ? 7 : d.depth === 1 ? 6 : 5,
      label: d.data.name + (d.depth === 1 ? ` · ${d.children.length}` : ''),
      fill: d.depth === 2 ? 'var(--card)' : d.depth === 0 ? 'var(--text)' : cat,
      stroke: cat || 'var(--text-faint)',
      root: d.depth === 0,
      count: used.length || undefined,
      tech: d.depth === 2 ? d.data.id : null,
      dim: isTech && store.hoverTechId && store.hoverTechId !== d.data.id && !used.some((c) => c.techs.includes(store.hoverTechId)),
      hot: isTech && store.filterTechId === d.data.id,
    })
  })
  return list
})
const links = computed(() => {
  const out = []
  root.value.links().forEach((l) => {
    const cat = l.target.data.color || techCategories.find((c) => c.id === l.target.data.cat)?.color
    const sx = l.source.y + 40, sy = l.source.x + H / 2, tx = l.target.y + 40, ty = l.target.x + H / 2
    const mx = (sx + tx) / 2
    out.push({ d: `M${sx},${sy} C${mx},${sy} ${mx},${ty} ${tx},${ty}`, stroke: cat })
  })
  return out
})

function enter(n) { if (n.tech) store.hoverTech(n.tech) }
function leave() { store.hoverTech(null) }
function click(n) { if (n.tech) store.toggleFilterTech(n.tech) }
</script>

<style scoped lang="scss">
.tree-h { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--text-dim); padding: 12px 14px; border-bottom: 1px solid var(--border-soft); }
.tree-h .faint { font-weight: 400; font-size: 11px; }
.svg { width: 100%; height: auto; display: block; }
.node { cursor: pointer; }
.node.dim { opacity: .3; }
</style>
