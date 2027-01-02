<template>
<section class="bench">
  <header><b>千万级矢量瓦片</b><span>{{status}}</span>
    <button @click="reset" :disabled="running">全区</button>
    <button @click="detail" :disabled="running">原始点</button>
    <button class="run" @click="run" :disabled="!ready||running">{{running?'压测中…':'运行 12 秒压测'}}</button>
  </header>
  <div class="stage">
    <div ref="host" class="view"/>
    <div class="legend">低密度 <i/> 高密度</div>
    <div class="tip">{{picked || '点击聚合点放大 · 点击原始点查看编号'}}</div>
  </div>
  <div class="stats">
    <div v-for="(value,label) in metrics" :key="label">{{label}}<strong>{{value}}</strong></div>
  </div>
  <footer>{{report}}<br/>本地合成数据 · Z14 起为原始点。累计量包含重新请求，视口统计在地图静止后更新。</footer>
</section>
</template>
<script setup lang="ts">
import {ref,onMounted,onBeforeUnmount,computed,watch} from 'vue'
import * as ml from '@/lib/maplibre'
import {param} from '@/lib/lab'
const host=ref<HTMLElement>(),status=ref('建立空间索引…'),picked=ref(''),ready=ref(false),running=ref(false)
const radius=param('radius',2),opacity=param('opacity',.8)
const tiles=ref(0),bytes=ref(0),visible=ref(0),zoom=ref(0),fps=ref('—')
const report=ref('固定路线经过全区、点级放大、横移和回程。帧率只统计测试期间的地图渲染事件。')
const metrics=computed(()=>({'层级':zoom.value.toFixed(1),'视口要素':visible.value.toLocaleString(),'累计瓦片':tiles.value,'累计 MVT':(bytes.value/1048576).toFixed(2)+' MB','渲染 FPS':fps.value}))
const ll=(x:number,y:number)=>new ml.MercatorCoordinate((13470+x)/16384,(6195+y)/16384).toLngLat()
const bounds=new ml.LngLatBounds(ll(0,25),ll(40,0))
const scheme='sites'+Math.random().toString(36).slice(2)
let map:ml.Map,worker:Worker,seq=0,disposed=false,loaded=false
const pending=new Map<number,{resolve:Function;reject:Function}>()
function reset(){map.fitBounds(bounds,{padding:25,duration:600});picked.value=''}
function detail(){map.easeTo({center:ll(20,12),zoom:14.2,duration:750})}
function size(){return ['step',['zoom'],3,12,4,14,radius.value] as any}
watch([radius,opacity],()=>{
  if(!loaded)return
  map.setPaintProperty('sites','circle-radius',size())
  map.setPaintProperty('sites','circle-opacity',opacity.value)
})
function run(){
  running.value=true
  picked.value=''
  map.stop()
  map.fitBounds(bounds,{padding:25,animate:false})
  const home=map.getZoom(),times:number[]=[]
  const start=performance.now()
  let last=start
  function record(){
    const now=performance.now()
    times.push(now-last)
    last=now
    fps.value=(times.length*1000/(now-start)).toFixed(1)
  }
  map.on('render',record)
  function tick(now:number){
    if(disposed)return
    const t=Math.min(1,(now-start)/12000)
    const k=Math.min(1,t*3,(1-t)*3)
    map.jumpTo({center:ll(20+6*Math.sin(t*Math.PI*2),12.5+2*Math.sin(t*Math.PI*4)),zoom:home+(14.3-home)*k})
    if(t<1){requestAnimationFrame(tick);return}
    map.off('render',record)
    running.value=false
    times.sort((a,b)=>a-b)
    const slow=times.filter(d=>d>50).length
    report.value='P95 帧间隔 '+(times[Math.floor(times.length*.95)]||0).toFixed(1)+' ms · 超过 50 ms 占比 '+(100*slow/Math.max(1,times.length)).toFixed(1)+'% · '+times.length+' 帧'
  }
  requestAnimationFrame(tick)
}
onMounted(()=>{
  worker=new Worker(new URL('../lib/mvt.worker.ts',import.meta.url),{type:'module'})
  worker.onerror=()=>{status.value='瓦片线程异常';for(const p of pending.values())p.reject(Error(status.value));pending.clear()}
  worker.onmessage=({data})=>{
    if(data.ready){status.value=data.count.toLocaleString()+' 个模拟点 · 索引 '+Math.round(data.ms)+' ms';return}
    const p=pending.get(data.id)
    if(!p)return
    pending.delete(data.id)
    tiles.value++;bytes.value+=data.buffer.byteLength
    p.resolve({data:data.buffer})
  }
  ml.addProtocol(scheme,({url},controller)=>new Promise((resolve,reject)=>{
    const [z,x,y]=url.split('/').slice(-3).map(Number)
    const id=++seq
    pending.set(id,{resolve,reject})
    controller.signal.addEventListener('abort',()=>{pending.delete(id);reject(controller.signal.reason)},{once:true})
    worker.postMessage({id,z,x,y})
  }))
  map=new ml.Map({container:host.value,bounds,fitBoundsOptions:{padding:25},minZoom:7,maxZoom:18,
    attributionControl:false,renderWorldCopies:false,maxTileCacheSize:72,
    style:{version:8,sources:{sites:{type:'vector',tiles:[scheme+'://local/{z}/{x}/{y}'],bounds:bounds.toArray().flat() as [number,number,number,number],maxzoom:14,minzoom:7}},
    layers:[{id:'bg',type:'background',paint:{'background-color':'#071523'}},
      {id:'sites',type:'circle',source:'sites','source-layer':'sites',paint:{
        'circle-radius':size(),'circle-opacity':opacity.value,
        'circle-color':['interpolate',['linear'],['get','d'],0,'#193867',5,'#2362ac',10,'#27caca',20,'#91ffde',36,'#ffd675',65,'#ff7060']
      }}]}})
  map.addControl(new ml.NavigationControl({showCompass:false}))
  map.on('load',()=>{loaded=true})
  map.on('move',()=>zoom.value=map.getZoom())
  map.on('idle',()=>{
    zoom.value=map.getZoom()
    visible.value=map.queryRenderedFeatures({layers:['sites']}).length
    ready.value=tiles.value>0
  })
  map.on('click','sites',e=>{
    if(running.value)return
    const f=e.features[0]
    picked.value=f.id?'模拟点 #'+f.id:'聚合 '+f.properties.n+' 个点'
    if(!f.id)map.easeTo({center:e.lngLat,zoom:Math.min(14,map.getZoom()+2)})
  })
})
onBeforeUnmount(()=>{
  disposed=true
  map?.remove()
  ml.removeProtocol(scheme)
  worker?.terminate()
  pending.clear()
})
</script>
<style scoped>
.bench{background:#0e2032;color:#c0d6e6;border-radius:16px;overflow:hidden;font-size:13px}
header,.stats{display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:14px}
header b{font-size:17px;color:white}header span{margin-right:auto;color:#7de3d6}
button{background:#1b344b;color:inherit;border:0;border-radius:8px;padding:9px;cursor:pointer}
.run{background:#57e4cd;color:#092337;font-weight:bold}button:disabled{opacity:.6}
.stage{position:relative}.view{height:clamp(340px,53vh,660px)}
.legend,.tip{position:absolute;left:10px;pointer-events:none;padding:6px 10px;background:#081829de;border-radius:7px;font-size:11px}
.legend{top:10px}.tip{bottom:10px}i{display:inline-block;width:88px;height:7px;background:linear-gradient(90deg,#2362ac,#27caca,#91ffde,#ffd675,#ff7060);border-radius:8px}
.stats div{flex:1;min-width:86px}strong{display:block;font:600 19px monospace;color:#72ebdd;margin-top:4px}
footer{padding:0 14px 15px;line-height:1.8;color:#9eb8cd}
</style>
