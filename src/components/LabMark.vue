<template>
  <svg viewBox="0 0 164 72" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <g v-if="id==='graph'">
      <path d="M23 38 55 13 78 44 107 21 139 36 119 59 78 44 45 58 23 38 78 44 M55 13 107 21 119 59" opacity=".6"/>
      <circle v-for="([x,y],i) in nodes" :key="i" :cx="x" :cy="y" :r="i===2?6:3" fill="currentColor"/>
    </g>
    <g v-else-if="id==='vector'">
      <rect v-for="i in 8" :key="i" :x="26+((i-1)%4)*28" :y="8+Math.floor((i-1)/4)*28" width="26" height="26" rx="3" opacity=".5"/>
      <circle v-for="i in 86" :key="i" :cx="30+(i*37)%103" :cy="12+(i*i*7)%46" r="1.1" fill="currentColor"/>
    </g>
    <g v-else-if="id==='hexgrid'||id==='wargame'">
      <path v-for="i in 15" :key="i" d="M0 -10 9 -5 9 5 0 10 -9 5 -9 -5Z" :transform="'translate('+(40+((i-1)%5)*19+(i>5&&i<11?9:0))+' '+(20+Math.floor((i-1)/5)*16)+')'" :fill="i===8||i===12?'currentColor':'none'" :opacity="id==='wargame'?.25:.85"/>
      <path v-if="id==='wargame'" d="M24 53H59L78 20H136M128 13L136 20 128 27" stroke-width="3"/>
    </g>
    <g v-else-if="id==='sse'||id==='audio-synth'">
      <path v-for="i in 30" :key="i" :d="'M'+(i*4+20)+' 36v'+amp(i)+'m0 -'+amp(i)+'v-'+amp(i)" :stroke-dasharray="id==='sse'?'2 4':undefined" stroke-width="2.3"/>
    </g>
    <g v-else-if="id==='gis'">
      <path v-for="i in 3" :key="i" :transform="'translate(0 '+(i-1)*11+')'" d="M28 25 82 4 136 25 82 46Z" fill="currentColor" fill-opacity=".15"/>
      <path d="M46 18 100 39M72 8 126 29M52 34 106 13" opacity=".6"/>
    </g>
    <g v-else-if="id==='field'">
      <path v-for="i in 7" :key="i" :transform="'translate(82 36) scale('+(i/7)+')'" d="M-53 5C-60 -11 -17 -12 -3 -22S48 -33 46 -13 65 0 46 16 11 15 -8 24 -52 27 -53 5Z"/>
      <path d="M14 55 148 14" stroke-dasharray="3 4"/>
    </g>
    <g v-else-if="id==='terrain'">
      <path v-for="i in 10" :key="i" :transform="'translate(0 '+i*2.6+')'" :opacity="1-i*.07" d="M10 36Q32 33 44 22T63 18 Q70 22 84 7T111 14Q119 23 129 24T154 36"/>
    </g>
    <g v-else-if="id==='lsystem'" stroke-width="1.8">
      <path d="M82 64V35M82 49 59 26V11M59 26 41 22 30 12M41 22 29 30M82 49 105 26V11M105 26 123 22 134 12M123 22 135 30M82 35 72 24V12M82 35 92 24V12M64 31 48 39M100 31 116 39"/>
    </g>
    <g v-else-if="id==='css'||id==='raymarching'">
      <ellipse v-for="i in 15" :key="i" cx="82" :cy="id==='css'?21:36" :rx="id==='css'?8:35" :ry="id==='css'?15:15" :transform="'rotate('+(id==='css'?i*24:i*11)+' 82 36)'" fill="currentColor" fill-opacity=".055"/>
    </g>
    <g v-else-if="id==='reaction-diffusion'">
      <path v-for="i in 7" :key="i" :transform="'translate('+(i*16-4)+' 0)'" d="M10 16q-9 8 1 16t0 16q-6 3 -1 9 M18 20q-7 4 0 10t2 16q-6 4 -3 8" stroke-width="3.2"/>
    </g>
    <g v-else>
      <path v-for="i in 12" :key="i" :stroke-dasharray="id==='canvas'?'1 4':undefined" stroke-width="1.3" :d="'M7 '+(18+i*3)+' C55 '+(i*7-25)+' 65 '+(105-i*7)+' 101 '+(52-i*3)+' S143 '+(12+i*4)+' 158 '+(17+i*3)" />
    </g>
  </svg>
</template>
<script setup lang="ts">
const props=defineProps<{id:string}>()
const nodes=[[23,38],[55,13],[78,44],[107,21],[139,36],[119,59],[45,58]]
function amp(i:number){
  return Math.round(3+Math.sin(i*.1)**2*(props.id==='sse'?i%5*6:26*Math.abs(Math.cos(i*1.24))))
}
</script>
