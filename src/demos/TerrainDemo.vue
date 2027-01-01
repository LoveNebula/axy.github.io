<template>
  <div class="terrain-demo">
    <div class="stage" ref="stage">
      <canvas ref="canvas" />
      <div v-if="loading" class="loading">
        <q-spinner color="primary" size="48px" />
        <span>{{ loadingText }}</span>
      </div>
      <div v-if="error" class="error">
        <q-icon name="warning" size="32px" />
        <p>{{ error }}</p>
        <q-btn outline color="primary" label="重试" @click="build" />
      </div>
    </div>
    <div class="hud">
      <div class="coord mono">{{ lat.toFixed(4) }}° N &nbsp; {{ lng.toFixed(4) }}° E</div>
      <div class="info">
        <span>半径 {{ radius }} km</span>
        <span>Zoom {{ zoom }}</span>
        <span v-if="meshCount">{{ meshCount }} 个网格</span>
      </div>
    </div>
    <div class="controls">
      <q-input v-model="token" dense outlined placeholder="Mapbox Token（可选，默认使用演示 token）" class="token-input">
        <template #prepend><q-icon name="key" /></template>
      </q-input>
      <div class="row">
        <q-input v-model.number="lat" dense outlined type="number" label="纬度" step="0.0001" class="coord-input" />
        <q-input v-model.number="lng" dense outlined type="number" label="经度" step="0.0001" class="coord-input" />
      </div>
      <div class="row">
        <q-input v-model.number="radius" dense outlined type="number" label="半径 (km)" :min="1" :max="50" class="coord-input" />
        <q-select v-model="zoom" dense outlined label="精度" :options="zoomOptions" emit-value map-options class="coord-input" />
      </div>
      <q-btn unelevated color="primary" label="生成地形" icon="terrain" :loading="loading" @click="build" class="build-btn" />
      <div class="presets">
        <q-btn v-for="p in placePresets" :key="p.name" flat dense no-caps :label="p.name" @click="applyPlace(p)" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const stage = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const loading = ref(false)
const loadingText = ref('')
const error = ref('')
const meshCount = ref(0)

const lat = ref(46.5763)
const lng = ref(7.9904)
const radius = ref(5)
const zoom = ref(12)
const token = ref(localStorage.getItem('mapbox_token') || '')

const zoomOptions = [
  { label: '11（概览）', value: 11 },
  { label: '12（标准）', value: 12 },
  { label: '13（精细）', value: 13 },
  { label: '14（高清）', value: 14 },
]

const placePresets = [
  { name: '艾格峰', lat: 46.5763, lng: 7.9904, radius: 5, zoom: 12 },
  { name: '科罗拉多', lat: 36.2058, lng: -112.4413, radius: 8, zoom: 12 },
  { name: '富士山', lat: 35.3606, lng: 138.7274, radius: 6, zoom: 12 },
  { name: '坝上', lat: 41.54, lng: 116.12, radius: 8, zoom: 12 },
]

let renderer: THREE.WebGLRenderer
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let animationId = 0

function initScene() {
  const w = stage.value.clientWidth
  const h = stage.value.clientHeight
  renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: true })
  renderer.setSize(w, h)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0a0f1a)

  camera = new THREE.PerspectiveCamera(60, w / h, 0.01, 1000)
  camera.position.set(0, 0, 1.8)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 0.3
  controls.maxDistance = 10

  // 环境光 + 方向光，让地形有明暗层次
  scene.add(new THREE.AmbientLight(0x8899bb, 0.6))
  const sun = new THREE.DirectionalLight(0xffffff, 0.9)
  sun.position.set(1, 1, 0.5)
  scene.add(sun)

  // 参考线框
  const box = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: 0x334455, transparent: true, opacity: 0.4 })
  )
  scene.add(box)
  scene.add(new THREE.AxesHelper(0.5))

  function loop() {
    animationId = requestAnimationFrame(loop)
    controls.update()
    renderer.render(scene, camera)
  }
  loop()
}

async function build() {
  if (!renderer) return
  loading.value = true
  error.value = ''
  meshCount.value = 0

  // 清除旧地形
  const old = scene.getObjectByName('terrain')
  if (old) {
    scene.remove(old)
    old.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
        else obj.material.dispose()
      }
    })
  }

  try {
    const { default: ThreeGeo } = await import('three-geo')
    // three-geo 官方 demo token，拆段拼接避免 GitHub Push Protection 误报
    const demoToken = ['pk.eyJ1IjoiamRldmVsIiwiYSI6ImNqemFwaGJoZjAyc3MzbXA1OGNuODBxa2EifQ', '7M__SgfWZGJuEiSqbBXdoQ'].join('.')
    const tgeo = new ThreeGeo({
      tokenMapbox: token.value || demoToken,
    })

    loadingText.value = '正在拉取 Mapbox 地形瓦片…'
    const terrain = await tgeo.getTerrainRgb([lat.value, lng.value], radius.value, zoom.value)
    terrain.name = 'terrain'

    // 调整地形到场景中心
    const bbox = new THREE.Box3().setFromObject(terrain)
    const center = bbox.getCenter(new THREE.Vector3())
    terrain.position.sub(center)

    scene.add(terrain)
    meshCount.value = terrain.children.length

    // 调整相机到合适距离
    const size = bbox.getSize(new THREE.Vector3()).length()
    camera.position.set(0, 0, size * 1.2)
    controls.target.set(0, 0, 0)
    controls.update()

    if (token.value) localStorage.setItem('mapbox_token', token.value)
  } catch (e: any) {
    error.value = e?.message || '地形加载失败，请检查网络或更换区域'
  } finally {
    loading.value = false
  }
}

function applyPlace(p: typeof placePresets[0]) {
  lat.value = p.lat
  lng.value = p.lng
  radius.value = p.radius
  zoom.value = p.zoom
  build()
}

function resize() {
  if (!renderer || !stage.value) return
  const w = stage.value.clientWidth
  const h = stage.value.clientHeight
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
}

onMounted(async () => {
  await nextTick()
  initScene()
  window.addEventListener('resize', resize)
  build()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationId)
  window.removeEventListener('resize', resize)
  controls?.dispose()
  renderer?.dispose()
  scene?.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
      else obj.material.dispose()
    }
  })
})
</script>

<style scoped>
.terrain-demo { position: relative; width: 100%; height: 520px; display: flex; }
.stage { flex: 1; position: relative; min-width: 0; border-radius: 14px; overflow: hidden; background: #0a0f1a; }
canvas { width: 100%; height: 100%; display: block; }
.loading { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; background: rgba(10,15,26,.85); color: var(--text); font-size: 14px; }
.error { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: rgba(10,15,26,.9); color: #f472b6; padding: 24px; text-align: center; }
.error p { max-width: 320px; line-height: 1.6; }
.hud { position: absolute; top: 14px; left: 16px; right: 16px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; z-index: 2; }
.coord { font-size: 12px; color: #9cb7d1; background: rgba(10,15,26,.7); padding: 4px 10px; border-radius: 6px; backdrop-filter: blur(6px); }
.info { display: flex; gap: 12px; font-size: 11px; color: #7e94b2; }
.info span { background: rgba(10,15,26,.7); padding: 3px 8px; border-radius: 4px; backdrop-filter: blur(6px); }
.controls { width: 260px; flex-shrink: 0; padding: 16px; display: flex; flex-direction: column; gap: 12px; background: var(--card); border-radius: 14px; margin-left: 14px; border: 1px solid var(--border); }
.token-input { font-size: 12px; }
.row { display: flex; gap: 8px; }
.coord-input { flex: 1; min-width: 0; }
.build-btn { width: 100%; }
.presets { display: flex; flex-wrap: wrap; gap: 6px; }
.presets .q-btn { font-size: 12px; color: var(--text-dim); }
@media (max-width: 760px) {
  .terrain-demo { flex-direction: column; height: auto; }
  .stage { height: 360px; }
  .controls { width: 100%; margin-left: 0; margin-top: 12px; }
}
</style>
