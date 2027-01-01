<template>
  <div ref="stage" class="stage" :class="[{focus}, mode]">
  <DemoFrame title="坝上实习基地" color="#2dd4bf">
    <template #tools>
      <nav class="field-nav" aria-label="实习工具">
        <button v-for="tool in modes" :key="tool.value" :aria-pressed="mode===tool.value" @click="mode=tool.value"><q-icon :name="tool.icon"/> {{tool.label}}</button>
      </nav>
      <q-btn class="expand" dense flat :icon="focus?'fullscreen_exit':'fullscreen'" :label="focus?'退出全屏':mode==='profile'?'地图剖面联看':mode==='roam'?'全屏漫游':'全屏分析'" @click="toggleFocus"/>
      <q-btn class="view-toggle" v-if="mode!=='roam'" dense flat :label="three?'平面图':'三维地形'" @click="three=!three"/>
      <template v-if="mode==='profile'">
      <q-btn dense flat label="开始绘制" @click="begin"/>
      <q-btn dense flat label="清除结果" @click="clearResult"/>
      <q-btn dense flat icon="swap_horiz" label="反向" @click="reverse"/>
      <q-btn dense flat icon="download" label="CSV" :disable="!grid||cleared" @click="download"/>
      </template>
    </template>
    <div v-if="!grid" class="q-pa-lg">{{ error || '正在读取实习区栅格…' }}</div>
    <FieldRoam v-if="grid && mode==='roam'" :grid="grid" :texture="base"/>
    <div v-if="grid" v-show="mode!=='roam'" class="field" :class="{standalone:mode!=='profile'}">
      <div class="toolbar">
        <span>{{ error || hint }}</span>
        <template v-if="mode==='profile'">
          <label><input type="checkbox" v-model="byStep"/> 按 20 m 采样</label>
          <button @click="reset">恢复样带</button>
        </template>
      </div>
      <div class="workspace">
        <div class="map-frame">
          <button class="mobile-view" @click="three=!three">{{three?"平面图":"三维地形"}}</button>
          <FieldTerrain :analysis="analysis" @actual="actual=$event" :mode="mode" v-if="three && mode!=='roam'" :grid="grid" :samples="points" :point="point" :pending="pending" :texture="texture" :cleared="cleared || mode!=='profile'" @move="previewBox" @pick="select" @fallback="fallback"/>
          <canvas v-show="!three" ref="map" class="map" :style="{aspectRatio:(grid.w-1)*grid.dx/((grid.h-1)*grid.dy)}" :aria-label="hint" @pointerdown="pick" @pointermove="moveMap"/>
          <div class="legend" v-if="!actual"><span v-for="(c,i) in legend" :key="c"><i :style="{background:colors[i]}"/>{{ c }}</span></div>
        </div>
        <aside v-if="mode==='contour'" class="info contour-panel">
          <div class="panel-title"><q-icon name="terrain"/><strong>等高线分析</strong></div>
          <label>线宽 (px) <input :value="width" type="number" min=".5" max="10" step=".5" @change="setWidth"/></label>
          <label>等高距 (m) <input type="number" min="1" max="500" :value="interval" @change="setIntervalValue"/></label>
          <label>每线标签上限 {{ density }} <input type="range" min="1" max="5" v-model.number="density"/></label>
          <label>等高线颜色 <input type="color" v-model="lineColor"/></label>
          <label>标签颜色 <input type="color" v-model="labelColor"/></label>
          <div class="actions">
            <button class="chosen" @click="startBox">开始绘制</button>
            <button @click="clearBox">清除结果</button>
            <button @click="fullBox">全区</button>
          </div>
          <div v-if="box" class="summary">
            <div class="stats"><div>等高线<b>{{ lines.length }} 条</b></div><div>高程级<b>{{ levels.length }} 级</b></div></div>
            <span>{{ levels.length ? levels[0]+' – '+levels.at(-1)+' m' : '范围内无等高线，请减小间距或扩大选区' }}</span>
            <label v-if="levels.length">显示高程
              <select v-model="level" aria-label="显示高程">
                <option :value="null">全部高程</option>
                <option v-for="z in levels" :key="z" :value="z">{{ z }} m</option>
              </select>
            </label>
            <small v-if="levels.length">当前 {{ visibleLines.length }} 条 · 平面总长约 {{ (totalLength/1000).toFixed(2) }} km</small>
            <button :disabled="!lines.length" @click="exportLines"><q-icon name="download"/> 导出 GeoJSON</button>
          </div>
        </aside>
        <div v-else-if="cleared" class="info"><strong>{{ pending ? "02 选择终点" : "01 选择起点" }}</strong><span>在基地地形内点选两个位置，沿样带提取 11 层栅格。</span></div><div v-else class="info">

          <div class="mono">距起点 {{ fmt(point.distance,0) }} m</div>
          <strong>{{ fmt(point.values[0],1) }} m</strong>
          <small>{{ point.lon.toFixed(5) }}° E · {{ point.lat.toFixed(5) }}° N</small>
          <div class="angles">
            <span>沿线坡角<b>{{ point.grade>0?'+':'' }}{{ fmt(point.grade,1) }}°</b></span>
          </div>
          <div class="bands">
            <button v-for="(name,i) in labels.slice(1)" :key="name" :class="{chosen:band===i+1}" @click="band=i+1">
              {{ name }} <b>{{ fmt(point.values[i+1], [7,8,10].includes(i+1)?0:2) }}</b>
            </button>
          </div>
        </div>
      </div>
      <div v-if="cleared && mode==='profile'" class="toolbar">样带已清除。请在实习区依次点选起点和终点。</div>
      <div v-show="!cleared && mode==='profile'" class="profiles">
      <Transect v-if="!cleared && mode==='profile'" :samples="points" :cursor="Math.round(fraction*(samples-1))" @locate="fraction=$event/(samples-1)"/>
      <small>综合剖面中各色带为专题示意，厚度不代表实际地层深度。植被层使用 2020 最大 NDVI ×100。</small>
      <div class="toolbar"><b>高程剖面 · m</b><select v-model.number="band" class="gold" aria-label="剖面右轴">
          <option :value="-1">沿线坡角 °</option>
          <option v-for="(name,i) in labels.slice(1)" :key="name" :value="i+1">{{ name }}</option>
        </select><span class="gold">右轴</span>
        <span>水平距离 {{ fmt(points.at(-1).distance,0) }} m · {{ samples }} 点</span></div>
      <canvas ref="chart" class="chart" aria-label="沿线高程与专题数据剖面" @pointermove="scrub" @pointerdown="scrub"/>
      <small>原项目 GeoTIFF · {{ cesium ? "WGS84 椭球测地线" : "当地纬度近似距离" }}。剖面纵轴自动缩放，坡角请读数值。— 表示缺测或无方向。</small></div>
    </div>
  </DemoFrame>
  </div>
</template>

<script setup lang="ts">
import { provide, reactive, computed, ref, shallowRef, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import {contourLines,drawContours} from '@/lib/contours'
import Transect from '@/components/field/Transect.vue'
import FieldRoam from '@/components/field/FieldRoam.vue'
import FieldTerrain from '@/components/field/FieldTerrain.vue'
import {loadCesium} from '@/lib/monitor/cesium'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { loadField, labels } from '@/lib/field'

provide('fieldLayers', reactive({img:true,cva:true,site:true,dem:true,model:false,opacity:100,real:true}))
const focus=ref(false),stage=ref(null)
async function toggleFocus(){
  if(document.fullscreenElement===stage.value)await document.exitFullscreen()
  else if(focus.value)focus.value=false
  else {
    try{await stage.value.requestFullscreen()}
    catch{focus.value=true}
  }
}
function syncFocus(){focus.value=document.fullscreenElement===stage.value}
onMounted(()=>document.addEventListener('fullscreenchange',syncFocus))
onBeforeUnmount(()=>document.removeEventListener('fullscreenchange',syncFocus))
const actual=ref(false), byStep=param("byStep",true)
const three=ref(true), cleared=ref(false), cesium=shallowRef(null)
function clearResult(){pending.value=null;cleared.value=true;error.value=''}
function begin(){clearResult();mode.value='profile'}
function fallback(){actual.value=false;three.value=false;error.value='三维场景不可用，已切换至平面图'}
const modes = [
  {value:'roam',label:'实习路线漫游',icon:'route'},
  {value:'contour',label:'等高线分析',icon:'terrain'},
  {value:'profile',label:'样带分析',icon:'timeline'}
]
const mode=param('mode','contour'), band=ref(-1), grid=shallowRef(null), error=ref('')
const interval=param('interval',20), count=param('samples',201)
const samples=computed(()=>{
  if(!grid.value||!byStep.value)return count.value
  const length=grid.value.profile(a.value,b.value,2,cesium.value)[1].distance
  return Math.max(2,Math.ceil(length/20)+1)
})
const map=ref(null), chart=ref(null), fraction=ref(.5), pending=ref(null)
const start=()=>({x:16,y:90}), end=()=>({x:182,y:27})
const a=ref(start()), b=ref(end())
const points=computed(()=>grid.value?.profile(a.value,b.value,samples.value,cesium.value) || [])
const point=computed(()=>points.value[Math.round(fraction.value*(samples.value-1))])
const fmt=(n,d)=>Number.isFinite(n)?n.toFixed(d):'—'
const hint=computed(()=>mode.value==='contour'?(first.value?'选择矩形对角点':drawing.value?'请在地图上点选矩形第一个角点':'点击开始绘制，用矩形限定分析范围。也可以选择全区。'):pending.value?'点击终点完成新样带':'点击两点绘制样带 · 在下方剖面滑动定位')
const relief=['#154960','#17696b','#38866a','#91a76b','#c6ad70','#bb8156','#edd5a1']
const colors=relief
const legend=['1530','1580','1630','1680','1730','1780','1830+ m']
function reverse(){ if(cleared.value)return; [a.value,b.value]=[b.value,a.value]; fraction.value=1-fraction.value; pending.value=null }
function reset(){ error.value='';cleared.value=false; a.value=start(); b.value=end(); pending.value=null; fraction.value=.5 }
const clamp=x=>Math.max(0,Math.min(1,x))
function coord(e){
  const r=map.value.getBoundingClientRect(), g=grid.value
  return {x:clamp((e.clientX-r.left)/r.width)*(g.w-1),y:clamp((e.clientY-r.top)/r.height)*(g.h-1)}
}
function pick(e){
  const p=coord(e)
  select(p)
}
function select(p){
  if(mode.value==='contour'){
    if(!drawing.value)return
    const x=Math.round(p.x),y=Math.round(p.y)
    if(!first.value){corner.value=null;first.value=[x,y];return}
    const [i,j]=first.value
    if(i===x||j===y){error.value='选区宽高至少为一个像元';return}
    box.value=[Math.min(i,x),Math.min(j,y),Math.max(i,x),Math.max(j,y)]
    first.value=null;drawing.value=false;error.value=''
    return
  }
  if(!Number.isFinite(grid.value.z(Math.round(p.x),Math.round(p.y)))) return
  if(!pending.value){pending.value=p;error.value="";return}
  if(Math.hypot(p.x-pending.value.x,p.y-pending.value.y)<1){error.value="终点至少相隔一个像元";return}
  const candidate=grid.value.profile(pending.value,p,401,cesium.value)
  if(candidate.some(s=>!Number.isFinite(s.values[0]))){error.value='样带经过缺测区，请重新选取终点';return}
  error.value=''
  cleared.value=false
  a.value=pending.value; b.value=p; pending.value=null; fraction.value=.5
}
function moveMap(e){
  const p=coord(e),g=grid.value
  if(first.value)previewBox(p)
  if(mode.value!=='profile')return
  const x=(b.value.x-a.value.x)*g.dx, y=(b.value.y-a.value.y)*g.dy
  fraction.value=clamp(((p.x-a.value.x)*g.dx*x+(p.y-a.value.y)*g.dy*y)/(x*x+y*y))
}
function scrub(e){
  const r=chart.value.getBoundingClientRect()
  fraction.value=clamp((e.clientX-r.left-48)/(r.width-100))
}
function download(){
  const rows=[['距离 m','经度','纬度','沿线坡角 °',...labels],...points.value.map(p=>
    [p.distance,p.lon,p.lat,p.grade,...p.values].map(v=>fmt(v,6)))]
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}))
  link.download='坝上实习样带.csv'; link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function raster(){
  const g=grid.value, c=document.createElement('canvas')
  c.width=g.w; c.height=g.h
  const ctx=c.getContext('2d')
  for(let y=0;y<g.h;y++) for(let x=0;x<g.w;x++){
    const z=g.z(x,y)
    if(!Number.isFinite(z))continue
    const color=relief[Math.max(0,Math.floor((z-1530)/50))]
    if(!color)continue
    ctx.fillStyle=color; ctx.fillRect(x,y,1,1)
    {
      const shade=(g.z(x+1,y+1)-g.z(x-1,y-1))/75
      if(Number.isFinite(shade)){
        ctx.fillStyle=shade>0?'#fff':'#001923'; ctx.globalAlpha=Math.min(.45,Math.abs(shade))
        ctx.fillRect(x,y,1,1); ctx.globalAlpha=1
      }
    }
  }
  return c
}
const base=computed(()=>grid.value && raster())
const texture=base
const corner=ref(null)
function previewBox(p){corner.value=[Math.round(p.x),Math.round(p.y)]}
const box=ref(null), first=ref(null), drawing=ref(false)
const widthInput=param('lineWidth',2), width=computed(()=>Math.min(10,Math.max(.5,Number(widthInput.value)||.5)))
const density=param('density',2), lineColor=ref('#ffff00'),labelColor=ref('#ff5042')
function setWidth(e){
  widthInput.value=Math.min(10,Math.max(.5,Math.round(Number(e.target.value)*2)/2))
  e.target.value=widthInput.value
}
function setIntervalValue(e){
  interval.value=Math.max(1,Math.min(500,Math.round(Number(e.target.value)||20)))
  e.target.value=interval.value
}
function clearBox(){box.value=null;first.value=null;drawing.value=false;error.value=''}
function startBox(){
  clearBox()
  drawing.value=true
  if(window.innerWidth<=850)stage.value.querySelector('.map-frame')?.scrollIntoView({block:'center'})
}
function fullBox(){clearBox();box.value=[0,0,grid.value.w-1,grid.value.h-1]}
const lines=computed(()=>contourLines(grid.value,box.value,interval.value))
const levels=computed(()=>[...new Set(lines.value.map(l=>l.height))].sort((a,b)=>a-b))
const level=ref<number>(null)
watch(levels,values=>{if (!values.includes(level.value)) level.value=null})
const visibleLines=computed(()=>level.value==null?lines.value:lines.value.filter(line=>line.height===level.value))
function lineLength(points:number[][]) {
  const {dx,dy}=grid.value
  let meters=0
  for(let i=1;i<points.length;i++){
    meters+=Math.hypot((points[i][0]-points[i-1][0])*dx,(points[i][1]-points[i-1][1])*dy)
  }
  return meters
}
const totalLength=computed(()=>visibleLines.value.reduce((sum,l)=>sum+lineLength(l.points),0))
const analysis=computed(()=>mode.value==='contour' && grid.value ? {
  lines:visibleLines.value,width:width.value,density:density.value,color:lineColor.value,
  labelColor:labelColor.value,box:first.value&&corner.value?[...first.value,...corner.value]:box.value,first:first.value
}:null)
function exportLines(){
  const features=visibleLines.value.map(({height,points})=>({
    type:'Feature',properties:{elevation_m:height,length_m:Number(lineLength(points).toFixed(2))},geometry:{type:'LineString',coordinates:points.map(([x,y])=>{
      const {lon,lat}=grid.value.at(x,y)
      return [lon,lat,height]
    })}
  }))
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',features})],{type:'application/geo+json'}))
  link.download='坝上等高线.geojson';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function surface(el){
  const w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
  if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
    el.width=Math.round(w*d);el.height=Math.round(h*d)
  }
  const ctx=el.getContext('2d')
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  ctx.font='11px monospace';ctx.textBaseline='middle'
  return {ctx,w,h}
}
function drawMap(){
  const {ctx,w,h}=surface(map.value), g=grid.value
  const sx=w/(g.w-1), sy=h/(g.h-1)
  const paint=c=>ctx.drawImage(c,-sx/2,-sy/2,sx*g.w,sy*g.h)
  paint(base.value)
  if(mode.value==='contour'){
    drawContours(ctx,w,h,analysis.value,([x,y])=>({x:x*sx,y:y*sy}))
    return
  }
  if(mode.value!=='profile')return
  if(!cleared.value){
  ctx.beginPath();ctx.moveTo(a.value.x*sx,a.value.y*sy);ctx.lineTo(b.value.x*sx,b.value.y*sy)
  ctx.lineWidth=4;ctx.strokeStyle='#052438';ctx.stroke()
  ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke()
  }
  for(const [p,name] of cleared.value?[[pending.value,'+']]:[[a.value,'A'],[b.value,'B'],[point.value,''],[pending.value,'+']]){
    if(!p)continue
    ctx.beginPath();ctx.arc(p.x*sx,p.y*sy,name?10:6,0,Math.PI*2)
    ctx.fillStyle=name?'#102134':'#ffcb57';ctx.fill();ctx.stroke()
    ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(name,p.x*sx,p.y*sy)
  }
}
function drawChart(){
  const {ctx,w,h}=surface(chart.value), pts=points.value
  const x=i=>48+(w-100)*i/(pts.length-1)
  const y=t=>h-26-t*(h-44)
  for(const k of [0,band.value]){
    const read=p=>k===-1?p.grade:p.values[k]
    const vals=pts.map(read).filter(Number.isFinite)
    if(!vals.length)continue
    const lo=Math.min(...vals),hi=Math.max(...vals)
    const color=k?'#ffcb6b':'#57e5ce'
    const scale=v=>y(hi===lo?.5:(v-lo)/(hi-lo))
    for(let i=0;i<=4;i++){
      const t=i/4
      if(!k){
        ctx.fillStyle='#ffffff19';ctx.fillRect(48,y(t),w-100,1)
        ctx.fillStyle='#abbcc9';ctx.textAlign='center'
        ctx.fillText(fmt(pts.at(-1).distance*t,0)+'m',48+(w-100)*t,h-10)
      }
      ctx.fillStyle=color;ctx.textAlign=k?'left':'right'
      ctx.fillText(fmt(lo+(hi-lo)*t,k&&hi<100?2:0),k?w-46:41,y(t))
    }
    if(k===-1 && lo<0 && hi>0){
      ctx.fillStyle='#ffcb6b66';ctx.fillRect(48,scale(0),w-100,1)
    }
    ctx.beginPath()
    let prev
    pts.forEach((p,i)=>{
      const v=read(p)
      if(!Number.isFinite(v)){prev=undefined;return}
      if(prev===undefined)ctx.moveTo(x(i),scale(v))
      else {
        if([7,8,10].includes(k))ctx.lineTo(x(i),scale(prev))
        ctx.lineTo(x(i),scale(v))
      }
      prev=v
    })
    ctx.strokeStyle=color;ctx.lineWidth=k?1.5:2.5;ctx.stroke()
    const v=read(point.value)
    if(Number.isFinite(v)){
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(Math.round(fraction.value*(pts.length-1))),scale(v),4,0,Math.PI*2);ctx.fill()
    }
  }
  ctx.fillStyle='#ffffffaa';ctx.fillRect(x(Math.round(fraction.value*(pts.length-1))),10,1,h-32)
}
const controller=new AbortController()
let observer,raf
function schedule(){
  if(!raf)raf=requestAnimationFrame(()=>{
    raf=0
    if(map.value?.clientWidth)drawMap();if(mode.value==='profile' && chart.value?.clientWidth)drawChart()
  })
}
watch([analysis,three,cleared,points,mode,band,interval,fraction,pending],schedule)
watch(mode,()=>{pending.value=null;first.value=null;drawing.value=false;error.value=''})
watch(byStep,()=>{fraction.value=.5})
onMounted(async()=>{
  try{
    loadCesium().then(c=>{cesium.value=c}).catch(fallback)
    const loaded=await loadField(controller.signal)
    if(controller.signal.aborted)return
    grid.value=loaded
    box.value=[42,24,157,96]
    await nextTick()
    if(!map.value)return
    observer=new ResizeObserver(schedule)
    observer.observe(map.value);observer.observe(chart.value)
    schedule()
  }catch(e){if(!controller.signal.aborted)error.value='实习区数据加载失败 · '+e.message}
})
onBeforeUnmount(()=>{controller.abort();observer?.disconnect();cancelAnimationFrame(raf)})
</script>
<style scoped>
.field{background:#101d29;color:#dceaf3;padding:14px;font-size:12px}
.toolbar,.legend,.angles{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.toolbar{margin:4px 0 12px;color:#bdd1dc}
.toolbar b,.info strong,.chosen,.mono{color:#57e5ce}
.toolbar button{margin-left:auto}
button,select{background:#1b3141;color:inherit;border:1px solid #344957;border-radius:6px;padding:5px 8px;cursor:pointer}
button:hover,.chosen{border-color:#57e5ce}
.workspace{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,32%);gap:16px;margin-bottom:14px}
canvas{display:block;width:100%;cursor:crosshair;background:#0b1622;border-radius:8px}
.map{height:auto;max-width:640px;margin:auto;touch-action:none}
.legend{font-size:11px;gap:8px;margin-top:8px}
.legend i{display:inline-block;width:12px;height:9px;margin-right:4px}
.info{display:flex;flex-direction:column;justify-content:center;gap:9px}
.info strong{font-size:26px;line-height:1.1}
small,.angles{color:#a5bbca;font-size:11px}
.angles{justify-content:space-between;border-block:1px solid #314653;padding:10px 0}
.angles b{display:block;color:white;font-size:13px}
.bands{display:grid;grid-template-columns:1fr 1fr;gap:5px}
.bands button{text-align:left;font-size:11px}
.bands b{display:block;font-size:13px}
.chart{height:190px;margin-bottom:8px;touch-action:pan-y}
.gold{color:#ffcb6b}
@media(max-width:850px){.workspace{grid-template-columns:1fr}.bands{grid-template-columns:repeat(auto-fit,minmax(100px,1fr))}}
.stage.focus{position:fixed;inset:0;z-index:6500;background:#101d29;overflow:auto}
@media(min-width:1060px){
.focus .field{display:grid;grid-template-columns:minmax(0,46fr) minmax(0,54fr);gap:10px 16px}
.focus .field>.toolbar{grid-column:1/-1;margin:0}
.focus .workspace{grid-template-columns:1fr;align-content:start;gap:8px;position:sticky;top:6px;align-self:start}
.focus .workspace :deep(.scene),.focus .workspace :deep(.viewer){height:clamp(340px,52vh,700px)}
.focus .info{display:grid;grid-template-columns:auto auto 1fr;align-items:center}
.focus .angles,.focus .bands{grid-column:1/-1}
.focus .angles span{display:flex;gap:9px;align-items:center}
.focus .bands{grid-template-columns:repeat(5,1fr)}
.focus .profiles{min-width:0}
.focus .profiles :deep(.transect){margin-top:0}
.focus .profiles :deep(.canvasWrap){height:clamp(320px,44vh,600px)}
}
.contour-panel label,.actions,.summary{display:flex;gap:8px;align-items:center;justify-content:space-between}
.contour-panel input[type=number]{width:90px;background:#102334;color:white;border:1px solid #405669;padding:6px;border-radius:5px}
.contour-panel input[type=color]{height:28px;width:50px;border:none;background:none}
.actions{justify-content:start;flex-wrap:wrap}
.summary{align-items:stretch;flex-direction:column;border-top:1px solid #345;padding-top:12px}

.map-frame{position:relative}
.mobile-view{display:none}
.stage{--edge:#284356;--sea:#65e0ca}
.field-nav{display:flex;padding:4px;gap:4px;background:#0a1826;border:1px solid var(--edge);border-radius:12px}
.field-nav button{min-height:36px;display:flex;gap:6px;align-items:center;justify-content:center;border:0;color:#c2d4e3;background:transparent;white-space:nowrap;font-size:13px;font-weight:600}
.field-nav button[aria-pressed=true]{background:#1b514f;color:#88f6de;box-shadow:inset 0 0 0 1px #317d77}
.field-nav button:hover{color:white}
.field-nav .q-icon,.panel-title .q-icon{font-size:18px}
.expand{order:5}
.stage :deep(.demo-tools){gap:8px}
.stage :deep(.demo-title){font-size:16px}
.stage.focus{background:#091521;color:#e0edf6;overscroll-behavior:contain;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.focus :deep(.demo-frame){border:none;border-radius:0;background:#091521}
.focus :deep(.demo-head){background:#0e2030;border-bottom:1px solid var(--edge);padding:12px 20px}
.focus .field{background:radial-gradient(ellipse at top left,#132f3e,#091521 75%);padding:16px 20px}
.stage .standalone .info{align-self:start;justify-content:flex-start;background:linear-gradient(156deg,#172f40,#102334 60%);border:1px solid var(--edge);border-radius:14px;gap:16px;padding:18px;font-size:14px}
.panel-title{display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--edge);padding-bottom:14px;color:var(--sea)}
.panel-title .q-icon{background:#1e464a;padding:8px;border-radius:10px}
.contour-panel label{color:#c8dbe8}
.contour-panel input{accent-color:var(--sea)}
.contour-panel input[type=number]{width:102px;font-size:16px;padding:8px 10px;border-radius:8px}
.contour-panel input[type=color]{width:64px;height:32px;border:1px solid #406072;border-radius:8px;padding:2px}
.actions{display:grid;grid-template-columns:1.35fr 1.25fr .8fr;gap:6px}
.actions button,.summary button{min-height:40px;padding:5px;font-weight:600;font-size:13px;border-radius:9px}
.actions .chosen{background:#62e2c6;color:#062a28;border-color:transparent}
.summary{gap:12px;padding-top:16px;border-color:var(--edge)}
.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.stats div{padding:12px;background:#0b1e2d;color:#98b3c4;border-radius:9px;font-size:12px}
.stats b{display:block;font-size:20px;color:var(--sea);margin-top:4px}
.summary button{color:var(--sea)}
.stage .workspace>div:first-child{min-width:0}
@media(min-width:851px){
.focus.contour :deep(.demo-frame){height:100%;display:flex;flex-direction:column}
.focus.contour :deep(.demo-body){flex:1;min-height:0}
.focus .field.standalone{display:flex;flex-direction:column;height:100%}
.focus .standalone .workspace{align-self:stretch;grid-template-columns:minmax(0,1fr) clamp(310px,22vw,390px);position:static;flex:1;min-height:0;margin:0;align-content:stretch;align-items:stretch;grid-template-rows:100%;gap:16px}
.focus .standalone .workspace>div:first-child{display:flex;flex-direction:column;justify-content:center;min-height:0}
.focus .standalone :deep(.scene){flex:1;min-height:0;border:1px solid var(--edge);border-radius:16px}
.focus .standalone :deep(.viewer){height:100%}
.focus .standalone .info{display:flex;align-items:stretch;max-height:100%;overflow:auto}
.focus .standalone .map{max-width:100%;max-height:96%;width:auto;min-height:0}
.focus .standalone .toolbar{font-size:14px;margin-bottom:14px}
.focus :deep(.roam .atlas){min-height:calc(100dvh - 300px)}
}
@media(max-width:850px){
.stage :deep(.demo-head){padding:10px;gap:10px;position:relative}
.stage :deep(.demo-tools){width:100%;justify-content:flex-start;gap:6px}
.stage :deep(.demo-title){min-height:38px;font-size:14px}
.expand{position:absolute;right:10px;top:10px}
.field-nav{width:100%;display:grid;grid-template-columns:1.35fr 1fr 1fr}
.field-nav button{font-size:12px;min-height:40px;padding:4px;gap:2px}
.field-nav .q-icon,.stage .view-toggle{display:none}
.mobile-view{display:block;position:absolute;right:8px;bottom:10px;z-index:2;background:#071b2deb;min-height:38px}
.map-frame:has(.legend) .mobile-view{bottom:42px}
.focus .map-frame{scroll-margin-top:8px}
.stage .expand :deep(.q-icon){margin-right:3px}
.stage .expand{font-size:12px}
.stage .contour-panel label{font-size:13px}
.stage .field{padding:10px}
.stage .standalone .workspace{grid-template-columns:minmax(0,1fr);position:static}
.stage .workspace{gap:12px;margin:0}
.stage .standalone .info{padding:14px;gap:12px}
.stage :deep(.scene),.stage :deep(.viewer){height:clamp(275px,43dvh,440px)}
.focus :deep(.scene),.focus :deep(.viewer){height:clamp(300px,50dvh,570px)}
.stage :deep(.roam .viewer),.stage :deep(.roam .scene){height:100%}
.stage .toolbar{font-size:12px;gap:6px}
.stage .toolbar button,.stage .bands button,.stage :deep(.q-btn){min-height:38px}
.stage select{max-width:100%;font-size:16px}
}
.contour-panel select{background:#11283a;color:#c1ede6;border:1px solid #345363;padding:8px;border-radius:8px;max-width:60%}
</style>
