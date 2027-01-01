<template>
  <section class="roam">
    <div class="atlas" @click="choosePin">
      <FieldTerrain v-if="!flat" :grid="grid" :texture="texture" mode="roam" cleared
        @ready="ready" @actual="changeBase" @fallback="fallback" @overview="overview"/>
      <canvas ref="overlay" :class="{flat}" aria-label="路线与站点"/>
      <div v-if="track" class="flag"><i/> {{ following?'跟随视角':'路线全览' }} · {{ (track.total/1000).toFixed(2) }} km</div>
      <div v-if="track && playing" class="live">{{Math.round(100*metres/track.total)}}% · {{speed}} m/s</div>
      <div v-if="!track" class="loading">{{error||'读取实习轨迹…'}}<button v-if="error" @click="load">重试</button></div>
    </div>
    <aside>
      <div class="tabs">
        <button v-for="(title,k) in {S:'土壤实习',P:'植物实习'}" :key="k" :class="{active:subject===k}" @click="subject=k">
          <q-icon :name="k==='S'?'terrain':'eco'"/> {{title}}
        </button>
      </div>
      <div class="tabs days">
        <button v-for="(title,i) in ['第一天','第二天','第三天']" :key="title" :class="{active:day===i+1}" @click="day=i+1">{{title}}</button>
      </div>
      <template v-if="track">
        <div class="caption">沿途站点 · {{track.stations.length-1}} 个观察点</div>
        <div class="stations">
          <button v-for="(s,i) in track.stations" :key="s.name" :class="{active:i===current.station,passed:i<current.station}" @click="jump(s.metres)">{{s.name}}</button>
        </div>
        <div class="detail">
          <b>{{stop.name}}</b> · {{Math.round(stop.metres)}} m
          <p>{{stop.note || (current.station===0?'从实习基地出发，点击站点或拖动下方高程图定位。':'沿线观察点 · '+stop.coord[0].toFixed(5)+'° E，'+stop.coord[1].toFixed(5)+'° N')}}</p>
          <div class="rail"><i :style="{width:100*metres/track.total+'%'}"/></div>
          <span v-if="next">下一站 {{next.name}} · 还有 {{Math.ceil(next.metres-metres)}} m</span>
          <span v-else>{{metres>=track.total?'本日路线已完成':'即将抵达终点'}}</span>
        </div>
        <div class="tabs">
          <button :class="{active:!following}" @click="overview">轨迹展示</button>
          <button v-if="!flat" :class="{active:following}" @click="follow">动态漫游</button>
        </div>
      </template>
    </aside>
    <footer v-if="track">
      <div class="readout">
        <button class="play" @click="toggle"><q-icon :name="playing?'pause':'play_arrow'"/> {{playing?'暂停':metres>0&&metres<track.total?'继续':'播放'}}</button>
        <button aria-label="停止并返回起点" @click="jump(0)"><q-icon name="restart_alt"/></button>
        <b>{{Math.round(metres)}} / {{Math.round(track.total)}} m</b>
        <span>海拔 {{current.coord[2].toFixed(1)}} m</span>
        <span class="scale">拖动高程图定位 ·  {{Math.floor(track.low)}} – {{Math.ceil(track.high)}} m</span>
        <select v-model.number="speed" aria-label="播放速度"><option v-for="v in [5,15,30,60]" :key="v" :value="v">{{v}} m/s</option></select>
      </div>
      <div class="strip">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
          <defs><linearGradient id="ridge" x2="0" y2="1"><stop stop-color="#29ccb5" stop-opacity=".52"/><stop offset="1" stop-color="#29ccb5" stop-opacity=".03"/></linearGradient></defs>
          <polygon :points="'0,100 '+track.line+' 1000,100'" fill="url(#ridge)"/>
          <polyline :points="track.line" fill="none" stroke="#57d7c5" stroke-width="2" vector-effect="non-scaling-stroke"/>
          <line v-for="s in track.stations" :key="s.name" :x1="1000*s.metres/track.total" :x2="1000*s.metres/track.total" y1="0" y2="100" stroke="#ffffff42" stroke-dasharray="3 4"/>
        </svg>
        <div class="cursor" :style="{left:100*metres/track.total+'%'}"/>
        <input type="range" aria-label="沿高程图定位" min="0" :max="track.total" step="any" :value="metres" @input="jump(+($event.target as HTMLInputElement).value)"/>
      </div>
    </footer>
  </section>
</template>
<script setup lang="ts">
import { ref,shallowRef,computed,watch,onBeforeUnmount,onMounted } from 'vue'
import FieldTerrain from './FieldTerrain.vue'
import {itinerary} from '@/lib/itinerary'
import {param} from '@/lib/lab'
const props=defineProps({grid:Object,texture:Object})
const subject=param('subject','S'),day=param('day',1),speed=param('speed',15)
const track=shallowRef(null), metres=ref(0), playing=ref(false),following=ref(false),overlay=ref(null)
const error=ref(''),flat=ref(false)
const current=computed(()=>track.value.locate(metres.value))
const stop=computed(()=>track.value.stations[current.value.station])
const next=computed(()=>track.value.stations[current.value.station+1])
let hits=[]
let level=false,viewer,C,actual=false,positions=[],pins=[],cancel,frame,last,detach,resize
async function load(){
  cancelAnimationFrame(frame)
  cancel?.abort()
  const ctrl=cancel=new AbortController()
  playing.value=false;following.value=false;metres.value=0;track.value=null;error.value=''
  try{
    const url=new URL('field/routes/'+subject.value+day.value+'.json',document.baseURI)
    const data=await (await fetch(url,{signal:ctrl.signal})).json()
    if(ctrl.signal.aborted)return
    track.value=itinerary(data)
    prepare()
    overview()
  }catch(e){if(!ctrl.signal.aborted)error.value='路线读取失败'}
}
watch([subject,day],load,{immediate:true})
function ready(v,c){
  viewer=v;C=c
  detach=viewer.scene.postRender.addEventListener(draw)
  prepare();overview()
}
function fallback(){detach?.();viewer=null;flat.value=true;following.value=false;requestAnimationFrame(draw)}
function changeBase(active,flatBase=false){actual=active;level=flatBase;prepare();refresh()}
function world([lon,lat,z]){
  if(!actual){
    const p=props.grid.pixel(lon,lat)
    const h=props.grid.z(Math.round(p.x),Math.round(p.y))
    z=1531+2*((Number.isFinite(h)?h:z)-1531)
  }
  return C.Cartesian3.fromDegrees(lon,lat,level?3:z+3)
}
function prepare(){
  if(!track.value||!viewer)return
  positions=track.value.coords.map(world)
  pins=track.value.stations.map(s=>world(s.coord))
}
function aim(target,range,pitch){
  viewer.camera.lookAt(target,new C.HeadingPitchRange(0,pitch,range))
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY)
}
function overview(){
  following.value=false
  if(viewer && positions.length){
    const sphere=C.BoundingSphere.fromPoints(positions)
    const ratio=viewer.canvas.clientWidth/viewer.canvas.clientHeight
    aim(sphere.center,sphere.radius*2.45*Math.max(1,ratio,1/ratio),-1.25)
  }
  refresh()
}
function follow(){following.value=true;refresh();if(!playing.value)toggle()}
function refresh(){
  if(!track.value)return
  if(viewer && !viewer.isDestroyed()){
    if(following.value)aim(world(current.value.coord),520,-.92)
    viewer.scene.requestRender()
  }else if(flat.value)draw()
}
function jump(m){playing.value=false;metres.value=m;refresh()}
function choosePin(event){
  if(!track.value || event.target.closest('button,.layers'))return
  const rect=overlay.value.getBoundingClientRect()
  const hit=hits.find(b=>Math.abs(event.clientX-rect.left-b.x)<=b.size/2 && Math.abs(event.clientY-rect.top-b.y)<12)
  if(hit)jump(hit.metres)
}
function tick(t){
  if(!playing.value)return
  metres.value=Math.min(track.value.total,metres.value+speed.value*Math.min(.15,(t-last)/1000))
  last=t;refresh()
  if(metres.value>=track.value.total)playing.value=false
  else frame=requestAnimationFrame(tick)
}
function toggle(){
  cancelAnimationFrame(frame)
  playing.value=!playing.value
  if(!playing.value)return
  if(metres.value>=track.value.total)metres.value=0
  last=performance.now();frame=requestAnimationFrame(tick)
}
function draw(){
  const el=overlay.value,r=track.value
  if(!el||!r||(!viewer&&!flat.value))return
  const w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio,2)
  if(!w||!h)return
  if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
    el.width=Math.round(w*d);el.height=Math.round(h*d)
  }
  const ctx=el.getContext('2d')
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  const g=props.grid
  if(flat.value)ctx.drawImage(props.texture,0,0,w,h)
  function project(v,p){
    if(viewer)return viewer.scene.cartesianToCanvasCoordinates(v)
    const xy=g.pixel(p[0],p[1])
    return {x:xy.x*w/g.w,y:xy.y*h/g.h}
  }
  const here=current.value
  const cursor=project(viewer&&world(here.coord),here.coord)
  ctx.lineCap='round';ctx.lineJoin='round'
  ctx.beginPath()
  for(let i=0;i<r.coords.length;i++){
    const p=project(positions[i],r.coords[i])
    if(!p)continue
    ctx.lineTo(p.x,p.y)
    if(i===here.index&&cursor){
      ctx.lineTo(cursor.x,cursor.y)
      stroke('#082f32',7);stroke('#3ff2c1',4)
      ctx.beginPath();ctx.moveTo(cursor.x,cursor.y)
    }
  }
  function stroke(color,size){ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()}
  stroke('#092336cc',6);stroke('#ffcf6a',3)
  const used=[];hits=[]
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px sans-serif'
  const order=r.stations.map((_,i)=>i)
  order.unshift(...order.splice(here.station,1))
  for(const i of order){
    const s=r.stations[i],p=project(pins[i],s.coord)
    if(!p||p.x<0||p.y<0||p.x>w||p.y>h)continue
    const active=i===here.station
    hits.push({x:p.x,y:p.y,size:12,metres:s.metres})
    ctx.fillStyle=active?'#4bf4cf':'#fff'
    ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();stroke('#0b2133',1.5)
    const size=ctx.measureText(s.name).width+16
    for(const [dx,dy] of [[0,-24],[0,24],[48,-12],[-48,12],[48,18],[-48,-18],[0,-51],[0,51],[65,42],[-65,42],[80,-28],[-80,-28]]){
      const x=p.x+dx,y=p.y+dy
      if(x<size/2||x>w-size/2||y<52||y>h-17||used.some(b=>Math.abs(x-b.x)<(size+b.size)/2+4&&Math.abs(y-b.y)<25))continue
      used.push({x,y,size});hits.push({x,y,size,metres:s.metres})
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x,y);stroke('#c6fff3aa',1)
      ctx.fillStyle=active?'#54efd0':'#062438ed'
      ctx.beginPath();ctx.roundRect(x-size/2,y-11,size,22,5);ctx.fill()
      ctx.fillStyle=active?'#083331':'#fff';ctx.fillText(s.name,x,y)
      break
    }
  }
  if(cursor){
    ctx.beginPath();ctx.arc(cursor.x,cursor.y,8,0,2*Math.PI)
    ctx.fillStyle='#0d887e';ctx.fill();stroke('#fff',3)
  }
}
onMounted(()=>{
  resize=new ResizeObserver(()=>{if(following.value)refresh();else overview()})
  resize.observe(overlay.value)
})
onBeforeUnmount(()=>{cancel.abort();cancelAnimationFrame(frame);detach?.();resize.disconnect();viewer=null})
</script>
<style scoped>
.roam{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:12px;background:#0a1723;padding:14px;font-size:13px;color:#cee0ed}
.atlas,aside,footer{border:1px solid #294355;border-radius:12px;overflow:hidden}
.atlas{position:relative;min-height:425px;background:#112739}
.atlas :deep(.controls){z-index:1}
.atlas :deep(.scene),.atlas :deep(.viewer){height:100%}
canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.flag,.loading{position:absolute;bottom:28px;left:14px;padding:7px 12px;background:#061929dc;border-radius:7px}
.flag i{display:inline-block;background:#53e3c3;border-radius:50%;width:7px;height:7px;margin-right:6px}
aside,footer{padding:14px;background:linear-gradient(130deg,#142c3b,#0e1e30)}
aside{display:flex;flex-direction:column;gap:12px}
button,select{cursor:pointer;background:#162f42;border:1px solid #315067;border-radius:7px;padding:7px 9px;color:inherit}
button:hover,button.passed{color:#66efd0;border-color:#328578}
button.active,.play{color:#062c2b;background:#62e2c6;border-color:#62e2c6;font-weight:700}
.tabs,.stations,.readout{display:flex;gap:6px}
.tabs button{flex:1}
.days .active{background:#4a3922;color:#ffda92;border-color:#946f31}
.live{position:absolute;right:12px;bottom:28px;background:#092331da;color:#5ff1cc;padding:7px 12px;border-radius:7px}
.rail{background:#345067;height:3px;border-radius:3px;margin:12px 0}
.rail i{display:block;background:#62e2c6;height:100%}
.caption,.scale{color:#94afc2;font-size:12px}
.stations,.readout{flex-wrap:wrap}
.stations button{font-size:12px;padding:5px 8px}
.detail{flex:1;line-height:1.6;border-top:1px solid #31485c;padding-top:12px}
.detail b,.readout b{color:#65ebca}
.detail p{margin:5px 0;font-size:12px}
.detail span{color:#efc77f;font-size:12px}
footer{grid-column:1/-1}
.readout{align-items:center;gap:12px}
select{margin-left:auto}
.strip{position:relative;height:88px;margin-top:10px;background:repeating-linear-gradient(0deg,#36516466 0 1px,transparent 1px 22px)}
.strip svg,.strip input{position:absolute;width:100%;height:100%;margin:0;inset:0}
.strip input{opacity:0;cursor:ew-resize}
.strip:focus-within{outline:1px solid #63e1ca}
.cursor{position:absolute;top:0;bottom:0;width:2px;background:#ffcd77}
@media(max-width:850px){.roam{grid-template-columns:1fr}.atlas{min-height:310px;height:42vh}.scale{display:none}.readout{gap:6px}.roam{padding:8px}}
</style>
