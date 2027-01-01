<template>
  <section id="timeline" class="timeline">
    <div class="section-head">
      <div>
        <div class="eyebrow">Roadmap</div>
        <h2>框架升级路线</h2>
      </div>
      <p class="dim head-desc">三个阶段串行推进、环环相扣。点击任意阶段，案例列表与关系图只高亮该阶段涉及的案例。</p>
    </div>

    <div class="rail surf">
      <!-- 总进度 -->
      <div class="progress-head row items-center justify-between q-mb-md">
        <div class="row items-center gap">
          <q-icon name="flag" color="accent" size="18px" />
          <span class="prog-label">整体进度</span>
        </div>
        <q-badge outline color="accent" class="mono">{{ currentLabel }} · {{ progressPct }}%</q-badge>
      </div>
      <q-linear-progress rounded size="8px" :value="progressPct / 100" color="accent" track-color="border" class="q-mb-lg" />

      <!-- 三阶段时间轴 -->
      <q-timeline color="accent" layout="dense" class="tl">
        <q-timeline-entry
          v-for="p in phases"
          :key="p.id"
          :icon="iconOf(p)"
          :color="timelineColor(p)"
          :title="p.title"
          :subtitle="statusMeta(p).subtitle"
        >
          <!-- 状态徽章 + 序号 -->
          <template #title>
            <div class="tl-title row items-center gap">
              <span class="tl-name">{{ p.title }}</span>
              <q-badge :color="statusMeta(p).color" :text-color="statusMeta(p).textColor" class="mono tl-badge">
                {{ statusMeta(p).label }}
              </q-badge>
            </div>
          </template>

          <template #subtitle>
            <span class="faint mono">阶段 {{ p.index }} / {{ phases.length }}</span>
          </template>

          <q-card flat bordered class="tl-card lk" :data-phase="p.id" :class="{ active: store.activePhaseId === p.id }"
            @click="store.setPhase(p.id)">
            <q-card-section class="q-pa-md">
              <p class="tl-desc">{{ p.desc }}</p>

              <div class="sub-h">关联案例 <span class="faint">点击切换案例</span></div>
              <div class="chips">
                <q-chip
                  v-for="cid in p.cases"
                  :key="cid"
                  clickable
                  dense
                  outline
                  class="tl-chip lk"
                  :class="{ 'is-dim': store.isCaseDim(cid) }"
                  :style="{ color: caseColor(cid), borderColor: caseColor(cid) }"
                  @click.stop="store.selectCase(cid)"
                >
                  <q-avatar size="16px" :icon="caseIcon(cid)" color="transparent" :text-color="caseColor(cid)" />
                  {{ caseName(cid) }}
                </q-chip>
                <q-chip v-if="!p.cases.length" dense outline color="grey-6">独立项目</q-chip>
              </div>
            </q-card-section>
          </q-card>
        </q-timeline-entry>
      </q-timeline>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLinkStore } from '@/stores/link'
import { phases } from '@/data/phases'
import { getCase } from '@/data/cases'

const store = useLinkStore()

const progressPct = computed(() => {
  const activeIdx = phases.findIndex((p) => p.status === 'active')
  // 已完成阶段 + 进行中阶段（按半段计）
  const done = phases.filter((p) => p.status === 'done').length
  if (activeIdx === -1) return 100
  return Math.round(((done + 0.5) / phases.length) * 100)
})
const currentLabel = computed(() => {
  const active = phases.find((p) => p.status === 'active')
  return active ? `进行到「${active.title}」` : '全部完成'
})

const statusMeta = (p) => ({
  done: { label: '已完成', color: 'positive', textColor: 'dark', subtitle: '已交付' },
  active: { label: '进行中', color: 'accent', textColor: 'white', subtitle: '正在推进' },
  todo: { label: '待启动', color: 'grey-7', textColor: 'white', subtitle: '规划中' },
}[p.status])

const timelineColor = (p) => (p.status === 'done' ? 'positive' : p.status === 'active' ? 'accent' : 'grey-7')
const iconOf = (p) => (p.status === 'done' ? 'check' : p.status === 'active' ? 'sync' : 'schedule')

const caseName = (id) => getCase(id)?.short || id
const caseColor = (id) => getCase(id)?.color || 'var(--accent)'
const caseIcon = (id) => {
  const m = { field: 'terrain', wargame: 'flag', hexgrid: 'hexagon', 'relation-graph': 'hub', 'sse-replay': 'replay', 'remote-sensing': 'satellite_alt', showcase: 'web' }
  return m[id] || 'label'
}
</script>

<style scoped lang="scss">
.timeline { padding: 48px 24px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-desc { font-size: 13px; max-width: 520px; }
.rail { padding: 24px 28px 18px; }
.gap { gap: 8px; }
.prog-label { font-size: 13px; font-weight: 600; color: var(--text-dim); }
.tl { padding-top: 4px; }
.tl-title { flex-wrap: wrap; }
.tl-name { font-weight: 700; font-size: 16px; color: var(--text); }
.tl-badge { font-size: 10px; padding: 2px 8px; }
.tl-card { border-radius: 14px; cursor: pointer; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.tl-card:hover { transform: translateY(-2px); box-shadow: var(--shadow); border-color: color-mix(in srgb, var(--accent) 32%, var(--border)); }
.tl-card.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--card)); }
.tl-desc { font-size: 13px; line-height: 1.7; color: var(--text-dim); margin: 0 0 6px; }
.sub-h { font-size: 12px; font-weight: 700; color: var(--text-dim); margin: 10px 0 8px; display: flex; gap: 8px; align-items: baseline; }
.sub-h .faint { font-weight: 400; font-size: 11px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.tl-chip { margin: 0; padding: 4px 4px; min-height: 28px; cursor: pointer; transition: transform .15s ease, opacity .25s ease; }
.tl-chip:hover { transform: translateY(-1px); }
@media (max-width: 700px) {
  .rail { padding: 18px 14px 12px; }
  .timeline { padding-inline: 14px; }
}
</style>
