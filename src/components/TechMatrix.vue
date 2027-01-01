<template>
  <div class="matrix surf thin-scroll">
    <div class="mx-h">
      <span>技术 × 案例 矩阵</span>
      <span class="faint">行悬停联动案例 · 点击行筛选 · 点击列切换案例</span>
    </div>
    <table>
      <thead>
        <tr>
          <th class="corner">技术</th>
          <th v-for="c in cases" :key="c.id" class="case-col lk" :class="{ 'is-hot': store.selectedCaseId === c.id, 'is-dim': store.isCaseDim(c.id) }"
            @mouseenter="store.hoverCase(c.id)" @mouseleave="store.hoverCase(null)" @click="store.selectCase(c.id)">
            <span class="dot" :style="{ background: c.color }" />{{ c.short }}
          </th>
        </tr>
      </thead>
      <tbody>
        <template v-for="cat in techCategories" :key="cat.id">
          <tr class="cat"><td :colspan="cases.length + 1" :style="{ color: cat.color }">{{ cat.name }}</td></tr>
          <tr v-for="t in techsOf(cat.id)" :key="t.id" class="trow lk" :class="{ hot: store.isTechHot(t.id), 'is-dim': store.isTechDim(t.id) }"
            @mouseenter="store.hoverTech(t.id)" @mouseleave="store.hoverTech(null)" @click="store.toggleFilterTech(t.id)">
            <td class="tech">
              <span class="t-name">{{ t.name }}</span>
              <span class="mono faint">{{ usedBy(t.id).length }}</span>
            </td>
            <td v-for="c in cases" :key="c.id" class="cell" :class="{ on: uses(c, t.id), 'is-dim': store.isCaseDim(c.id) }">
              <span v-if="uses(c, t.id)" class="pip" :style="{ background: c.color }" />
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { techs, techCategories } from '@/data/techs'

const store = useLinkStore()
const techsOf = (cat) => Object.entries(techs).filter(([, t]) => t.cat === cat).map(([id, t]) => ({ id, ...t }))
const uses = (c, t) => c.techs.includes(t)
const usedBy = (t) => cases.filter((c) => c.techs.includes(t))
</script>

<style scoped lang="scss">
.matrix { overflow-x: auto; }
.mx-h { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--text-dim); padding: 12px 14px; border-bottom: 1px solid var(--border-soft); }
.mx-h .faint { font-weight: 400; font-size: 11px; }
table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 12px; }
th, td { padding: 7px 10px; text-align: center; border-bottom: 1px solid var(--border-soft); }
th.case-col { cursor: pointer; font-weight: 600; color: var(--text-dim); white-space: nowrap; border-radius: 6px; }
th.case-col:hover { color: var(--text); background: var(--card-hover); }
th.corner { text-align: left; color: var(--text-faint); font-weight: 500; font-size: 11px; }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 6px; }
tr.cat td { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: 1px; padding-top: 10px; border-bottom: none; background: transparent; }
tr.trow { cursor: pointer; }
tr.trow:hover td { background: var(--card-hover); }
tr.trow.hot td { background: color-mix(in srgb, var(--accent) 10%, var(--card)); }
td.tech { text-align: left; white-space: nowrap; }
.t-name { color: var(--text); font-weight: 500; margin-right: 6px; }
td.cell { width: 52px; }
.pip { display: inline-block; width: 12px; height: 12px; border-radius: 50%; box-shadow: 0 0 8px currentColor; }
</style>
