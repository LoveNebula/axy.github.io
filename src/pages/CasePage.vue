<template>
  <q-page class="case-page">
    <div v-if="cur" class="wrap">
      <q-breadcrumbs class="crumbs">
        <q-breadcrumb-el label="首页" to="/" />
        <q-breadcrumb-el :label="cur.name" />
      </q-breadcrumbs>

      <header class="head">
        <div class="head-main">
          <q-chip dense :style="{ color: cur.color, border: '1px solid ' + cur.color }" class="tag">{{ cur.tag }}</q-chip>
          <h1>{{ cur.name }}</h1>
          <p class="summary">{{ cur.summary }}</p>
          <p class="text-body2">项目来源与致谢 · <strong class="text-primary">CoderFly</strong></p>
          <q-btn no-caps unelevated color="primary" class="q-mr-sm q-my-xs" icon="science" label="进入实验室" :to="labPath(cur.id)" />
          <div class="meta">
            <span><span class="faint">状态</span>{{ cur.status }}</span>
            <span><span class="faint">角色</span>{{ cur.role }}</span>
            <span><span class="faint">技术</span>{{ cur.techs.length }} 项</span>
          </div>
        </div>
        <div class="metrics">
          <div v-for="m in cur.metrics" :key="m.label" class="metric surf">
            <div class="mono big">{{ m.value }}</div>
            <div class="faint">{{ m.label }}</div>
          </div>
        </div>
      </header>

      <nav class="try-studio" aria-label="实验场景">
        <router-link v-for="item in scenes" :key="item.name" :to="{path:labPath(cur.id),query:{params:JSON.stringify(item.values)}}">
          <b><q-icon name="play_circle"/> {{item.name}} <q-icon name="north_east"/></b>
          <span>{{item.hint}}</span>
        </router-link>
      </nav>
      <section v-if="cur.workflow" class="workflow surf pad q-mb-lg">
        <h3>{{cur.id==='field'?'实习流程':'关于项目 · 从预警到复核'}}</h3>
        <div class="layers">
          <article v-for="step in cur.workflow" :key="step.name" class="layer">
            <q-icon :name="step.icon" color="primary" size="22px" />
            <div><strong>{{ step.name }}</strong><p class="dim">{{ step.desc }}</p></div>
          </article>
        </div>
      </section>

      <section v-if="demoComponent" class="demo-section">
        <div class="sec-h"><span class="eyebrow">Live demo</span><h2>{{ cur.demoTitle }}</h2><p class="dim">{{ cur.demoDesc }}</p></div>
        <component :is="demoComponent" :key="cur.id" />
      </section>

      <blockquote v-if="cur.lesson" class="lesson surf">
        <q-icon name="lightbulb" color="accent" size="20px" />
        <div><div class="eyebrow">设计取舍</div><p>{{ cur.lesson }}</p></div>
      </blockquote>

      <section class="two-col">
        <article class="surf pad">
          <h3><q-icon name="psychology_alt" color="accent" /> 挑战</h3>
          <p class="dim">{{ cur.challenge }}</p>
        </article>
        <article class="surf pad">
          <h3><q-icon name="build" color="accent" /> 方案</h3>
          <p class="dim">{{ cur.solution }}</p>
        </article>
      </section>

      <section class="surf pad">
        <h3><q-icon name="layers" color="accent" /> 架构分层</h3>
        <div class="layers">
          <div v-for="(l, i) in cur.layers" :key="l.name" class="layer">
            <span class="idx mono">{{ i + 1 }}</span>
            <div><div class="l-name">{{ l.name }}</div><div class="faint">{{ l.desc }}</div></div>
          </div>
        </div>
      </section>

      <section class="two-col bottom">
        <div class="surf pad">
          <h3><q-icon name="code" color="accent" /> 技术栈</h3>
          <div class="chips">
            <span v-for="t in cur.techs" :key="t" class="chip" :style="{ '--c': catColor(t) }">{{ techName(t) }}</span>
          </div>
        </div>
        <div class="surf pad">
          <h3><q-icon name="hub" color="accent" /> 相关案例</h3>
          <div class="rel-list">
            <div v-for="r in related" :key="r.case.id" class="rel lk" @click="go(r.case.id)">
              <span class="dot" :style="{ background: r.case.color }" />
              <span class="name">{{ r.case.name }}</span>
              <span class="mono faint">{{ r.shared.map(techName).join(' · ') }}</span>
            </div>
            <div v-if="!related.length" class="faint">暂无共享技术的案例</div>
          </div>
        </div>
      </section>

      <nav class="pager">
        <q-btn flat no-caps icon="arrow_back" :label="prev ? prev.name : '返回首页'" @click="prev ? go(prev.id) : $router.push('/')" />
        <q-btn flat no-caps icon-right="arrow_forward" :label="next ? next.name : '返回首页'" @click="next ? go(next.id) : $router.push('/')" />
      </nav>
    </div>

    <div v-else class="wrap">
      <q-banner rounded class="bg-negative text-white">找不到该案例</q-banner>
      <q-btn class="q-mt-md" no-caps unelevated color="accent" label="返回首页" :to="'/'" />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { presets } from '@/lib/experiment'
import { labPath } from '@/lib/lab'
import { computed, defineAsyncComponent, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLinkStore } from '@/stores/link'
import { getCase, cases } from '@/data/cases'
import { techs, techCategories } from '@/data/techs'

const props = defineProps({ id: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const store = useLinkStore()

const demos = {
  CssDemo: defineAsyncComponent(() => import('@/demos/CssDemo.vue')),
  ParticleDemo: defineAsyncComponent(() => import('@/demos/ParticleDemo.vue')),
  WargameDemo: defineAsyncComponent(() => import('@/demos/WargameDemo.vue')),
  VectorDemo: defineAsyncComponent(() => import('@/demos/VectorDemo.vue')),
  HexGridDemo: defineAsyncComponent(() => import('@/demos/HexGridDemo.vue')),
  RelationGraphDemo: defineAsyncComponent(() => import('@/demos/RelationGraphDemo.vue')),
  SseReplayDemo: defineAsyncComponent(() => import('@/demos/SseReplayDemo.vue')),
  FieldDemo: defineAsyncComponent(() => import('@/demos/FieldDemo.vue')),
  RemoteSensingDemo: defineAsyncComponent(() => import('@/demos/RemoteSensingDemo.vue')),
}

const cur = computed(() => getCase(props.id))
const scenes=computed(()=>presets[labPath(props.id).slice(5)])
const demoComponent = computed(() => (cur.value?.demo ? demos[cur.value.demo] : null))
const related = computed(() => {
  const c = cur.value
  if (!c) return []
  return cases
    .map((x) => ({ case: x, shared: x.techs.filter((t) => c.techs.includes(t)) }))
    .filter((r) => r.case.id !== c.id && r.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length)
})
const idx = computed(() => cases.findIndex((c) => c.id === props.id))
const prev = computed(() => cases[(idx.value - 1 + cases.length) % cases.length])
const next = computed(() => cases[(idx.value + 1) % cases.length])

const techName = (t) => techs[t]?.name || t
const catColor = (t) => techCategories.find((c) => c.id === techs[t]?.cat)?.color || 'var(--accent)'

function go(id) { router.push('/case/' + id) }

// 进入案例页即同步全局焦点，使首页各联动区块在返回时保持一致
watchEffect(() => { if (cur.value) store.selectCase(cur.value.id) })
</script>

<style scoped lang="scss">
.case-page { padding: 28px 24px 40px; }
.wrap { max-width: 1240px; margin: 0 auto; }
.crumbs { margin-bottom: 14px; font-size: 13px; }
.head { display: grid; grid-template-columns: 1fr auto; gap: 24px; align-items: start; margin-bottom: 26px; }
.tag { font-weight: 700; background: transparent; }
h1 { font-size: clamp(28px, 3.4vw, 40px); font-weight: 800; letter-spacing: -1px; margin: 6px 0 10px; }
.summary { font-size: 16px; color: var(--text-dim); max-width: 720px; margin: 0 0 14px; }
.meta { display: flex; gap: 18px; font-size: 13px; color: var(--text); }
.meta .faint { color: var(--text-faint); margin-right: 6px; }
.metrics { display: grid; grid-template-columns: repeat(3, auto); gap: 10px; }
.metric { padding: 12px 16px; text-align: center; min-width: 110px; }
.big { font-size: 20px; font-weight: 700; color: var(--text); }
.demo-section { margin-bottom: 20px; }
.sec-h h2 { font-size: 20px; margin: 4px 0; }
.sec-h p { font-size: 13px; margin: 0 0 10px; max-width: 760px; }
.lesson { margin: 0 0 16px; padding: 16px 20px; display: flex; gap: 12px; align-items: flex-start; border-left: 3px solid var(--accent); }
.lesson p { margin: 4px 0 0; color: var(--text); font-size: 14px; line-height: 1.7; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
.pad { padding: 20px 22px; }
h3 { display: flex; align-items: center; gap: 8px; font-size: 16px; margin: 0 0 12px; }
p { font-size: 14px; line-height: 1.7; margin: 0; }
.layers { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.layer { display: flex; gap: 10px; padding: 10px 12px; border-radius: 8px; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.idx { color: var(--accent); font-weight: 700; }
.l-name { font-weight: 600; font-size: 13px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--c); background: color-mix(in srgb, var(--c) 10%, transparent); }
.rel-list { display: flex; flex-direction: column; gap: 6px; }
.rel { display: grid; grid-template-columns: 10px auto 1fr; gap: 10px; align-items: center; padding: 8px 10px; border-radius: 8px; cursor: pointer; border: 1px solid transparent; font-size: 13px; }
.rel:hover { background: var(--card-hover); border-color: var(--border); }
.dot { width: 10px; height: 10px; border-radius: 3px; }
.name { font-weight: 600; }
.pager { display: flex; justify-content: space-between; margin-top: 8px; }
@media (max-width: 900px) { .head { grid-template-columns: 1fr; } .two-col { grid-template-columns: 1fr; } }
h1, h2, h3 { line-height: 1.4; }
@media (max-width: 600px) {
  .case-page { padding: 18px 14px; }
  .meta, .pager { flex-wrap: wrap; gap: 10px; }
  .metric { min-width: 0; padding: 12px 4px; font-size: 12px; }
  .metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .big { font-size: 16px; }
  .pad { padding: 14px; }
  .rel { grid-template-columns: 10px 1fr; }
  .rel .mono { grid-column: 2; }
}
.head{background:linear-gradient(115deg,color-mix(in srgb,var(--accent) 9%,var(--card)),var(--card));border:1px solid var(--border);padding:clamp(14px,2vw,30px);border-radius:18px}
.head h1{line-height:1.3}
.try-studio{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));margin:0 0 24px}
.try-studio a{display:grid;gap:7px;align-content:start;border:1px solid var(--border);text-decoration:none;color:var(--text-dim);font-size:13px;padding:16px;border-radius:14px;background:var(--card)}
.try-studio b{color:var(--accent-3);font-size:15px;display:flex;align-items:center;gap:8px}
.try-studio .q-icon:last-child{margin-left:auto}
.try-studio a:hover{border-color:var(--accent-3)}
@media(max-width:1100px){.head{grid-template-columns:minmax(0,1fr)}.metrics{grid-template-columns:repeat(3,minmax(0,1fr))}.metric{min-width:0;overflow-wrap:anywhere;padding:10px 4px}.meta{flex-wrap:wrap}}
</style>
