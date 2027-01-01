<template>
  <div class="kpi">
    <div class="surf kpi-live">
      <q-icon name="speed" color="accent" size="20px" />
      <div>
        <div class="mono big">{{ store.live.fps || '—' }}</div>
        <div class="faint label">{{ store.live.label || '演示帧率' }}</div>
      </div>
    </div>
    <div v-for="m in caseMetrics" :key="m.label" class="surf">
      <div class="mono big">{{ m.value }}</div>
      <div class="faint label">{{ m.label }} · {{ cur?.short }}</div>
    </div>
    <div class="surf">
      <div class="mono big">{{ cases.length }}</div>
      <div class="faint label">案例总数</div>
    </div>
    <div class="surf">
      <div class="mono big">{{ techCount }}</div>
      <div class="faint label">技术项</div>
    </div>
    <div class="surf">
      <div class="mono big">{{ store.caseEdges.length }}</div>
      <div class="faint label">案例关联边</div>
    </div>
    <div class="surf" :class="{ hot: store.filterTechId }">
      <div class="mono big">{{ store.filteredCases.length }}</div>
      <div class="faint label">{{ store.filterTechId ? '筛选结果' : '可见案例' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { techs } from '@/data/techs'

const store = useLinkStore()
const cur = computed(() => store.selectedCase)
const caseMetrics = computed(() => cur.value?.metrics || [])
const techCount = Object.keys(techs).length
</script>

<style scoped lang="scss">
.kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; max-width: 1400px; margin: 0 auto; padding: 0 24px; }
.surf { padding: 14px 16px; display: flex; flex-direction: column; gap: 3px; position: relative; overflow: hidden; transition: transform .22s ease, border-color .22s ease, box-shadow .22s ease; }
.surf::after { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px; background: var(--grad); opacity: 0; transition: opacity .22s ease; }
.surf:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--accent) 32%, var(--border)); box-shadow: var(--shadow); }
.surf:hover::after { opacity: 1; }
.surf.hot { border-color: var(--accent); }
.surf.hot::after { opacity: 1; }
.kpi-live { flex-direction: row; align-items: center; gap: 12px; }
.big { font-size: 21px; font-weight: 700; color: var(--accent); line-height: 1.15; letter-spacing: -0.5px; font-family: 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.label { font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-faint); }
.kpi-live .big { background: var(--grad); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
</style>
