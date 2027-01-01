<template>
  <div class="terrain-demo">
    <div class="stage" ref="stage">
      <canvas ref="canvas" />
    </div>
    <div class="hud">
      <div class="stat"><span class="label">顶点数</span><span class="value mono">{{ vertexCount }}</span></div>
      <div class="stat"><span class="label">三角形</span><span class="value mono">{{ triangleCount }}</span></div>
      <div class="stat"><span class="label">FPS</span><span class="value mono">{{ fps }}</span></div>
    </div>
    <div class="gui-panel" ref="guiContainer" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createNoise2D } from 'simplex-noise'
import GUI from 'lil-gui'

const stage = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const guiContainer = ref<HTMLDivElement>()

const vertexCount = ref(0)
const triangleCount = ref(0)
const fps = ref(0)

// 地形参数（lil-gui 绑定）
const params = {
  frequency: 0.012,
  amplitude: 120,
  octaves: 6,
  persistence: 0.5,
  lacunarity: 2.0,
  ridgeSharpness: 1.0,
  waterLevel: 0.15,
  fogDensity: 0.001,
  autoRotate: false,
  wireframe: false,
  seed: 42,
}

let renderer: THREE.WebGLRenderer
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let terrain: THREE.Mesh
let water: THREE.Mesh
let gui: GUI
let animationId = 0
let noise2D = createNoise2D(() => params.seed)

const SIZE = 400
const SEGMENTS = 256

// 分形布朗运动：多层噪声叠加
function fbm(x: number, y: number): number {
  let value = 0
  let amp = 1
  let freq = 1
  let max = 0
  for (let i = 0; i < params.octaves; i++) {
    value += noise2D(x * freq, y * freq) * amp
    max += amp
    amp *= params.persistence
    freq *= params.lacunarity
  }
  return value / max
}

// 山脊噪声：让山脊更锋利
function ridge(x: number, y: number): number {
  const n = fbm(x, y)
  return Math.pow(1 - Math.abs(n), params.ridgeSharpness)
}

function getHeight(x: number, y: number): number {
  const base = fbm(x * params.frequency, y * params.frequency)
  const r = ridge(x * params.frequency, y * params.frequency)
  return (base * 0.6 + r * 0.4) * params.amplitude
}

// 根据高度获取顶点颜色
function getColor(height: number): THREE.Color {
  const t = height / params.amplitude
  if (t < -0.3) return new THREE.Color(0x0a3d62) // 深水
  if (t < 0.0) return new THREE.Color(0x1e5f8a) // 浅水
  if (t < 0.1) return new THREE.Color(0xc2b280) // 沙滩
  if (t < 0.25) return new THREE.Color(0x4a7c59) // 草地
  if (t < 0.45) return new THREE.Color(0x2d5016) // 森林
  if (t < 0.65) return new THREE.Color(0x5a5a5a) // 岩石
  return new THREE.Color(0xf0f0f0) // 积雪
}

function generateTerrain() {
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS)
  geometry.rotateX(-Math.PI / 2)

  const positions = geometry.attributes.position
  const colors = new Float32Array(positions.count * 3)

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const z = positions.getZ(i)
    const height = getHeight(x, z)
    positions.setY(i, height)

    const color = getColor(height)
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    wireframe: params.wireframe,
    flatShading: false,
  })

  if (terrain) {
    scene.remove(terrain)
    terrain.geometry.dispose()
    ;(terrain.material as THREE.Material).dispose()
  }

  terrain = new THREE.Mesh(geometry, material)
  terrain.receiveShadow = true
  terrain.castShadow = true
  scene.add(terrain)

  vertexCount.value = positions.count
  triangleCount.value = SEGMENTS * SEGMENTS * 2

  // 水面
  updateWater()
}

function updateWater() {
  const waterHeight = params.amplitude * (params.waterLevel - 0.5)

  if (water) {
    scene.remove(water)
    water.geometry.dispose()
    ;(water.material as THREE.Material).dispose()
  }

  const waterGeo = new THREE.PlaneGeometry(SIZE * 1.2, SIZE * 1.2)
  waterGeo.rotateX(-Math.PI / 2)
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1e5f8a,
    transparent: true,
    opacity: 0.75,
    roughness: 0.1,
    metalness: 0.3,
  })
  water = new THREE.Mesh(waterGeo, waterMat)
  water.position.y = waterHeight
  scene.add(water)
}

function initGUI() {
  gui = new GUI({ container: guiContainer.value, title: '地形参数' })

  const genFolder = gui.addFolder('地形生成')
  genFolder.add(params, 'frequency', 0.001, 0.05, 0.001).name('噪声频率').onChange(generateTerrain)
  genFolder.add(params, 'amplitude', 20, 300, 5).name('振幅').onChange(generateTerrain)
  genFolder.add(params, 'octaves', 1, 10, 1).name('八度').onChange(generateTerrain)
  genFolder.add(params, 'persistence', 0.1, 0.9, 0.05).name('持续度').onChange(generateTerrain)
  genFolder.add(params, 'lacunarity', 1.5, 3.0, 0.1).name('间隙度').onChange(generateTerrain)
  genFolder.add(params, 'ridgeSharpness', 0.5, 3.0, 0.1).name('山脊锐度').onChange(generateTerrain)
  genFolder.add(params, 'seed', 0, 100, 1).name('随机种子').onFinishChange(() => {
    noise2D = createNoise2D(() => params.seed)
    generateTerrain()
  })

  const envFolder = gui.addFolder('环境')
  envFolder.add(params, 'waterLevel', 0, 1, 0.01).name('水面高度').onChange(updateWater)
  envFolder.add(params, 'fogDensity', 0, 0.02, 0.0005).name('雾效密度').onChange((v: number) => {
    scene.fog = new THREE.FogExp2(0x1a2332, v)
  })

  const viewFolder = gui.addFolder('视图')
  viewFolder.add(params, 'autoRotate').name('自动旋转')
  viewFolder.add(params, 'wireframe').name('线框模式').onChange(() => {
    ;(terrain.material as THREE.MeshStandardMaterial).wireframe = params.wireframe
  })

  genFolder.open()
}

function initScene() {
  const w = stage.value.clientWidth
  const h = stage.value.clientHeight

  renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true })
  renderer.setSize(w, h)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.6

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x1a2332)
  scene.fog = new THREE.FogExp2(0x1a2332, params.fogDensity)

  camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 2000)
  camera.position.set(180, 160, 180)
  camera.lookAt(0, 0, 0)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.minDistance = 50
  controls.maxDistance = 800
  controls.maxPolarAngle = Math.PI / 2 - 0.05

  // 光照系统：提高整体亮度，避免画面过暗
  // 环境光：提供基础照明，让暗部不死黑
  const ambient = new THREE.AmbientLight(0xbbccdd, 0.9)
  scene.add(ambient)

  // 主光源：暖色阳光，从右上前方照射
  const sun = new THREE.DirectionalLight(0xfff5e6, 2.0)
  sun.position.set(150, 200, 100)
  sun.castShadow = true
  sun.shadow.mapSize.width = 2048
  sun.shadow.mapSize.height = 2048
  sun.shadow.camera.near = 0.5
  sun.shadow.camera.far = 500
  sun.shadow.camera.left = -200
  sun.shadow.camera.right = 200
  sun.shadow.camera.top = 200
  sun.shadow.camera.bottom = -200
  sun.shadow.bias = -0.0005
  scene.add(sun)

  // 补光：冷色，从左下后方照亮暗部
  const fill = new THREE.DirectionalLight(0x88aaff, 0.6)
  fill.position.set(-100, 50, -80)
  scene.add(fill)

  // 半球光模拟天空漫反射
  const hemi = new THREE.HemisphereLight(0x87ceeb, 0x4a7c59, 0.7)
  scene.add(hemi)

  generateTerrain()
  initGUI()

  let lastTime = performance.now()
  let frameCount = 0

  function loop() {
    animationId = requestAnimationFrame(loop)
    const now = performance.now()
    frameCount++
    if (now - lastTime >= 1000) {
      fps.value = frameCount
      frameCount = 0
      lastTime = now
    }

    if (params.autoRotate) {
      terrain.rotation.y += 0.002
      water.rotation.y += 0.002
    }

    controls.update()
    renderer.render(scene, camera)
  }
  loop()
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
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animationId)
  window.removeEventListener('resize', resize)
  controls?.dispose()
  renderer?.dispose()
  gui?.destroy()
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
.terrain-demo { position: relative; width: 100%; height: 560px; display: flex; }
.stage { flex: 1; position: relative; min-width: 0; border-radius: 14px; overflow: hidden; background: #0a0f1a; }
canvas { width: 100%; height: 100%; display: block; }
.hud { position: absolute; top: 14px; left: 16px; display: flex; gap: 16px; pointer-events: none; z-index: 2; }
.stat { display: flex; flex-direction: column; gap: 2px; background: rgba(10,15,26,.75); padding: 8px 12px; border-radius: 8px; backdrop-filter: blur(8px); }
.label { font-size: 10px; color: #7e94b2; text-transform: uppercase; letter-spacing: 1px; }
.value { font-size: 16px; color: #22d3ee; font-weight: 700; }
.gui-panel { width: 280px; flex-shrink: 0; margin-left: 14px; border-radius: 14px; overflow: hidden; background: var(--card); border: 1px solid var(--border); }
.gui-panel :deep(.lil-gui) { --background-color: var(--card); --text-color: var(--text); --title-background-color: var(--bg-soft); --title-text-color: var(--accent-3); --widget-color: var(--bg-soft); --hover-color: var(--border); --focus-color: var(--accent); --number-color: var(--accent-3); --string-color: var(--accent-3); font-family: inherit; }
.gui-panel :deep(.lil-gui.root > .title) { font-weight: 600; font-size: 13px; }
.gui-panel :deep(.lil-gui .name) { font-size: 12px; }
@media (max-width: 860px) {
  .terrain-demo { flex-direction: column; height: auto; }
  .stage { height: 400px; }
  .gui-panel { width: 100%; margin-left: 0; margin-top: 12px; max-height: 300px; overflow-y: auto; }
}
</style>
