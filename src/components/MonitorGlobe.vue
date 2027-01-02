<template>
  <section class="globe">
    <div class="row items-center q-gutter-xs q-mb-sm">
      <q-btn-toggle :model-value="mode" :disable="!ready || moving" dense unelevated toggle-color="primary"
        :options="[{ label: '2D', value: '2d' }, { label: '3D', value: '3d' }]" @update:model-value="switchView" />
      <q-btn dense flat no-caps icon="public" label="全球" :disable="!ready" @click="world" />
      <q-btn dense flat icon="center_focus_strong" label="定位" :disable="!ready" @click="locate" />
      <q-btn v-if="mode === '3d'" dense flat icon="terrain" label="倾斜" :disable="!ready" @click="tilt" />
      <q-btn dense flat icon="straighten" label="测距" :disable="!ready" :color="measuring ? 'primary' : undefined"
        @click="measuring = !measuring" />
      <q-btn dense flat :icon="scanning?'pause':'compare'" :label="scanning?'停止扫查':'自动扫查'" :disable="!ready"
        @click="toggleScan" />
      <q-btn dense flat icon="layers" label="图层">
        <q-menu>
          <div class="q-pa-md column" style="width: 236px">
            <q-toggle v-model="online" :disable="custom" label="ArcGIS 在线卫星底图" />
            <q-toggle v-model="labels" label="地块标注" />
            <q-toggle v-model="buildings" label="进度柱 · 3D" :disable="mode !== '3d'" />
            <span class="q-mt-md">亮度 {{ brightness }}%</span>
            <q-slider v-model="brightness" :min="40" :max="180" label aria-label="亮度" />
            <span>对比度 {{ contrast }}%</span>
            <q-slider v-model="contrast" :min="40" :max="180" label />
            <span>透明度 {{ opacity }}%</span>
            <q-slider v-model="opacity" :min="0" :max="100" />
          </div>
        </q-menu>
      </q-btn>
    </div>
    <div class="map-wrap" ref="wrap" :data-mode="mode" :data-ready="ready">
      <div class="viewport" ref="host" />
      <div class="viewport" ref="overlay" :style="{pointerEvents:'none',clipPath:'inset(0 0 0 '+(scanning?scanPosition:split)+'%)'}"/>
      <div v-if="!ready" class="loading"><q-spinner-orbit size="40px" />正在加载工程影像</div>
      <template v-else>
        <span v-if="custom || single < 0" class="stamp left">{{ custom ? '影像 A' : periods[previous].date }}</span>
        <span v-if="custom || single < 0" class="stamp right">{{ custom ? '影像 B' : periods[current].date }}</span>
        <div v-if="custom || single < 0" class="divider" :style="{left: (scanning ? scanPosition : split) + '%'}"
          @pointerdown="dragStart" @pointermove="drag" role="presentation">
          <q-icon name="unfold_more" size="23px" />
        </div>
        <span class="readout">{{ measuring ? distance || '请选择测距起点' : position || 'WGS84 · 点击地图拾取坐标' }}</span>
      </template>
    </div>
    <div v-if="ready && !custom" class="dates">
      <button v-for="(period,i) in periods" :key="period.date" :class="{chosen: single === i}"
        @click="single = Number(i)">{{ period.date }}</button>
      <button :class="{chosen: single < 0}" @click="single = -1">卷帘</button>
    </div>
    <div class="row justify-between items-center q-mt-xs text-caption dim">
      <span>{{ online ? 'ArcGIS World Imagery' : 'Natural Earth' }} · {{ custom ? '本地 GeoTIFF' : '四期 GeoTIFF' }}</span>
      <span>MapLibre GL {{ version }}</span>
    </div>
    <div class="row q-gutter-xs q-mt-xs">
      <q-btn v-for="plot in project.plots" :key="plot.id" class="plot-hit" dense no-caps :outline="selected !== plot.id"
        :color="selected === plot.id ? 'primary' : 'grey-7'" :label="plot.id" :disable="custom"
        @click="emit('pick', plot.id)" />
    </div>
    <q-expansion-item dense icon="upload_file" label="本地双期 GeoTIFF 对比" class="q-mt-sm">
      <div class="q-pa-sm text-caption">
        依次选择两期覆盖同一区域的正北向 WGS84 影像，限 8 位 RGB，每幅不超过 4096 × 4096。文件仅在浏览器解码。
        <div class="row items-center q-gutter-sm q-mt-xs">
          <q-btn v-for="(f,i) in files" :key="i" dense outline no-caps
            :label="(i ? 'B' : 'A') + ' · ' + (f?.name || '选择文件')" :disable="busy">
            <input type="file" accept=".tif,.tiff" class="file" :aria-label="i ? '影像 B' : '影像 A'"
              @change="files[i] = ($event.target as HTMLInputElement).files[0]">
          </q-btn>
          <q-btn dense unelevated color="primary" label="对比" :disable="!files[0] || !files[1] || !ready" :loading="busy"
            @click="compareFiles" />
        </div>
      </div>
    </q-expansion-item>
    <q-banner v-if="custom" dense class="q-mt-sm">当前显示本地影像，项目指标仅对应演示地块。<q-btn flat color="primary" label="返回项目"
        @click="loadProject" /></q-banner>
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useQuasar } from 'quasar'
import { param } from '@/lib/lab'
import { sampleSite, comparison } from '@/lib/monitor/maps'
import { getVersion } from '@/lib/maplibre'
const overlay=ref()
const lifetime=new AbortController()

const props = defineProps(['project','selected','periods','previous','current','split','warnings'])
const emit = defineEmits(['pick','split','failed','custom'])
const $q = useQuasar()
const host = ref(), wrap = ref(), ready = ref(false), version = ref('')
const mode = ref('3d'), moving = ref(false), position = ref('')
const online = ref(false), labels = param('labels', true), buildings = param('buildings', false), opacity = param('opacity', 100)
const brightness = param('brightness', 100), contrast = param('contrast', 100)
const single = ref(-1), measuring = ref(false), distance = ref('')
let anchor, builtIn = false
const files = ref([null, null]), custom = ref(false), busy = ref(false)
let viewer, layers, site, bounds, observer, job, disposed = false

const scanning = ref(false)
const scanPosition = ref(0)
let scanFrame = 0
function stopScan(commit=false) {
  if(!scanning.value) return
  cancelAnimationFrame(scanFrame)
  scanning.value=false
  if(commit) emit('split',Math.round(scanPosition.value))
  updateLayers()
}
function toggleScan(){
  if(scanning.value) return stopScan(true)
  single.value=-1
  scanPosition.value=props.split
  scanning.value=true
  let direction=1, last=performance.now()
  function slide(time:number) {
    scanPosition.value=Math.max(10, Math.min(90,scanPosition.value+direction*Math.min(80,time-last)*.016))
    if(scanPosition.value>=90 || scanPosition.value<=10) direction*=-1
    last=time

    scanFrame=requestAnimationFrame(slide)
  }
  scanFrame=requestAnimationFrame(slide)
}
watch(single,v=>{if(v>=0)stopScan()})
onBeforeUnmount(()=>cancelAnimationFrame(scanFrame))
function dragStart(e) { stopScan(true); e.currentTarget.setPointerCapture(e.pointerId) }
function drag(e) {
  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
  const rect = wrap.value.getBoundingClientRect()
  emit('split', Math.max(10, Math.min(90, Math.round((e.clientX - rect.left) * 100 / rect.width))))
}
function locate() {
  if (!viewer || !bounds || moving.value) return
  const {west,south,east,north}=bounds
  const plot=!custom.value && site?.plots.find(p=>p.id===props.selected)
  viewer.fitBounds([[west,south],[east,north]],{padding:12,animate:false})
  if(plot)viewer.jumpTo({center:plot.center,zoom:Math.min(23,viewer.getZoom()+.65)})
}
function tilt(){viewer.easeTo({pitch:48,bearing:15})}
function world(){viewer.flyTo({center:[116.22,39.95],zoom:1,pitch:0,duration:1000})}
function switchView(value){
  mode.value=value
  layers.maps.forEach(map=>map.setProjection({type:value==='2d'?'mercator':'globe'}))
  viewer.setMaxPitch(value==='2d'?0:60)
  viewer.easeTo({pitch:value==='2d'?0:38,bearing:0})
  drawEntities()
}
function drawEntities(){
  if(!site || !layers)return
  const plots=custom.value?[]:site.plots.map(p=>{
    const selected=props.selected===p.id
    const alert=props.warnings.some(w=>w.plotId===p.id&&w.status==='open')
    return {...p,text:p.id+(alert?' !':''),color:selected?'#65edff':alert?'#ff654c':'#ffffff',
      width:selected?4:2,height:buildings.value&&mode.value==='3d'?p.values[props.current]*48:0}
  })
  layers.labels(labels.value?plots:[])
  layers.data('plots',plots.map(p=>({type:'Feature',properties:{id:p.id,color:p.color,width:p.width,height:p.height},
    geometry:{type:'Polygon',coordinates:[p.ring]}})))
}
function updateLayers(){
  if(!layers)return
  const one = single.value
  layers.show(custom.value ? 'A' : one >= 0 ? one : props.previous,
    custom.value ? 'B' : one >= 0 ? one : props.current,
    opacity.value / 100, brightness.value / 100, contrast.value / 100)
}
async function loadProject() {
  stopScan()
  if (!layers) return
  job?.abort()
  job = new AbortController()
  const {signal} = job
  viewer.stop();clearRuler()
  busy.value = false
  custom.value = false
  single.value = -1
  position.value = ''
  try {
    if (!builtIn) {
      ready.value = false
      layers.clear()
      const { readSiteTiff } = await import('@/lib/monitor/readSiteTiff')
      const extents = await Promise.all(props.periods.map(async (period,i) => {
        const raster = await readSiteTiff(period.url, signal)
        const bitmap = await raster.decode()
        try { await layers.add(i, bitmap.image, raster.extent, signal) }
        finally { bitmap.release() }
        return raster.extent
      }))
      signal.throwIfAborted()
      bounds = extents.reduce((a,b) => ({
        west: Math.max(a.west,b.west), east: Math.min(a.east,b.east),
        north: Math.min(a.north,b.north), south: Math.max(a.south,b.south),
      }))
      builtIn = true
      online.value = true
    }
    site = sampleSite(props.project, bounds)
    ready.value = true
    updateLayers()
    drawEntities()
    locate()
  } catch (err) {
    if (!signal.aborted) { console.warn(err); emit('failed') }
  }
}
function clearRuler() {
  anchor = null
  distance.value = ''
  layers?.data('ruler',[])
}
function pick({lngLat,point}){
  if(!ready.value)return
  position.value=lngLat.lng.toFixed(6)+'°, '+lngLat.lat.toFixed(6)+'°'
  if(measuring.value){
    const coordinates=lngLat.toArray()
    if(!anchor){
      anchor=lngLat
      distance.value='请选择终点'
      layers.data('ruler',[{type:'Feature',properties:{},geometry:{type:'Point',coordinates}}])
    }else{
      distance.value=anchor.distanceTo(lngLat).toFixed(2)+' m'
      layers.data('ruler',[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[anchor.toArray(),coordinates]}}])
      anchor=null
    }
    return
  }
  const feature=viewer.queryRenderedFeatures(point,{layers:['plots','bars']})[0]
  if(feature&&!custom.value)emit('pick',feature.properties.id)
}

async function compareFiles() {
  job?.abort()
  job = new AbortController()
  const { signal } = job
  busy.value = true
  const decoded = []
  try {
    const { readSiteTiff } = await import('@/lib/monitor/readSiteTiff')
    const extents = []
    for (const file of files.value) {
      if (file.size > 80 * 1024 * 1024) throw Error('单幅文件上限为 80 MB')
      const url = URL.createObjectURL(file)
      try {
        const image = await readSiteTiff(url, signal)
        extents.push(image.extent)
        decoded.push(await image.decode())
      } finally { URL.revokeObjectURL(url) }
    }
    signal.throwIfAborted()
    if (extents.some(b => !Object.values(b).every(Number.isFinite) || b.west < -180 || b.east > 180 || b.south < -90 || b.north > 90)) throw Error('影像经纬度范围无效')
    const [a,b] = extents
    const overlap = { west: Math.max(a.west,b.west), east: Math.min(a.east,b.east), south: Math.max(a.south,b.south), north: Math.min(a.north,b.north) }
    if (!(overlap.east > overlap.west && overlap.north > overlap.south)) throw Error('影像范围不重叠')
    builtIn = false
    layers.clear()
    clearRuler()
    online.value = false

    custom.value = true;drawEntities()
    position.value = ''
    bounds = overlap
    await Promise.all(decoded.map((d,i) => layers.add(i ? 'B' : 'A', d.image, extents[i], signal)))
    updateLayers()
    locate()
  } catch (e) {
    if (!signal.aborted) $q.notify({message: e.message || '无法读取影像',color:'negative'})
  } finally {
    decoded.forEach(d => d.release())
    if (!signal.aborted) busy.value = false
  }
}

watch(custom, value => emit('custom', value))
watch(online,enabled=>{
  layers?.maps.forEach(map=>map.setLayoutProperty('sat','visibility',enabled?'visible':'none'))
})
watch(() => props.project.id, loadProject)
watch(() => props.split, value => {
  stopScan()

})
watch([() => props.previous, () => props.current], () => { stopScan(); single.value = -1; updateLayers() })
watch(()=>props.split,()=>{single.value=-1})
watch([opacity, brightness, contrast, single], updateLayers)
watch(measuring, clearRuler)
watch([() => props.selected, () => props.current, () => props.warnings, labels, buildings], drawEntities, { deep: true })
watch(() => props.selected, () => { if (custom.value) loadProject(); else if (ready.value) locate() })

onMounted(async () => {
  try {
    version.value=getVersion()
    layers=await comparison(host.value,overlay.value,lifetime.signal,()=>{online.value=false})
    viewer=layers.main
    viewer.on('click',pick)
    observer=new ResizeObserver(()=>layers.maps.forEach(map=>map.resize()))
    observer.observe(host.value)
    await loadProject()
  } catch(err){
    if(!disposed){console.warn('MapLibre 初始化失败',err);emit('failed')}
  }
})
onBeforeUnmount(()=>{
  disposed=true
  job?.abort()
  observer?.disconnect()
  lifetime.abort()
})
defineExpose({ loadProject, locate })
</script>

<style scoped>
.map-wrap {
  position: relative;
  height: clamp(380px, 54vh, 650px);
  overflow: hidden;
  border-radius: 12px;
  background: #091327;
}

.viewport,
.loading {
  position: absolute;
  inset: 0;
}

.loading {
  display: grid;
  place-content: center;
  justify-items: center;
  color: white;
}

.divider {
  position: absolute;
  top: 0;
  bottom: 32px;
  width: 26px;
  transform: translateX(-50%);
  display: grid;
  place-items: center;
  cursor: ew-resize;
  touch-action: none;
}

.divider::before {
  content: '';
  position: absolute;
  height: 100%;
  width: 2px;
  background: #fff;
  box-shadow: 0 0 4px #0009;
}

.divider .q-icon {
  transform: rotate(90deg);
  background: white;
  color: #153554;
  border-radius: 50%;
}

.stamp,
.readout {
  position: absolute;
  pointer-events: none;
  padding: 4px 9px;
  background: #081527de;
  color: #ecf6ff;
  border-radius: 5px;
  font: 12px monospace;
}

.stamp {
  top: 10px;
}

.left {
  left: 10px;
}

.right {
  right: 10px;
}

.readout {
  bottom: 34px;
  left: 8px;
}

.file {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
  width: 100%;
}

.dates {
  display: flex;
  gap: 4px;
  margin: 8px 0;
  flex-wrap: wrap;
}

.dates button {
  flex: auto;
  background: var(--bg-soft);
  color: var(--text-dim);
  border: 1px solid var(--border);
  font-size: 12px;
  padding: 8px 4px;
  border-radius: 6px;
  cursor: pointer;
}

.dates .chosen {
  background: #1459ab;
  color: white;
}
</style>
