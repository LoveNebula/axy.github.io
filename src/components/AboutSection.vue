<template>
  <section id="about">
    <div>
      <div class="eyebrow">About · 爱星云</div>
      <h2>关于我</h2>
      <p>我是爱星云，一名专注于 Web GIS、仿真系统与数据可视化的全栈开发者。我喜欢从使用者要回答的问题出发，决定地图上该显示什么、点击后该联动哪些信息。</p>
      <article class="career surf" aria-label="工作履历">
        <span class="bgi-mark" aria-hidden="true"><img src="../assets/bgi.png" alt="" loading="lazy" /></span>
        <div>
          <div class="career-meta">
            <strong class="text-primary">工作履历</strong>
            <span><time datetime="2021-04">2021.04</time> — <time datetime="2026-05">2026.05</time></span>
          </div>
          <a href="https://www.bgi.com.cn/" target="_blank" rel="noopener noreferrer">北京市勘察设计研究院有限公司<q-icon name="north_east" size="15px" /></a>
        </div>
      </article>
      <q-banner rounded class="q-mb-md surf">
        <template #avatar><q-icon name="favorite_border" color="primary" /></template>
        <strong>项目来源与致谢</strong>
        <div class="q-mt-xs">感谢 <strong class="text-primary">CoderFly</strong>。本站展示的所有项目、实践经历和技术实验均源自 CoderFly。我把这些内容整理成可交互的案例，方便大家动手验证每个设计选择如何影响结果。</div>
      </q-banner>
      <q-list separator>
        <q-item v-for="item in topics" :key="item.id" clickable :to="'/case/' + item.id">
          <q-item-section avatar><q-icon :name="item.icon" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label class="text-weight-bold">{{ item.title }}</q-item-label>
            <q-item-label caption>{{ item.text }}</q-item-label>
          </q-item-section>
          <q-item-section side><q-icon name="north_east" size="18px" /></q-item-section>
        </q-item>
      </q-list>
    </div>
    <q-card flat class="surf">
      <q-card-section>
        <div class="eyebrow">Vue 3 × Quasar</div>
        <h3>本站交互实验室</h3>
        <p>Vue 3 负责数据与渲染，Pinia 共享案例状态。试试下面的 Quasar 控件，改动会直接应用到本站。</p>
      </q-card-section>
      <q-tabs v-model="tab" align="left" active-color="primary" dense>
        <q-tab name="scene" label="背景与主题" icon="tune" />
        <q-tab name="cases" label="案例联动" icon="hub" />
      </q-tabs>
      <q-separator />
      <q-tab-panels v-model="tab" animated class="bg-transparent">
        <q-tab-panel name="scene">
          <SceneControls />
        </q-tab-panel>
        <q-tab-panel name="cases">
          <q-select outlined label="当前案例" :model-value="store.selectedCaseId" :options="cases"
            option-label="name" option-value="id" emit-value map-options @update:model-value="store.selectCase" />
          <p class="q-mt-md">背景跟随案例换色。{{ store.selectedCase.short }}使用了 {{ store.selectedCase.techs.length }} 项技术，与 {{ store.relatedCases.length }} 个案例共享技术。</p>
          <q-btn unelevated color="primary" label="打开案例详情" icon-right="east" :to="'/case/' + store.selectedCaseId" />
        </q-tab-panel>
      </q-tab-panels>
      <q-separator />
      <q-expansion-item icon="code" label="这些控件如何协作？">
        <q-card-section class="dim">QTabs 和 QTabPanels 切换面板。QSelect 将案例 ID 写入 Pinia，关系图和案例列表读取同一份选中状态。QToggle 连接 Quasar Dark，QSlider 调节 Canvas 的描边透明度。</q-card-section>
      </q-expansion-item>
    </q-card>
  </section>
</template>

<script setup lang="ts">
import SceneControls from './SceneControls.vue'
import { ref } from 'vue'
import { useLinkStore } from '@/stores/link'
import { cases } from '@/data/cases'

const store = useLinkStore()
const tab = ref('scene')
const topics = [
  { id: 'remote-sensing', icon: 'satellite_alt', title: 'Web GIS · 遥感智监', text: '在用户端一张图上联动项目、地块与预警，对照多期影像，追踪复核记录。' },
  { id: 'hexgrid', icon: 'hexagon', title: '仿真推演 · 路径规划', text: '统一网格绘制与点击拾取的坐标计算，让地形成本参与 A* 寻路。' },
  { id: 'relation-graph', icon: 'share', title: '数据可视化 · 关系图谱', text: '用 D3 计算节点布局，用 Canvas 绘制网络，通过空间索引拾取节点。' },
]
</script>

<style scoped>
#about { display: grid; grid-template-columns: 1fr 1fr; gap: clamp(22px, 5vw, 80px); align-items: center; max-width: 1400px; margin: auto; padding: 60px 24px; }
h2, h3 { font-weight: 700; margin: 8px 0 14px; line-height: 1.3; }
h2 { font-size: 32px; }
h3 { font-size: 22px; }
p { line-height: 1.85; color: var(--text-dim); margin-bottom: 10px; }
.career { display:flex; align-items:center; gap:14px; padding:16px; margin:18px 0 12px; border-radius:14px; }
.bgi-mark { flex:none; display:grid; place-items:center; width:52px; height:52px; border-radius:12px; background:#153860; }
.bgi-mark img { width:36px; height:36px; object-fit:cover; object-position:left; }
.career-meta { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; color:var(--text-dim); font-size:12px; font-variant-numeric:tabular-nums; }
.career a { display:inline-block; margin-top:4px; color:inherit; font-size:16px; font-weight:600; text-decoration:none; }
.career a:hover, .career a:focus-visible { text-decoration:underline; text-underline-offset:4px; }
.career .q-icon { margin-left:5px; color:var(--text-dim); }
@media(max-width:480px){
  .career { padding:12px; gap:10px; }
  .bgi-mark { width:40px; height:40px; border-radius:10px; }
  .bgi-mark img { width:28px; height:28px; }
  .career a { font-size:14px; }
}
@media(max-width:350px){ .career .q-icon { display:none; } }
.q-item { padding: 14px 4px; }
.q-item__label--caption { line-height: 1.6 !important; color: var(--text-dim); }
.q-card { background: color-mix(in srgb, var(--card) 86%, transparent); border-radius: 20px; padding: 10px; }
@media (max-width: 850px) { #about { grid-template-columns: minmax(0, 1fr); padding: 36px 16px; } .q-card { padding: 0; } }
</style>
