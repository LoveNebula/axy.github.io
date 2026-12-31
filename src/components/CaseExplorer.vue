<template>
  <section id="explorer" class="explorer">
    <div class="section-head">
      <div>
        <div class="eyebrow">Cases</div>
        <h2>案例探索器</h2>
      </div>
      <p class="dim head-desc">
        左侧选择案例，中间查看详情，下方实时演示。悬停案例或技术时，列表、技术矩阵、关系图与时间轴会同步高亮。
      </p>
    </div>

    <div class="grid">
      <!-- 左：案例列表 -->
      <aside class="list surf thin-scroll">
        <div class="list-h">
          <span>案例</span>
          <span class="mono faint">{{ store.filteredCases.length }} / {{ cases.length }}</span>
        </div>
        <div v-if="store.filterTechId" class="filter-chip">
          <q-chip dense color="accent" text-color="white" removable @remove="store.toggleFilterTech(store.filterTechId)">
            {{ techName(store.filterTechId) }}
          </q-chip>
        </div>
        <div v-for="c in cases" :key="c.id" class="case-row lk" :class="{ sel: store.selectedCaseId === c.id, hidden: isHidden(c), 'is-hot': store.hoverTechId && c.techs.includes(store.hoverTechId), 'is-dim': store.isCaseDim(c.id) }"
          @click="store.selectCase(c.id)" @mouseenter="store.hoverCase(c.id)" @mouseleave="store.hoverCase(null)">
          <span class="dot" :style="{ background: c.color }" />
          <div class="row-main">
            <div class="row-name">{{ c.name }}</div>
            <div class="row-sub faint">{{ c.tag }} · {{ c.techs.length }} 项技术</div>
          </div>
          <q-icon :name="c.demo ? 'play_circle_outline' : 'info'" class="faint" size="18px" />
        </div>
        <div v-if="!store.filteredCases.length" class="faint empty">没有匹配的案例</div>
      </aside>

      <!-- 中：案例详情 -->
      <article class="detail surf thin-scroll">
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

            <div class="sub-h">技术栈 <span class="faint">点击筛选 · 悬停联动</span></div>
            <div class="chips">
              <span v-for="t in cur.techs" :key="t" class="chip lk" :class="{ 'is-hot': store.isTechHot(t), 'is-dim': store.isTechDim(t) }"
                :style="{ '--c': catColor(t) }" @mouseenter="store.hoverTech(t)" @mouseleave="store.hoverTech(null)" @click="store.toggleFilterTech(t)">
                {{ techName(t) }}
              </span>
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
              <span v-for="r in store.relatedCases" :key="r.case.id" class="chip rel lk" :class="{ 'is-dim': store.isCaseDim(r.case.id) }"
                :style="{ '--c': r.case.color }" @mouseenter="store.hoverCase(r.case.id)" @mouseleave="store.hoverCase(null)" @click="store.selectCase(r.case.id)">
                {{ r.case.short }} <span class="mono faint">{{ r.shared.length }}</span>
              </span>
            </div>
          </aside>
        </template>
      </article>

      <!-- 右：实时演示 -->
      <section class="demo-col thin-scroll">
        <template v-if="cur">
          <div class="demo-h">
            <span class="eyebrow">Live demo</span>
            <h4>{{ cur.demoTitle }}</h4>
            <p class="dim">{{ cur.demoDesc }}</p>
          </div>
          <component :is="demoComponent" v-if="demoComponent" :key="cur.id" />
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

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'
import { techs, techCategories } from '@/data/techs'

const store = useLinkStore()
const demos = {
  WargameDemo: defineAsyncComponent(() => import('@/demos/WargameDemo.vue')),
  HexGridDemo: defineAsyncComponent(() => import('@/demos/HexGridDemo.vue')),
  RelationGraphDemo: defineAsyncComponent(() => import('@/demos/RelationGraphDemo.vue')),
  SseReplayDemo: defineAsyncComponent(() => import('@/demos/SseReplayDemo.vue')),
  AgricultureDemo: defineAsyncComponent(() => import('@/demos/AgricultureDemo.vue')),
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
  { icon: 'speed', name: '演示 ↔ KPI', desc: 'Canvas 演示实时回写帧率到下方指标条。' },
  { icon: 'contrast', name: '主题 ↔ 画布', desc: '切换明暗主题，所有画布按 CSS 令牌重绘。' },
]
</script>

<style scoped lang="scss">
.explorer { padding: 56px 24px 24px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-desc { font-size: 13px; max-width: 520px; }
.grid { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 16px; align-items: start; }
.list { grid-row: 1 / span 2; padding: 10px; position: sticky; top: 72px; max-height: calc(100vh - 90px); overflow-y: auto; }
.list-h { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: var(--text-dim); padding: 4px 8px 8px; }
.case-row { display: flex; align-items: center; gap: 10px; padding: 9px 8px; border-radius: 10px; cursor: pointer; border: 1px solid transparent; }
.case-row:hover { background: var(--card-hover); }
.case-row.sel { background: var(--card-hover); border-color: var(--border); }
.case-row.hidden { display: none; }
.dot { width: 10px; height: 10px; border-radius: 3px; flex: none; }
.row-main { flex: 1; min-width: 0; }
.row-name { font-size: 13px; font-weight: 600; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-sub { font-size: 11px; }
.empty { padding: 10px; font-size: 12px; }
.detail { padding: 22px 24px; display: grid; grid-template-columns: minmax(0, 1fr) 240px; column-gap: 26px; align-items: start; }
.detail-h { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.tag { font-weight: 700; background: transparent; }
.detail h3 { font-size: 24px; font-weight: 700; margin: 6px 0 0; letter-spacing: -0.5px; }
.detail-main { min-width: 0; }
.detail-side { border-left: 1px dashed var(--border-soft); padding-left: 20px; }
.summary { color: var(--text-dim); font-size: 14px; margin: 0 0 14px; }
.kv { display: grid; grid-template-columns: 48px 1fr; gap: 8px; font-size: 13px; align-items: center; margin-bottom: 6px; }
.phases { display: flex; gap: 6px; flex-wrap: wrap; }
.phase-badge { cursor: pointer; font-size: 11px; }
.sub-h { font-size: 12px; font-weight: 700; color: var(--text-dim); margin: 16px 0 8px; display: flex; gap: 8px; align-items: baseline; }
.sub-h .faint { font-weight: 400; font-size: 11px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-soft); color: var(--text); cursor: pointer; }
.chip:hover { border-color: var(--c); }
.chip.is-hot { border-color: var(--c); background: color-mix(in srgb, var(--c) 18%, var(--bg-soft)); }
.layers { display: flex; flex-direction: column; gap: 6px; }
.layer { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; border-radius: 8px; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.idx { color: var(--accent); font-weight: 700; font-size: 12px; margin-top: 2px; }
.l-name { font-size: 13px; font-weight: 600; color: var(--text); }
.l-desc { font-size: 12px; }
.demo-col { min-width: 0; grid-column: 2; }
@media (max-width: 1100px) { .detail { grid-template-columns: 1fr; } .detail-side { border-left: none; padding-left: 0; } }
.demo-h { margin-bottom: 10px; }
.demo-h h4 { font-size: 16px; font-weight: 700; margin: 4px 0; }
.demo-h p { font-size: 13px; margin: 0; }
.link-panel { padding: 14px 16px; }
.link-row { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px dashed var(--border-soft); }
.link-row:last-child { border-bottom: none; }
.filter-chip { padding: 0 8px 6px; }
@media (max-width: 1000px) { .grid { grid-template-columns: 1fr; } .list { grid-row: auto; position: static; max-height: none; } .demo-col { grid-column: 1; } }
</style>
