<template>
  <section class="studio surf" aria-label="CSS 图案工坊">
    <div class="paper"><CssArtwork :settings="settings"/>
      <button v-if="!quiet" class="play" :aria-label="paused?'继续动画':'暂停动画'" @click="paused=!paused"><q-icon :name="paused?'play_arrow':'pause'"/></button>
    </div>
    <div class="editor">
      <div class="heading"><strong>图案工坊</strong><button @click="shuffle"><q-icon name="shuffle"/> 随机灵感</button></div>
      <select v-model="design" aria-label="选择图案"><option v-for="(title,id) in artNames" :key="id" :value="id">{{title}} · {{ recipes[id][0] }}</option></select>
      <p>{{recipes[design][1]}}</p>
      <div class="palette">
        <button v-for="(color,title) in colors" :key="title" :aria-label="title" :title="title" :aria-pressed="hue===color"
          :style="{'--start':color,'--end':color+135}" @click="hue=color" />
      </div>
      <label>色相<input type="range" min="0" max="359" v-model.number="hue" class="hue"><output>{{hue}}°</output></label>
      <label>层数<input type="range" min="4" max="32" v-model.number="layers"><output>{{layers}}</output></label>
      <label>扭角<input type="range" min="90" max="720" step="5" v-model.number="twist"><output>{{twist}}°</output></label>
      <label>周期<input type="range" min="1" max="20" v-model.number="period"><output>{{period}} s</output></label>
      <div class="tools">
        <button @click="reset">重置</button>
        <button @click="exportFile">下载 HTML</button>
        <button class="primary" @click="copy"><q-icon name="content_copy"/> 复制作品</button>
      </div>
      <details :open="manual"><summary>查看 HTML + CSS</summary><pre>{{code}}</pre></details>
      <router-link v-if="gallery" :to="{path:'/lab/css',query:{params:JSON.stringify({scene:'art',...settings})}}">带着参数进入实验室 ↗</router-link>
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuasar } from 'quasar'
import CssArtwork from './CssArtwork.vue'
import { artNames, artCode, initialArt, recipes, type Artwork, type ArtSettings } from '@/data/cssArt'
import { param } from '@/lib/lab'
const props = defineProps<{gallery?:boolean; quiet?:boolean}>()
const $q=useQuasar()
const design=param('design', initialArt.design)
const hue=param('hue',initialArt.hue), layers=param('layers',initialArt.layers)
const twist=param('twist',initialArt.twist), period=param('period',initialArt.period)
const paused=param('paused',false)
const manual=ref(false)
const colors={薄荷:164,鸢尾:223,晚樱:287,朝霞:338,麦田:28,青柠:87}
const settings=computed<ArtSettings>(()=>({design:design.value,hue:hue.value,layers:layers.value,twist:twist.value,period:period.value,paused:paused.value || !!props.quiet}))
const code=computed(()=>artCode(settings.value))
function reset(){
  hue.value=initialArt.hue
  layers.value=initialArt.layers
  twist.value=initialArt.twist
  period.value=initialArt.period
  paused.value=false
}
function select(id:Artwork,color:number){ reset(); design.value=id; hue.value=color }
defineExpose({select})
function shuffle(){
  const others=Object.keys(artNames).filter(k=>k!==design.value)
  design.value=others[Math.floor(Math.random()*others.length)]
  hue.value=Math.floor(Math.random()*360)
  layers.value=6+Math.floor(Math.random()*20)
  twist.value=180+5*Math.floor(Math.random()*92)
}
async function copy(){
  try{await navigator.clipboard.writeText(code.value);$q.notify('已复制当前作品的 HTML 和 CSS')}
  catch{manual.value=true;$q.notify('请展开代码手动复制')}
}
function exportFile(){
  const link=document.createElement('a')
  const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+artNames[design.value as Artwork]+'</title>'+code.value
  link.href=URL.createObjectURL(new Blob([html],{type:'text/html'}))
  link.download=design.value+'.html'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
</script>
<style scoped>
.studio{container-type:inline-size;display:grid;grid-template-columns:minmax(0,1.55fr) minmax(min(330px,100%),1fr);overflow:hidden;border-radius:22px;margin:0 0 24px}
.paper{position:relative;min-height:340px;overflow:hidden}
.paper>div{position:absolute!important;inset:0}
.editor{padding:20px 26px;min-width:0;color:var(--text);background:var(--card)}
.heading,.tools,label{display:flex;align-items:center;justify-content:space-between;gap:8px}
strong{font-size:18px}
button,select{font:inherit;color:var(--text);cursor:pointer;border:1px solid var(--border);background:var(--bg);padding:8px 12px;border-radius:10px}
button:hover,select:hover{border-color:var(--accent)}
button{font-size:13px;min-height:36px}
.play{position:absolute;bottom:16px;right:16px;color:white;background:#122038c9;border-color:#ffffff44;border-radius:50%;width:40px;height:40px;padding:0;font-size:20px}
select{width:100%;margin:14px 0 8px;font-size:15px}
p,label,details,a{font-size:13px;color:var(--text-dim)}
p{margin:0 0 10px;line-height:1.65}
label{min-height:33px}
input{flex:1;min-width:0;width:0;accent-color:var(--accent);cursor:pointer;margin:0 6px}
.hue{appearance:none;height:7px;border-radius:10px;background:linear-gradient(90deg,#ff6363,#ffdc5d,#62e783,#65edff,#786eff,#ff83df,#ff6363)}
output{width:45px;text-align:right;font-variant-numeric:tabular-nums}
.tools{margin:14px 0;flex-wrap:wrap}
.palette{display:flex;gap:8px;margin-bottom:6px}
.palette button{flex:1;min-width:0;min-height:30px;padding:0;border:none;background:linear-gradient(110deg,hsl(var(--start) 91% 70%),hsl(var(--end) 91% 70%)) center/100% 62% no-repeat}
.palette button[aria-pressed=true]{outline:1px solid var(--text);outline-offset:2px}
.primary{background:#98eddb;color:#0a2731;font-weight:700}
summary{cursor:pointer}
pre{overflow:auto;max-height:190px;font-size:12px;user-select:all}
a{display:inline-block;margin-top:10px;color:var(--accent);text-decoration:none}
@container(max-width:720px){
 .editor,.paper{grid-column:1/-1}
 .paper{min-height:clamp(210px,65cqi,340px)}
 .editor{padding:16px}
 button{padding:7px 9px}
}
@media(max-width:760px){.studio{grid-template-columns:minmax(0,1fr)}}
</style>
