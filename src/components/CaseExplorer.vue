<template>
  <section id="explorer" class="explorer">
    <div class="section-head">
      <div>
        <div class="eyebrow">Cases</div>
        <h2>案例探索器</h2>
      </div>
      <p class="dim head-desc">
        选择案例查看架构与演示。点击技术标签筛选项目，打开完整案例了解实现方案与设计取舍。
      </p>
    </div>

    <div class="grid">
      <!-- 左：案例列表 -->
      <q-list bordered class="list surf thin-scroll">
        <div class="list-h">
          <span>案例</span>
          <span class="mono faint">{{ store.filteredCases.length }} / {{ cases.length }}</span>
        </div>
        <div v-if="store.filterTechId" class="filter-chip">
          <q-chip dense color="accent" text-color="white" removable @remove="store.toggleFilterTech(store.filterTechId)">
            {{ techName(store.filterTechId) }}
          </q-chip>
        </div>
        <q-item clickable v-ripple tag="button" :aria-pressed="store.selectedCaseId === c.id" :style="{ '--case-color': c.color }" v-for="c in cases" :key="c.id" class="case-row lk" :class="{ sel: store.selectedCaseId === c.id, hidden: isHidden(c), 'is-hot': store.hoverTechId && c.techs.includes(store.hoverTechId), 'is-dim': store.isCaseDim(c.id) }"
          @click="store.selectCase(c.id)" @pointerenter="$event.pointerType === 'mouse' && store.hoverCase(c.id)" @pointerleave="store.hoverCase(null)">
          <q-item-section avatar>
            <q-avatar size="38px" :icon="icons[c.id]" class="case-icon" />
          </q-item-section>
          <q-item-section>
            <q-item-label class="row-name">{{ c.name }}</q-item-label>
            <q-item-label caption class="row-sub">{{ c.tag }} · {{ c.techs.length }} 项技术</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-icon :name="store.selectedCaseId === c.id ? 'check_circle' : 'chevron_right'" size="19px" />
          </q-item-section>
        </q-item>
        <div v-if="!store.filteredCases.length" class="faint empty">没有匹配的案例
          <q-btn dense flat color="primary" label="清空筛选" @click="store.query=''; store.filterTechId=null" />
        </div>
      </q-list>

      <!-- 中：案例详情 -->
      <q-card flat bordered class="detail surf thin-scroll">
        <template v-if="cur">
          <div class="detail-h">
            <div>
              <q-chip dense :style="{ color: cur.color, border: '1px solid ' + cur.color }" class="tag">{{ cur.tag }}</q-chip>
              <h3>{{ cur.name }}</h3>
            </div>
            <q-btn flat dense no-caps :to="'/case/' + cur.id" icon-right="arrow_forward" label="查看完整案例" />
          </div>
          <div class="detail-main">
            <p class="summary">{{ cur.summary }}</p>
            <q-btn no-caps unelevated color="primary" class="q-mr-sm q-my-xs" icon="science" label="进入实验室" :to="labPath(cur.id)" />
            <q-btn v-if="cur.demo" outline no-caps color="primary" icon="play_circle" label="直接体验演示" @click="demoArea.scrollIntoView({ block: 'start' })" />
            <q-expansion-item v-if="cur.workflow" icon="fact_check" label="关于遥感智监 · 预警复核流程" class="q-mt-sm surf">
              <q-list>
                <q-item v-for="step in cur.workflow" :key="step.name">
                  <q-item-section><strong>{{ step.name }}</strong><p class="dim">{{ step.desc }}</p></q-item-section>
                </q-item>
              </q-list>
            </q-expansion-item>

            <div class="sub-h">技术栈 <span class="faint">点击筛选 · 悬停联动</span></div>
            <div class="chips">
              <q-chip clickable v-for="t in cur.techs" :key="t" class="chip lk" :class="{ 'is-hot': store.isTechHot(t), 'is-dim': store.isTechDim(t) }"
                :style="{ '--c': catColor(t) }" @mouseenter="store.hoverTech(t)" @mouseleave="store.hoverTech(null)" @click="store.toggleFilterTech(t)">
                {{ techName(t) }}
              </q-chip>
            </div>

            <div class="sub-h">架构分层</div>
            <div class="layers">
              <div v-for="(l, i) in cur.layers" :key="l.name" class="layer">
                <span class="idx mono">{{ i + 1 }}</span>
                <div><div class="l-name">{{ l.name }}</div><div class="faint l-desc">{{ l.desc }}</div></div>
              </div>
            </div>
          </div>

          <aside class="detail-side">
            <div class="kv"><span class="faint">状态</span><span>{{ cur.status }}</span></div>
            <div class="kv"><span class="faint">项目来源</span><strong>CoderFly</strong></div>
            <div class="kv"><span class="faint">角色</span><span>{{ cur.role }}</span></div>
            <div class="kv"><span class="faint">阶段</span>
              <span class="phases">
                <q-badge v-for="p in store.phaseOfCase(cur.id)" :key="p.id" outline :color="p.status === 'done' ? 'positive' : p.status === 'active' ? 'accent' : 'grey-6'" class="phase-badge" @click="store.setPhase(p.id)">
                  阶段 {{ p.index }} · {{ p.title }}
                </q-badge>
                <span v-if="!store.phaseOfCase(cur.id).length" class="faint">独立项目</span>
              </span>
            </div>

            <div class="sub-h">相关案例 <span class="faint">按共享技术排序</span></div>
            <div class="chips">
              <q-chip clickable v-for="r in store.relatedCases" :key="r.case.id" class="chip rel lk" :class="{ 'is-dim': store.isCaseDim(r.case.id) }"
                :style="{ '--c': r.case.color }" @mouseenter="store.hoverCase(r.case.id)" @mouseleave="store.hoverCase(null)" @click="store.selectCase(r.case.id)">
                {{ r.case.short }} <span class="mono faint">{{ r.shared.length }}</span>
              </q-chip>
            </div>
          </aside>
        </template>
      </q-card>

      <!-- 右：实时演示 -->
      <section ref="demoArea" class="demo-col thin-scroll">
        <template v-if="cur">
          <div class="demo-h">
            <span class="eyebrow">Live demo</span>
            <h4>{{ cur.demoTitle }}</h4>
            <p class="dim">{{ cur.demoDesc }}</p>
          </div>
          <div v-if="!demoReady" style="min-height:320px" />
          <component :is="demoComponent" v-else-if="demoComponent" :key="cur.id" />
          <div v-else class="link-panel surf">
            <div class="sub-h">本站联动维度</div>
            <div v-for="l in linkDims" :key="l.name" class="link-row">
              <q-icon :name="l.icon" color="accent" size="18px" />
              <div><div class="l-name">{{ l.name }}</div><div class="faint l-desc">{{ l.desc }}</div></div>
            </div>
          </div>
        </template>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { labPath } from '@/lib/lab'
import { ref, computed, defineAsyncComponent, onMounted, onBeforeUnmount, watch } from 'vue'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { techs, techCategories } from '@/data/techs'

const demoArea = ref(null)
const store = useLinkStore()
const demoReady = ref(false)
let observer: IntersectionObserver
function startDemo() {
  demoReady.value = true
  observer?.disconnect()
}
watch(() => store.selectedCaseId, startDemo, { once: true })
onMounted(() => {
  if (!('IntersectionObserver' in window)) return startDemo()
  observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) startDemo()
  }, { rootMargin: '120px' })
  observer.observe(demoArea.value)
})
onBeforeUnmount(() => observer?.disconnect())
const icons = { field: 'terrain', wargame: 'flag', hexgrid: 'hexagon', 'relation-graph': 'hub', 'sse-replay': 'replay', 'remote-sensing': 'satellite_alt', showcase: 'web' }
const demos = {
  ParticleDemo: defineAsyncComponent(() => import('@/demos/ParticleDemo.vue')),
  WargameDemo: defineAsyncComponent(() => import('@/demos/WargameDemo.vue')),
  HexGridDemo: defineAsyncComponent(() => import('@/demos/HexGridDemo.vue')),
  RelationGraphDemo: defineAsyncComponent(() => import('@/demos/RelationGraphDemo.vue')),
  SseReplayDemo: defineAsyncComponent(() => import('@/demos/SseReplayDemo.vue')),
  FieldDemo: defineAsyncComponent(() => import('@/demos/FieldDemo.vue')),
  RemoteSensingDemo: defineAsyncComponent(() => import('@/demos/RemoteSensingDemo.vue')),
  TerrainDemo: defineAsyncComponent(() => import('@/demos/TerrainDemo.vue')),
  ReactionDiffusionDemo: defineAsyncComponent(() => import('@/demos/ReactionDiffusionDemo.vue')),
  CellularAutomataDemo: defineAsyncComponent(() => import('@/demos/CellularAutomataDemo.vue')),
  LSystemDemo: defineAsyncComponent(() => import('@/demos/LSystemDemo.vue')),
  SortingDemo: defineAsyncComponent(() => import('@/demos/SortingDemo.vue')),
  VoronoiDemo: defineAsyncComponent(() => import('@/demos/VoronoiDemo.vue')),
  FluidDemo: defineAsyncComponent(() => import('@/demos/FluidDemo.vue')),
  GeneticDemo: defineAsyncComponent(() => import('@/demos/GeneticDemo.vue')),
  RayMarchingDemo: defineAsyncComponent(() => import('@/demos/RayMarchingDemo.vue')),
  AudioSynthDemo: defineAsyncComponent(() => import('@/demos/AudioSynthDemo.vue')),
  WebGPUParticlesDemo: defineAsyncComponent(() => import('@/demos/WebGPUParticlesDemo.vue')),
}

const cur = computed(() => store.selectedCase)
const demoComponent = computed(() => (cur.value?.demo ? demos[cur.value.demo] : null))
const techName = (t) => techs[t]?.name || t
const catColor = (t) => techCategories.find((c) => c.id === techs[t]?.cat)?.color || 'var(--accent)'
const isHidden = (c) => !store.filteredCases.includes(c)

const linkDims = [
  { icon: 'hub', name: '案例 ↔ 技术', desc: '悬停技术，点亮使用它的案例；点击技术，过滤案例列表。' },
  { icon: 'timeline', name: '案例 ↔ 时间轴', desc: '选择阶段，仅高亮处于该阶段的案例。' },
  { icon: 'share', name: '案例 ↔ 关系图', desc: '节点为案例，边为共享技术；点击节点切换案例。' },
  { icon: 'speed', name: '演示 ↔ KPI', desc: 'Canvas 演示实时回写帧率到首页指标条。' },
  { icon: 'contrast', name: '主题 ↔ 画布', desc: '切换明暗主题，所有画布按 CSS 令牌重绘。' },
]
</script>

<style scoped lang="scss">
.explorer { padding: 56px 24px 24px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-desc { font-size: 13px; max-width: 520px; }
.grid { display: grid; grid-template-columns: 290px minmax(0, 1fr); gap: 16px; align-items: start; }
.list { grid-row: 1 / span 2; padding: 10px; position: sticky; top: 72px; max-height: calc(100vh - 90px); overflow-y: auto; }
.list-h { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--text-dim); padding: 4px 8px 8px; }
.case-row { width: 100%; background: transparent; color: var(--text); font: inherit; text-align: left; padding: 13px 10px; border-radius: 14px; border: 1px solid transparent; transition: background .18s ease, border-color .18s ease, transform .18s ease; }
.case-row:hover { background: var(--card-hover); transform: translateX(2px); }
.case-row .q-item__section--avatar { min-width: 46px; padding-right: 8px; }
.case-row .q-item__section--side:last-child { padding-left: 4px; }
.case-row.sel .q-item__section--side { color: var(--case-color); }
.case-row.sel { background: color-mix(in srgb, var(--case-color) 12%, var(--card)); border-color: color-mix(in srgb, var(--case-color) 50%, var(--card)); }
.case-row.hidden { display: none; }
.case-icon { color: var(--case-color); background: color-mix(in srgb, currentColor 12%, transparent); }
.row-name { font-size: 13px; font-weight: 600; color: var(--text); line-height: 1.55; }
.row-sub { color: var(--text-dim); font-size: 11px; }
.empty { padding: 10px; font-size: 12px; }
.detail.surf { background: var(--card); border-color: var(--border); border-radius: var(--radius); }
.detail { scroll-margin-top: 70px; padding: 22px 24px; display: grid; grid-template-columns: minmax(0, 1fr) 240px; column-gap: 26px; align-items: start; }
.detail-h { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.tag { font-weight: 700; background: transparent; }
.detail h3 { font-size: 24px; font-weight: 700; margin: 6px 0 0; letter-spacing: -0.5px; }
.detail-main { min-width: 0; }
.detail-side { border-left: 1px dashed var(--border-soft); padding-left: 20px; }
.summary { color: var(--text-dim); font-size: 14px; margin: 0 0 14px; }
.kv { display: grid; grid-template-columns: 4em 1fr; gap: 8px; font-size: 13px; align-items: center; margin-bottom: 6px; }
.phases { display: flex; gap: 6px; flex-wrap: wrap; }
.phase-badge { cursor: pointer; font-size: 11px; transition: transform .15s ease; }
.phase-badge:hover { transform: translateY(-1px); }
.sub-h { font-size: 12px; font-weight: 700; color: var(--text-dim); margin: 16px 0 8px; display: flex; gap: 8px; align-items: baseline; }
.sub-h .faint { font-weight: 400; font-size: 11px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { margin: 0; height: 30px; font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-soft); color: var(--text); cursor: pointer; transition: transform .15s ease, border-color .15s ease, background .15s ease; }
.chip::before { content: ""; width: 7px; height: 7px; background: var(--c); border-radius: 50%; margin-right: 6px; }
.chip .mono { margin-left: 5px; }
.chip:hover { border-color: var(--c); transform: translateY(-1px); }
.chip.is-hot { border-color: var(--c); background: color-mix(in srgb, var(--c) 18%, var(--bg-soft)); }
.layers { display: flex; flex-direction: column; gap: 6px; }
.layer { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border-radius: 8px; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.idx { color: var(--accent); font-weight: 700; font-size: 12px; margin-top: 2px; }
.l-name { font-size: 13px; font-weight: 600; color: var(--text); }
.l-desc { font-size: 12px; }
.demo-col { min-width: 0; grid-column: 2; }
@media (max-width: 1100px) { .detail { grid-template-columns: minmax(0, 1fr); } .detail-side { border-left: none; padding-left: 0; } }
.demo-h { margin-bottom: 10px; }
.demo-h h4 { font-size: 16px; font-weight: 700; margin: 4px 0; }
.demo-h p { font-size: 13px; margin: 0; }
.link-panel { padding: 14px 16px; }
.link-row { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px dashed var(--border-soft); }
.link-row:last-child { border-bottom: none; }
.filter-chip { padding: 0 8px 6px; }
@media (max-width: 1000px) { .grid { grid-template-columns: minmax(0, 1fr); } .list { grid-row: auto; position: static; max-height: none; } .demo-col { grid-column: 1; } }
.summary { line-height: 1.85; }
.detail-h { flex-wrap: wrap; margin-bottom: 14px; }
@media (max-width: 600px) {
  .detail { padding: 16px; }
  .detail h3 { line-height: 1.35; }
  .detail-h { gap: 4px; }
  .case-row { padding-block: 10px; }
  .chip { padding: 7px 10px; }
}
</style>
