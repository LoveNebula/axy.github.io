<template>
  <section id="timeline" class="timeline">
    <div class="section-head">
      <div>
        <div class="eyebrow">Roadmap</div>
        <h2>框架升级时间轴</h2>
      </div>
      <p class="dim head-desc">三个阶段串行推进。点击阶段，案例列表与关系图只高亮与该阶段相关的案例。</p>
    </div>

    <div class="rail surf">
      <div class="track"><div class="progress" :style="{ width: progressPct + '%' }" /></div>
      <div class="phases">
        <div v-for="p in phases" :key="p.id" class="phase-card lk" :class="{ active: store.activePhaseId === p.id }"
          @mouseenter="store.hoverCase(null)" @click="store.setPhase(p.id)">
          <div class="idx mono" :class="p.status">{{ p.index }}</div>
          <div class="p-body">
            <div class="p-title">{{ p.title }} <q-badge outline :color="colorOf(p)" class="st phase-badge">{{ labelOf(p) }}</q-badge></div>
            <p class="dim">{{ p.desc }}</p>
            <div class="chips">
              <span v-for="cid in p.cases" :key="cid" class="chip" :class="{ 'is-dim': store.isCaseDim(cid) }"
                :style="{ '--c': caseColor(cid) }" @mouseenter="store.hoverCase(cid)" @mouseleave="store.hoverCase(null)" @click.stop="store.selectCase(cid)">
                {{ caseName(cid) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useLinkStore } from '@/stores/link'
import { phases } from '@/data/phases'
import { getCase } from '@/data/cases'

const store = useLinkStore()
const progressPct = computed(() => ((phases.findIndex((p) => p.status === 'active') + 1) / phases.length) * 100)
const colorOf = (p) => (p.status === 'done' ? 'positive' : p.status === 'active' ? 'accent' : 'grey-6')
const labelOf = (p) => ({ done: '已完成', active: '进行中', todo: '待启动' })[p.status]
const caseName = (id) => getCase(id)?.short || id
const caseColor = (id) => getCase(id)?.color || 'var(--accent)'
</script>

<style scoped lang="scss">
.timeline { padding: 48px 24px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-desc { font-size: 13px; max-width: 520px; }
.rail { padding: 28px 28px 22px; }
.track { height: 4px; background: var(--border); border-radius: 2px; margin: 0 0 24px; overflow: hidden; }
.progress { height: 100%; background: var(--grad); transition: width .6s ease; border-radius: 2px; box-shadow: 0 0 12px color-mix(in srgb, var(--accent) 70%, transparent); }
.phases { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
.phase-card { display: flex; gap: 14px; padding: 16px; border-radius: 14px; border: 1px solid var(--border-soft); cursor: pointer; transition: transform .22s ease, border-color .22s ease, background .22s ease, box-shadow .22s ease; }
.phase-card:hover { background: var(--card-hover); transform: translateY(-2px); box-shadow: var(--shadow); }
.phase-card.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--card-hover)); }
.idx { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; flex: none; border: 1px solid var(--border); color: var(--text-dim); }
.idx.done { background: var(--positive); color: #0b0d12; border-color: transparent; }
.idx.active { border-color: var(--accent); color: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 18%, transparent); }
.p-title { font-weight: 700; font-size: 15px; display: flex; gap: 8px; align-items: center; color: var(--text); }
.st { font-size: 10px; }
.p-body p { font-size: 13px; margin: 6px 0 10px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font-size: 12px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border); cursor: pointer; color: var(--text); }
.chip:hover { border-color: var(--c); background: color-mix(in srgb, var(--c) 15%, transparent); }
@media (max-width: 900px) { .phases { grid-template-columns: 1fr; } }
</style>
