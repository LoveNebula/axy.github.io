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
  // 光照参数
  ambientIntensity: 0.9,
  sunIntensity: 2.0,
  fillIntensity: 0.6,
  hemiIntensity: 0.7,
  exposure: 1.6,
  // 相机参数
  fov: 55,
  cameraDistance: 280,
  // 渲染参数
  shadows: true,
  waterOpacity: 0.75,
  bgColor: '#1a2332',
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
// 光源引用（供 GUI 实时调节）
let ambientLight: THREE.AmbientLight
let sunLight: THREE.DirectionalLight
let fillLight: THREE.DirectionalLight
let hemiLight: THREE.HemisphereLight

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
    opacity: params.waterOpacity,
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
  envFolder.add(params, 'waterOpacity', 0, 1, 0.05).name('水面透明度').onChange((v: number) => {
    ;(water.material as THREE.MeshStandardMaterial).opacity = v
  })
  envFolder.add(params, 'fogDensity', 0, 0.02, 0.0005).name('雾效密度').onChange((v: number) => {
    scene.fog = new THREE.FogExp2(params.bgColor, v)
  })
  envFolder.addColor(params, 'bgColor').name('背景色').onChange((v: string) => {
    scene.background = new THREE.Color(v)
    scene.fog = new THREE.FogExp2(v, params.fogDensity)
  })

  const lightFolder = gui.addFolder('光照')
  lightFolder.add(params, 'ambientIntensity', 0, 2, 0.1).name('环境光强度').onChange((v: number) => {
    ambientLight.intensity = v
  })
  lightFolder.add(params, 'sunIntensity', 0, 4, 0.1).name('主光源强度').onChange((v: number) => {
    sunLight.intensity = v
  })
  lightFolder.add(params, 'fillIntensity', 0, 2, 0.1).name('补光强度').onChange((v: number) => {
    fillLight.intensity = v
  })
  lightFolder.add(params, 'hemiIntensity', 0, 2, 0.1).name('半球光强度').onChange((v: number) => {
    hemiLight.intensity = v
  })
  lightFolder.add(params, 'exposure', 0.5, 3, 0.1).name('曝光度').onChange((v: number) => {
    renderer.toneMappingExposure = v
  })

  const cameraFolder = gui.addFolder('相机')
  cameraFolder.add(params, 'fov', 30, 120, 1).name('视野角度').onChange((v: number) => {
    camera.fov = v
    camera.updateProjectionMatrix()
  })
  cameraFolder.add(params, 'cameraDistance', 100, 600, 10).name('相机距离').onChange((v: number) => {
    const scale = v / params.cameraDistance
    camera.position.multiplyScalar(scale)
    controls.update()
  })

  const renderFolder = gui.addFolder('渲染')
  renderFolder.add(params, 'shadows').name('阴影开关').onChange((v: boolean) => {
    sunLight.castShadow = v
    renderer.shadowMap.enabled = v
    renderer.shadowMap.needsUpdate = true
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
  renderer.toneMappingExposure = params.exposure

  scene = new THREE.Scene()
  scene.background = new THREE.Color(params.bgColor)
  scene.fog = new THREE.FogExp2(params.bgColor, params.fogDensity)

  camera = new THREE.PerspectiveCamera(params.fov, w / h, 0.1, 2000)
  const dist = params.cameraDistance
  camera.position.set(dist * 0.64, dist * 0.57, dist * 0.64)
  camera.lookAt(0, 0, 0)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.minDistance = 50
  controls.maxDistance = 800
  controls.maxPolarAngle = Math.PI / 2 - 0.05

  // 光照系统：所有参数可通过 lil-gui 实时调节
  ambientLight = new THREE.AmbientLight(0xbbccdd, params.ambientIntensity)
  scene.add(ambientLight)

  sunLight = new THREE.DirectionalLight(0xfff5e6, params.sunIntensity)
  sunLight.position.set(150, 200, 100)
  sunLight.castShadow = params.shadows
  sunLight.shadow.mapSize.width = 2048
  sunLight.shadow.mapSize.height = 2048
  sunLight.shadow.camera.near = 0.5
  sunLight.shadow.camera.far = 500
  sunLight.shadow.camera.left = -200
  sunLight.shadow.camera.right = 200
  sunLight.shadow.camera.top = 200
  sunLight.shadow.camera.bottom = -200
  sunLight.shadow.bias = -0.0005
  scene.add(sunLight)

  fillLight = new THREE.DirectionalLight(0x88aaff, params.fillIntensity)
  fillLight.position.set(-100, 50, -80)
  scene.add(fillLight)

  hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x4a7c59, params.hemiIntensity)
  scene.add(hemiLight)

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

let disposed = false

onMounted(async () => {
  await nextTick()
  if (disposed) return
  initScene()
  window.addEventListener('resize', resize)
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)
  window.removeEventListener('resize', resize)

  // 1. 先销毁 lil-gui
  gui?.destroy()

  // 2. 停止 OrbitControls
  controls?.dispose()

  // 3. 遍历 scene 释放所有几何体、材质、纹理
  if (scene) {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose()
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        mats.forEach(m => {
          // 释放材质关联的纹理
          const mat = m as THREE.MeshStandardMaterial
          mat.map?.dispose()
          mat.normalMap?.dispose()
          mat.roughnessMap?.dispose()
          mat.metalnessMap?.dispose()
          mat.aoMap?.dispose()
          mat.emissiveMap?.dispose()
          m.dispose()
        })
      }
      if (obj instanceof THREE.DirectionalLight || obj instanceof THREE.PointLight || obj instanceof THREE.SpotLight) {
        obj.shadow.map?.dispose()
        obj.shadow.dispose()
      }
    })
    scene.clear()
  }

  // 4. 强制释放 WebGL 上下文（关键！浏览器限制 ~16 个 WebGL 上下文）
  if (renderer) {
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement = null as unknown as HTMLCanvasElement
  }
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
