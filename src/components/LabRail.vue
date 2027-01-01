<template>
  <nav class="lab-rail" aria-label="直达实验">
    <div class="rail-label"><span class="eyebrow">Lab index</span><span class="dim">选择实验，直接操作</span></div>
    <div class="entries thin-scroll">
      <router-link v-for="(lab,id,index) in labs" :key="id" :to="'/lab/'+id" :style="{'--tone':tones[id]}">
        <span class="mono">0{{index+1}}</span><q-icon :name="lab.icon" size="24px"/>
        <strong>{{ lab.title }}</strong><small>{{ captions[id] }}</small>
        <q-icon name="north_east" class="go"/>
      </router-link>
    </div>
  </nav>
</template>
<script setup lang="ts">
import { labs } from '@/data/labs'
const tones = {
  graph:'#ad96ff',hexgrid:'#4edbd9',wargame:'#759fff',sse:'#fe8ba9',gis:'#84dc98',field:'#fac27e',canvas:'#8dcaff',terrain:'#c4b5fd',
  'reaction-diffusion':'#a78bfa','cellular-automata':'#34d399',lsystem:'#fbbf24',sorting:'#f472b6',voronoi:'#60a5fa',
  fluid:'#38bdf8',genetic:'#fb923c',raymarching:'#c084fc','audio-synth':'#f87171','webgpu-particles':'#4ade80',
}
const captions = {
  graph:'力导向布局',hexgrid:'路径代价',wargame:'分步推演',sse:'同步与流控',gis:'双期影像',field:'高程与样带',canvas:'粒子流场',terrain:'实时地形',
  'reaction-diffusion':'Turing 斑图','cellular-automata':'规则涌现',lsystem:'分形生成',sorting:'算法竞速',voronoi:'空间划分',
  fluid:'Navier-Stokes',genetic:'进化模拟',raymarching:'SDF 渲染','audio-synth':'Web Audio','webgpu-particles':'GPU 计算',
}
</script>
<style scoped>
.lab-rail{max-width:1400px;margin:auto;padding:0 24px;container-type:inline-size}
.rail-label{display:flex;align-items:center;justify-content:space-between;font-size:12px;margin-bottom:15px}
.entries{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
a{display:grid;grid-template-columns:1fr auto;position:relative;gap:4px;border-radius:15px;text-decoration:none;color:var(--text);background:linear-gradient(135deg,color-mix(in srgb,var(--tone) 10%,var(--card)),var(--card) 80%);border:1px solid var(--border);padding:16px 18px;transition:border-color .2s,background .2s}
a:hover,a:focus-visible{border-color:var(--tone);background:color-mix(in srgb,var(--tone) 12%,var(--card))}
.mono{grid-column:2;text-align:right;color:var(--text-faint);font-size:11px}
.q-icon:first-of-type{grid-column:1;grid-row:1;color:var(--tone)}
strong,small{grid-column:1/-1}
strong{font-size:16px;margin-top:12px}
small{color:var(--text-dim);font-size:12px}
.go{position:absolute;bottom:18px;right:14px;color:var(--text-faint)}
a:hover .go{color:var(--tone)}
body.body--light .q-icon{color:color-mix(in srgb,var(--tone),#0d1736 42%)}
@container(max-width:1060px){
 .entries{display:flex;overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:6px;gap:9px}
 a{flex:0 0 144px;scroll-snap-align:start;padding:13px}
 strong{font-size:14px;margin-top:5px}
}
@media(max-width:600px){.lab-rail{padding:0 14px}}
</style>
