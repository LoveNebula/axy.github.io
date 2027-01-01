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
      <span>CesiumJS {{ version }}</span>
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
import { loadCesium, sampleSite, comparison } from '@/lib/monitor/cesium'
import { setViewMode } from '@/lib/monitor/view'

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
let C, viewer, layers, site, bounds, satellite, observer, job, disposed = false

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
    viewer.scene.splitPosition=scanPosition.value/100
    viewer.scene.requestRender()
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
  viewer.camera.cancelFlight()
  const { west, south, east, north } = bounds
  let lon = (west+east)/2, lat = (north+south)/2
  const aspect = host.value.clientWidth / host.value.clientHeight
  // cover：按较短边限制视野，留出边缘采样余量。
  const width = (east-west) * 111319 * Math.cos(C.Math.toRadians(lat))
  const height = (north-south) * 110574
  const span = Math.min(width/aspect, height) * .96
  const plot = !custom.value && site?.plots.find(p => p.id === props.selected)
  if (plot) {
    const dx = (east-west) * span * aspect / (2*width)
    const dy = (north-south) * span / (2*height)
    lon = Math.max(west+dx, Math.min(east-dx, plot.center[0]))
    lat = Math.max(south+dy, Math.min(north-dy, plot.center[1]))
  }
  const altitude = mode.value === '2d'
    ? span * Math.max(1,aspect)
    : span / (2 * Math.tan(viewer.camera.frustum.fovy / 2))
  viewer.camera.setView({destination: C.Cartesian3.fromDegrees(lon,lat,altitude)})
  viewer.scene.requestRender()
}
function tilt() {
  const target = C.Cartesian3.fromDegrees((bounds.west + bounds.east)/2, (bounds.north + bounds.south)/2)
  const distance = Math.min(bounds.east - bounds.west, bounds.north - bounds.south) * 67000
  viewer.camera.lookAt(target, new C.HeadingPitchRange(.25, -Math.PI / 4, distance))
  viewer.camera.lookAtTransform(C.Matrix4.IDENTITY)
  viewer.scene.requestRender()
}
function world() {
  viewer.camera.flyTo({ destination: C.Cartesian3.fromDegrees(116.22, 39.95, 18500000), duration: 1 })
}
function switchView(value) {
  moving.value = true
  if (!setViewMode(viewer, value, .45)) moving.value = false
}
function drawEntities() {
  if (!site || custom.value) return
  viewer.entities.removeAll()
  anchor = null
  distance.value = ''
  for (const p of site.plots) {
    const selected = props.selected === p.id
    const alert = props.warnings.some(w => w.plotId === p.id && w.status === 'open')
    const color = C.Color.fromCssColorString(selected ? '#65edff' : alert ? '#ff654c' : '#ffffff')
    const value = p.values[props.current]
    const height = buildings.value && mode.value === '3d' ? value * 48 : 0
    if (height) {
      viewer.entities.add({
        id: 'bar:' + p.id,
        position: C.Cartesian3.fromDegrees(...p.center, height / 2),
        cylinder: { length: height, topRadius: 5, bottomRadius: 5, material: color.withAlpha(.85) },
      })
    }
    viewer.entities.add({
      id: p.id,
      position: C.Cartesian3.fromDegrees(...p.center, height + 4),
      polyline: { positions: p.ring.map(pt => C.Cartesian3.fromDegrees(...pt, 2)), width: selected ? 4 : 2, material: color },

      label: { show: labels.value, pixelOffset: new C.Cartesian2(0, height ? -12 : 0), text: p.id + (alert ? ' !' : ''), font: 'bold 13px sans-serif', showBackground: true,
        backgroundColor: C.Color.fromCssColorString(selected ? '#115675' : '#14223b'), disableDepthTestDistance: Infinity, fillColor: color },
    })
  }
  viewer.scene.requestRender()
}
function updateLayers() {
  if (!viewer || !layers) return
  viewer.scene.splitPosition = (scanning.value ? scanPosition.value : props.split) / 100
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
  if (custom.value) viewer.camera.cancelFlight()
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
  viewer.entities.removeById('ruler')
  viewer.entities.removeById('origin')
  viewer.scene.requestRender()
}
function pick({position: pixel}) {
  const point = viewer.camera.pickEllipsoid(pixel)
  if (!point || !site) return
  const c = C.Cartographic.fromCartesian(point)
  const x = C.Math.toDegrees(c.longitude), y = C.Math.toDegrees(c.latitude)
  position.value = x.toFixed(6) + '°, ' + y.toFixed(6) + '°'
  if (measuring.value) {
    if (!anchor) {
      clearRuler()
      anchor = c
      viewer.entities.add({id:'origin',position:point,point:{pixelSize:9,color:C.Color.YELLOW}})
      distance.value = '请选择终点'
    } else {
      const length = new C.EllipsoidGeodesic(anchor,c).surfaceDistance
      distance.value = length.toFixed(2) + ' m'
      viewer.entities.add({id:'ruler',polyline:{positions:[anchor,c].map(p=>C.Cartesian3.fromRadians(p.longitude,p.latitude,1)),width:4,material:C.Color.YELLOW}})
      anchor = null
    }
    viewer.scene.requestRender()
    return
  }
  if (custom.value) return
  const entity = viewer.scene.pick(pixel)?.id
  if (entity?.id) return emit('pick', entity.id.replace(/^bar:/, ''))
  for (const plot of site.plots) {
    let inside = false
    for (let i = 1; i < plot.ring.length; i++) {
      const [ax, ay] = plot.ring[i-1], [bx, by] = plot.ring[i]
      if ((ay > y) !== (by > y) && x < ax + (bx-ax) * (y-ay) / (by-ay)) inside = !inside
    }
    if (inside) return emit('pick', plot.id)
  }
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
    viewer.entities.removeAll()
    online.value = false
    if (satellite) satellite.show = false
    custom.value = true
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
watch(online, async enabled => {
  if (!viewer) return
  if (satellite) { satellite.show = enabled; viewer.scene.requestRender(); return }
  if (!enabled) return
  try {
    const provider = await C.ArcGisMapServerImageryProvider.fromUrl('https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer', { enablePickFeatures: false })
    if (disposed || satellite || !online.value || custom.value) return
    satellite = viewer.imageryLayers.addImageryProvider(provider, 1)
    provider.errorEvent.addEventListener(() => {
      if (!disposed && online.value) { online.value = false; $q.notify('影像瓦片不可用，已切回本地底图') }
    })
  } catch {
    if (!disposed) { online.value = false; $q.notify('在线影像不可用，已保留本地底图') }
  }
})
watch(() => props.project.id, loadProject)
watch(() => props.split, value => {
  stopScan()
  if (viewer) { viewer.scene.splitPosition = value / 100; viewer.scene.requestRender() }
})
watch([() => props.previous, () => props.current], () => { stopScan(); single.value = -1; updateLayers() })
watch(()=>props.split,()=>{single.value=-1})
watch([opacity, brightness, contrast, single], updateLayers)
watch(measuring, clearRuler)
watch([() => props.selected, () => props.current, () => props.warnings, labels, buildings], drawEntities, { deep: true })
watch(() => props.selected, () => { if (custom.value) loadProject(); else if (ready.value) locate() })

onMounted(async () => {
  try {
    C = await loadCesium()
    if (disposed) return
    version.value = C.VERSION
    // 沿用前台 createViewer 的按需渲染配置，保留官方署名，禁用默认 ion 服务。
    C.CreditDisplay.cesiumCredit = undefined
    viewer = new C.Viewer(host.value, {
      baseLayer: false, animation: false, timeline: false, baseLayerPicker: false,
      geocoder: false, homeButton: false, sceneModePicker: false, navigationHelpButton: false,
      fullscreenButton: false, infoBox: false, selectionIndicator: false, scene3DOnly: false,
      requestRenderMode: true, maximumRenderTimeChange: Infinity,
      skyBox: false, skyAtmosphere: false, msaaSamples: 1,
    })
    viewer.resolutionScale = .95
    viewer.scene.globe.baseColor = C.Color.fromCssColorString('#152c40')
    viewer.scene.globe.showGroundAtmosphere = false
    viewer.scene.globe.maximumScreenSpaceError = 2
    viewer.scene.screenSpaceCameraController.minimumZoomDistance = 2
    viewer.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)
    viewer.screenSpaceEventHandler.setInputAction(pick, C.ScreenSpaceEventType.LEFT_CLICK)
    viewer.scene.morphComplete.addEventListener(() => {
      mode.value = viewer.scene.mode === C.SceneMode.SCENE2D ? '2d' : '3d'
      moving.value = false
      drawEntities()
      locate()
    })
    const earth = await C.TileMapServiceImageryProvider.fromUrl(window.CESIUM_BASE_URL + 'Assets/Textures/NaturalEarthII')
    if (disposed) return
    viewer.imageryLayers.addImageryProvider(earth)
    layers = comparison(C, viewer)
    await loadProject()
    if (disposed) return
    observer = new ResizeObserver(() => { viewer.resize(); locate() })
    observer.observe(host.value)
  } catch (err) {
    if (!disposed) { console.warn('Cesium 初始化失败', err); emit('failed') }
  }
})
onBeforeUnmount(() => {
  disposed = true
  job?.abort()
  observer?.disconnect()
  if (viewer && !viewer.isDestroyed()) {
    viewer.camera.cancelFlight()
    layers?.clear()
    viewer.destroy()
  }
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
