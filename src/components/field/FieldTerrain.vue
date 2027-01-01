<template>
  <div class="scene">
    <div ref="host" class="viewer"/>
    <canvas ref="overlay" class="contour-overlay" v-show="analysis"/>
    <div class="controls">
      <button @click="fit">恢复视角</button>
      <button class="layer-toggle" :aria-expanded="opened" @click="opened=!opened"><q-icon name="layers"/> 图层管理</button>
      <span>{{ actual? (raised?'基地地形':'平面底图'):'DEM 起伏 ×2' }}</span>
    </div>
    <div v-if="opened" class="layers" @click.stop>
      <header>图层管理<button aria-label="关闭图层" @click="opened=false">✕</button></header>
      <div v-if="!ready" class="notice">{{ connecting?'正在准备在线图层…':'正在初始化图层…' }}</div>
      <template v-else>
        <div class="sources">
          <button :class="{selected:options.real}" @click="retryLayers">在线图层</button>
          <button :class="{selected:!options.real}" @click="options.real=false">本地 DEM</button>
        </div>
        <template v-if="options.real">
          <template v-for="item in entries" :key="item.id">
            <small v-if="item.group">{{item.group}}</small>
            <label><input type="checkbox" :data-layer="item.id" v-model="options[item.id]" :disabled="states[item.id]==='缺少配置'"/>
              {{item.name}}<em>{{!options[item.id] && states[item.id]==='已加载'?'':states[item.id]}}</em>
            </label>
            <label v-if="item.id==='site' && options.site" class="alpha">透明度
              <input type="range" min="0" max="100" :value="100-options.opacity" @input="options.opacity=100-Number(($event.target as HTMLInputElement).value)"/>{{100-options.opacity}}%
            </label>
          </template>
        </template>
        <div v-else class="notice">本地高程网格 · 起伏放大两倍</div>
      </template>
    </div>
    <span v-if="status" class="state">{{status}}</span>
  </div>
</template>
<script setup lang="ts">
import { inject, reactive, onMounted, onBeforeUnmount, ref, watch, computed } from 'vue'
import {drawContours} from '@/lib/contours'
import { loadCesium } from '@/lib/monitor/cesium'
import { FIELD_LAYER_URLS } from '@/lib/fieldLayers'
const props=defineProps({analysis:Object,grid:Object, samples:Array, point:Object, pending:Object, texture:Object, cleared:Boolean, mode:String})
const emit=defineEmits(['pick','fallback','actual','move','ready','overview'])
const host=ref(null), status=ref('正在构建实习区高程网格…')
const options=inject<{real:boolean; opacity:number; site:boolean; dem:boolean; model:boolean; img:boolean; cva:boolean}>('fieldLayers')!
const entries=[
  {id:'img',name:'天地图影像',group:'影像数据'},
  {id:'cva',name:'天地图注记'},
  {id:'site',name:'坝上实习基地影像'},
  {id:'dem',name:'坝上实习基地地形',group:'地形数据'},
  {id:'model',name:'坝上实习基地模型',group:'模型图层'}
]
const opened=ref(false), connecting=ref(false), ready=ref(false)
const states=reactive<Record<string,string>>({}), urls: Record<string,string>={}
const layers: {dem?: import('cesium').CesiumTerrainProvider; model?: import('cesium').Cesium3DTileset; site?: import('cesium').ImageryLayer; cva?: import('cesium').ImageryLayer; img?: import('cesium').ImageryLayer}={}
const actual=computed(()=>ready.value && options.real)
const raised=computed(()=>actual.value && options.dem && states.dem==='已加载')
let ellipsoid,preview
let C,viewer,terrain,handler,route,dot,anchor,observer,disposed=false
const height=z=>actual.value?(raised.value||options.model?z:0):1531+(z-1531)*2
const overlay=ref(null)
let positions=new WeakMap()
watch(()=>props.analysis,()=>viewer?.scene.requestRender())
function renderOverlay(){
  if(!props.analysis||!overlay.value)return
  const el=overlay.value,w=el.clientWidth,h=el.clientHeight,d=Math.min(2,devicePixelRatio)
  if(!w||!h)return
  if(el.width!==Math.round(w*d))el.width=Math.round(w*d)
  if(el.height!==Math.round(h*d))el.height=Math.round(h*d)
  const ctx=el.getContext('2d')
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  drawContours(ctx,w,h,props.analysis,(p,elevation)=>{
    let pos=positions.get(p)
    if(!pos){
      const [x,y]=p, {lon,lat}=props.grid.at(x,y)
      const z=elevation??props.grid.z(x,y)
      pos=C.Cartesian3.fromDegrees(lon,lat,height(Number.isFinite(z)?z:1650))
      positions.set(p,pos)
    }
    return viewer.scene.cartesianToCanvasCoordinates(pos)
  })
}
function world(p,offset=0){
  return C.Cartesian3.fromDegrees(p.lon,p.lat,height(p.values[0])+offset)
}
// 在线图层地址直接内置（来自原项目 LayerConfig），不再依赖本地 1188 端口中转。
// 部署到 GitHub Pages 后同样可用。若某项地址缺省则标记「缺少配置」。
function connectBase(){
  if(connecting.value||ready.value)return
  connecting.value=true
  try{
    for(const {id} of entries){
      urls[id]=FIELD_LAYER_URLS[id]||''
      if(!urls[id])states[id]='缺少配置'
    }
    if(disposed)return
    ellipsoid=new C.EllipsoidTerrainProvider()
    if (!navigator.onLine) options.real=false
    ready.value=true
    applyLayers()
  }catch{ /* Keep the local mesh when Cesium terrain is unavailable. */ }
  finally{connecting.value=false}
}
function retryLayers(){
  for(const {id} of entries) if(states[id]==='加载失败') options[id]=true
  options.real=true
}
function offline(){ options.real=false }
onMounted(()=>window.addEventListener('offline',offline))
onBeforeUnmount(()=>window.removeEventListener('offline',offline))
async function loadLayer(id){
  if(!urls[id]||layers[id]||states[id]==='加载中')return
  states[id]='加载中'
  try{
    let source
    if(id==='dem')source=await C.CesiumTerrainProvider.fromUrl(urls.dem+'/')
    else if(id==='model')source=await C.Cesium3DTileset.fromUrl(urls.model,{maximumScreenSpaceError:12,cacheBytes:128*1024*1024})
    else if(id==='site')source=await C.TileMapServiceImageryProvider.fromUrl(urls.site+'/')
    else source=new C.UrlTemplateImageryProvider({
      url:urls[id],subdomains:['0','1','2','3','4','5','6','7'],maximumLevel:18
    })
    if(disposed){source.destroy?.();return}
    if(id==='model')layers.model=viewer.scene.primitives.add(source)
    else if(id==='dem')layers.dem=source
    else {
      layers[id]=viewer.imageryLayers.addImageryProvider(source,
        id==='img'?0:id==='site'&&layers.cva?viewer.imageryLayers.indexOf(layers.cva):viewer.imageryLayers.length)
      source.errorEvent.addEventListener(()=>{if(!disposed)states[id]='瓦片异常'})
    }
    states[id]='已加载'
    applyLayers()
  }catch{
    if(!disposed) {
      states[id]='加载失败'
      options[id]=false
      if (states.site==='加载失败' && states.dem==='加载失败' && !options.model) offline()
    }
  }
}
function applyLayers(){
  if(!ready.value||disposed)return
  const active=actual.value
  for(const {id} of entries){
    if(active && options[id] && !layers[id])loadLayer(id)
  }
  for(const id of ['img','site','cva']){
    if(!layers[id])continue
    layers[id].show=active && options[id]
  }
  if(layers.site)layers.site.alpha=options.opacity/100
  if(layers.model)layers.model.show=active && options.model
  const target=raised.value?layers.dem:ellipsoid
  if(viewer.terrainProvider!==target)viewer.terrainProvider=target
  viewer.scene.globe.show=active
  terrain.show=!active
  positions=new WeakMap()
  emit('actual',active,active&&!raised.value&&!options.model)
  updateRoute()
  viewer.scene.requestRender()
}
watch(options,applyLayers)
function fit(){
  if(props.mode==='roam'){emit('overview');return}
  if(!viewer)return
  const g=props.grid, center=g.at((g.w-1)/2,(g.h-1)/2)
  const target=C.Cartesian3.fromDegrees(center.lon,center.lat,1750)
  const ratio=host.value.clientWidth/Math.max(1,host.value.clientHeight)
  viewer.camera.lookAt(target,new C.HeadingPitchRange(0,-1.08,Math.max(5700,4400*ratio,4900/ratio)))
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY)
  viewer.scene.requestRender()
}
function buildMesh(){
  const {w,h,at,z}=props.grid
  const xyz=new Float64Array(w*h*3), uv=new Float32Array(w*h*2), triangles=[]
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=y*w+x,p=at(x,y),v=z(x,y)
    C.Cartesian3.pack(C.Cartesian3.fromDegrees(p.lon,p.lat,height(v||1531)),xyz,i*3)
    uv[i*2]=(x+.5)/w;uv[i*2+1]=1-(y+.5)/h
    if(x&&y&&[v,z(x-1,y),z(x,y-1),z(x-1,y-1)].every(Number.isFinite))
      triangles.push(i-w-1,i-1,i,i-w-1,i,i-w)
  }
  const geometry=new C.Geometry({
    attributes:{
      position:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.DOUBLE,componentsPerAttribute:3,values:xyz}),
      st:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:2,values:uv})
    },indices:new Uint16Array(triangles),primitiveType:C.PrimitiveType.TRIANGLES,
    boundingSphere:C.BoundingSphere.fromVertices(xyz)
  })
  C.GeometryPipeline.computeNormal(geometry)
  terrain=viewer.scene.primitives.add(new C.Primitive({
    geometryInstances:new C.GeometryInstance({geometry,id:'field-dem'}),
    appearance:new C.MaterialAppearance({flat:true,translucent:false,
      material:C.Material.fromType('Image',{image:props.texture})}),
    asynchronous:false
  }))
}
function updateRoute(){
  if(props.mode==='roam')return
  route.polyline.clampToGround=actual.value
  route.polyline.arcType=actual.value?C.ArcType.GEODESIC:C.ArcType.NONE
  route.polyline.positions=props.samples.map(p=>world(p,8))
  route.show=!props.cleared
  updateMarker()
}
function updateMarker(){
  if(props.mode==='roam')return
  dot.position=world(props.point,14)
  dot.show=!props.cleared
  anchor.show=Boolean(props.pending)
  if(!props.pending)preview.show=false
  if(props.pending)anchor.position=world(props.grid.sample(props.pending.x,props.pending.y),14)
  viewer.scene.requestRender()
}
watch(()=>props.texture,texture=>{
  if(!terrain)return
  terrain.appearance.material.uniforms.image=texture
  viewer.scene.requestRender()
})
watch(()=>[props.samples,props.cleared],()=>{if(route)updateRoute()})
watch(()=>[props.point,props.pending],()=>{if(dot)updateMarker()})
onMounted(async()=>{
  try{
    C=await loadCesium()
    if(disposed)return
    viewer=new C.Viewer(host.value,{
      creditContainer:document.createElement("div"),
      baseLayer:false,animation:false,timeline:false,baseLayerPicker:false,geocoder:false,
      homeButton:false,sceneModePicker:false,navigationHelpButton:false,fullscreenButton:false,
      infoBox:false,selectionIndicator:false,skyBox:false,skyAtmosphere:false,scene3DOnly:true,
      requestRenderMode:true,maximumRenderTimeChange:Infinity,msaaSamples:1
    })
    const scene=viewer.scene
    scene.globe.show=false
    scene.globe.baseColor=C.Color.fromCssColorString('#142e3c')
    scene.globe.showGroundAtmosphere=false
    scene.backgroundColor=C.Color.fromCssColorString('#081723')
    if(scene.sun)scene.sun.show=false; if(scene.moon)scene.moon.show=false
    scene.renderError.addEventListener(()=>emit('fallback'))
    buildMesh()
    scene.postRender.addEventListener(renderOverlay)
    route=viewer.entities.add({polyline:{positions:[],width:4,arcType:C.ArcType.NONE,
      material:new C.PolylineOutlineMaterialProperty({color:C.Color.AQUAMARINE,outlineColor:C.Color.BLACK,outlineWidth:2})}})
    const marker=color=>viewer.entities.add({point:{pixelSize:12,color,outlineWidth:2,outlineColor:C.Color.WHITE,disableDepthTestDistance:Infinity}})
    dot=marker(C.Color.ORANGE);anchor=marker(C.Color.CYAN)
    preview=viewer.entities.add({show:false,polyline:{positions:[],width:3,material:new C.PolylineDashMaterialProperty({color:C.Color.YELLOW})}})
    updateRoute()
    handler=new C.ScreenSpaceEventHandler(scene.canvas)
    function pickPixel(position,event){
      if(!scene.pickPositionSupported)return
      const hit=scene.pickPosition(position) || (actual.value && scene.globe.pick(viewer.camera.getPickRay(position),scene))
      if(!hit)return
      const geo=C.Cartographic.fromCartesian(hit)
      const p=props.grid.pixel(C.Math.toDegrees(geo.longitude),C.Math.toDegrees(geo.latitude))
      if(p.x>=0&&p.y>=0&&p.x<props.grid.w-1&&p.y<props.grid.h-1)emit(event,p)
    }
    handler.setInputAction(({endPosition})=>{
      if(props.analysis?.first)return pickPixel(endPosition,'move')
      if(!props.pending||!scene.pickPositionSupported)return
      const hit=scene.pickPosition(endPosition)
      preview.show=Boolean(hit)
      if(hit){
        preview.polyline.positions=[anchor.position.getValue(viewer.clock.currentTime),hit]
        preview.polyline.clampToGround=actual.value
      }
      scene.requestRender()
    },C.ScreenSpaceEventType.MOUSE_MOVE)
    handler.setInputAction(({position})=>pickPixel(position,'pick'),C.ScreenSpaceEventType.LEFT_CLICK)
    observer=new ResizeObserver(()=>{viewer.resize();if(props.mode!=="roam")fit();scene.requestRender()})
    observer.observe(host.value)
    if(props.mode==='roam')emit('ready',viewer,C)
    fit()
    status.value=''
    connectBase()
  }catch(e){console.warn('Cesium terrain',e);emit('fallback')}
})
onBeforeUnmount(()=>{disposed=true;emit("actual",false);observer?.disconnect();handler?.destroy();viewer?.destroy()})
</script>
<style scoped>
.contour-overlay{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.scene,.viewer{position:relative;height:425px;overflow:hidden;border-radius:10px}
.controls,.state{position:absolute;top:12px;left:12px;background:#061624cc;color:#deedf9;padding:6px 8px;border-radius:6px;font-size:11px}
button{background:transparent;border:0;color:#52e6cf;cursor:pointer;margin-right:8px}
.state{top:50%}
.controls{z-index:4}
.layer-toggle{font-weight:600}
.layers{position:absolute;z-index:5;top:57px;left:12px;width:min(278px,calc(100% - 24px));max-height:calc(100% - 68px);overflow:auto;overscroll-behavior:contain;padding:12px 14px;color:#e1edf6;background:#071928f5;border:1px solid #38546a;border-radius:12px;box-shadow:0 12px 32px #0005;font-size:13px}
.layers header,.layers label,.sources{display:flex;align-items:center;gap:8px}
.layers header{justify-content:space-between;font-size:15px;font-weight:600}
.layers small{display:block;margin:9px 0 2px;color:#8fb0c8;font-size:11px}
.layers label{min-height:32px;cursor:pointer}
.layers input{accent-color:#53dfc6;margin:0}
.layers input[type=checkbox]{width:16px;height:16px}
.layers em{margin-left:auto;font-style:normal;color:#83ccbe;font-size:10px}
.layers input:not(:checked)~em{color:#adbfcc}
.layers .alpha{font-size:12px;color:#adbfcc}
.alpha input{min-width:0;flex:1}
.sources{margin-top:8px}
.sources button{flex:1;padding:6px;margin:0;border-radius:6px;background:#152f43}
.sources .selected{background:#61dfc4;color:#032c28}
.notice{line-height:1.8;margin-top:8px}
@media(max-width:850px){
.layers{top:6px;left:6px;max-height:calc(100% - 12px)}
.layers label{min-height:40px}
.controls{display:flex;align-items:center;gap:3px;max-width:calc(100% - 12px);flex-wrap:wrap;top:6px;left:6px;padding:4px}
.controls span{display:none}
.controls button{min-height:34px;font-size:12px;margin:0;padding:4px}
}
</style>
