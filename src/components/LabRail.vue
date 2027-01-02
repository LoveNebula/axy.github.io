<template>
  <nav class="lab-rail" aria-label="直达实验">
    <div class="rail-label">
      <h2>技术实验室 <small>{{Object.keys(labs).length}}</small></h2>
      <div class="filters">
        <button v-for="(_,label) in groups" :key="label" :aria-pressed="active===label" @click="active=label">{{label}}</button>
      </div>
    </div>
    <div class="entries thin-scroll">
      <router-link v-for="(lab,id) in visible" :key="id" :to="'/lab/'+id" :style="{'--tone':tones[id]}">
        <span class="mono">{{ String(Object.keys(labs).indexOf(id)+1).padStart(2,'0') }}</span><q-icon :name="lab.icon" size="24px"/>
        <LabMark :id="id" /><strong>{{ lab.title }}</strong><small>{{ captions[id] }}</small>
        <q-icon name="north_east" class="go"/>
      </router-link>
    </div>
  </nav>
</template>
<script setup lang="ts">
import LabMark from './LabMark.vue'
import { labs } from '@/data/labs'
import {computed,ref} from 'vue'
const groups: Record<string,string[]> = {
  全部:[], 空间地理:['vector','gis','field','terrain','hexgrid'], 数据推演:['graph','sse','wargame'],
  创意编程:['canvas','reaction-diffusion','lsystem','fluid','raymarching','audio-synth','css']
}
const active=ref('全部')
const visible=computed(()=>Object.fromEntries(Object.entries(labs).filter(([id])=>!groups[active.value].length || groups[active.value].includes(id))))
const tones = {
  vector:'#57e4cd',graph:'#ad96ff',hexgrid:'#4edbd9',wargame:'#759fff',sse:'#fe8ba9',gis:'#84dc98',field:'#fac27e',canvas:'#8dcaff',terrain:'#c4b5fd',
  'reaction-diffusion':'#a78bfa',lsystem:'#fbbf24',
  fluid:'#38bdf8',raymarching:'#c084fc','audio-synth':'#f87171',css:'#22d3ee',
}
const captions = {
  vector:'MVT 性能压测',graph:'力导向布局',hexgrid:'路径代价',wargame:'分步推演',sse:'同步与流控',gis:'双期影像',field:'高程与样带',canvas:'粒子流场',terrain:'实时地形',
  'reaction-diffusion':'Turing 斑图',lsystem:'分形生成',
  fluid:'Navier-Stokes',raymarching:'SDF 渲染','audio-synth':'Web Audio',css:'现代 CSS',
}
</script>
<style scoped>
.lab-rail{max-width:1400px;margin:auto;padding:0 24px;container-type:inline-size}
.rail-label{display:flex;align-items:center;justify-content:space-between;font-size:12px;margin-bottom:15px}
.entries{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:12px}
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
.rail-label{gap:14px;flex-wrap:wrap;margin-bottom:20px}
h2{font-size:24px;line-height:1.35;letter-spacing:-.5px;font-weight:700;margin:0}
h2 small{color:var(--text-faint);font:14px monospace;vertical-align:super}
.filters{display:flex;gap:4px;max-width:100%;overflow:auto}
button{flex:none;border:1px solid transparent;border-radius:99px;background:none;color:var(--text-dim);font:inherit;font-size:13px;cursor:pointer;padding:8px 14px}
button[aria-pressed=true],button:hover{color:var(--text);background:var(--card);border-color:var(--border)}
a{padding:16px;overflow:hidden}
a{isolation:isolate;transition:background .25s,border-color .25s,transform .25s}
a::before{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 55% 40%,color-mix(in srgb,var(--tone) 14%,transparent),transparent 72%);z-index:-1}
svg{grid-column:1/-1;width:100%;height:66px;color:var(--tone);opacity:.9;transition:transform .4s}
a:hover svg,a:focus-visible svg{transform:scale(1.09)}
a:hover{transform:translateY(-3px)}
strong{margin-top:3px;font-size:15px}
body.body--light svg{color:color-mix(in srgb,var(--tone),#11264c 34%)}
@media(prefers-reduced-motion:reduce){a,svg{transition:none}a:hover,a:hover svg{transform:none}}
@container(max-width:1190px){.entries{grid-template-columns:repeat(auto-fit,minmax(155px,1fr))}}
@container(max-width:680px){
 .entries{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 a{padding:12px}
 svg{height:48px}
 strong{font-size:14px;margin-top:5px}
 button{padding:8px;font-size:12px}
 .go{bottom:12px;right:9px}
}
@media(max-width:600px){.lab-rail{padding:0 14px}}
</style>
