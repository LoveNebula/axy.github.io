<template>
  <div class="relief">
    <canvas ref="surface" aria-label="坝上实习基地三维地形，左右拖动旋转" @pointerdown="grab" @pointermove="turn" />
    <div class="hud mono">41.54° N &nbsp; 116.12° E</div>
    <router-link to="/lab/field">等高线分析 <q-icon name="north_east"/></router-link>
    <div v-if="!ready" class="loading"><q-spinner /> 地形加载中</div>
    <div class="strip">
      <button aria-label="向左旋转" @click="angle=Math.max(-.65,angle-.12)"><q-icon name="rotate_left"/></button>
      <input type="range" v-model.number="band" min="1540" max="1850" step="10" aria-label="高亮等高线"/>
      <output class="mono">{{band}} m</output>
      <button aria-label="向右旋转" @click="angle=Math.min(.65,angle+.12)"><q-icon name="rotate_right"/></button>
    </div>
  </div>
</template>
<script setup lang="ts">
import { onMounted, onBeforeUnmount, watch, ref } from 'vue'
import { relief } from '@/lib/relief'
const emit = defineEmits(['unavailable'])
const surface = ref<HTMLCanvasElement>()
const ready = ref(false), angle = ref(-.29), band = ref(1660)
let start = 0, base = 0, frame = 0
let renderer: ReturnType<typeof relief>
function grab(e:PointerEvent) {
  surface.value.setPointerCapture(e.pointerId)
  start = e.clientX
  base = angle.value
}
function turn(e:PointerEvent) {
  if (surface.value.hasPointerCapture(e.pointerId)) angle.value = Math.min(.65, Math.max(-.65, base+(e.clientX-start)/220))
}
function draw() {
  if (!frame) frame = requestAnimationFrame(() => {
    frame = 0
    renderer?.draw(angle.value,band.value)
  })
}
const observer = new ResizeObserver(draw)
const controller = new AbortController()
watch([band,angle],draw)
onMounted(async () => {
  const signal = controller.signal
  try {
    const [{ fromArrayBuffer }, file] = await Promise.all([import('geotiff'), fetch(import.meta.env.BASE_URL+'field/dem1.tif',{signal})])
    const image = await (await fromArrayBuffer(await file.arrayBuffer())).getImage()
    const [data] = await image.readRasters({signal})
    if (signal.aborted) return
    if (typeof data === 'number') throw Error('Missing DEM band')
    const [w,s,e,n] = image.getBoundingBox()
    renderer = relief(surface.value,data,image.getWidth(),image.getHeight(),(n-s)/((e-w)*Math.cos((s+n)*Math.PI/360)))
    observer.observe(surface.value)
    ready.value = true
    draw()
  } catch {
    if (!signal.aborted) emit('unavailable')
  }
})
onBeforeUnmount(() => {
  controller.abort()
  observer.disconnect()
  cancelAnimationFrame(frame)
  renderer?.dispose()
})
</script>
<style scoped>
.relief{position:relative;height:100%;color:var(--text);isolation:isolate;overflow:hidden;overflow:clip}
.relief::before{content:'';position:absolute;inset:8% 1%;z-index:-1;background:repeating-radial-gradient(ellipse closest-side,transparent 0 16%,var(--accent-3) 16.2%,transparent 16.6%);opacity:.18;transform:rotate(-10deg);mask-image:linear-gradient(90deg,transparent,black 15% 85%,transparent)}
canvas{display:block;filter:drop-shadow(0 14px 22px #07788d36)}
canvas{width:100%;height:100%;touch-action:pan-y;cursor:grab}
canvas:active{cursor:grabbing}
.hud,a{position:absolute;top:16px;font-size:12px}
.hud{left:18px;color:var(--text-dim);pointer-events:none}
a{right:18px;color:var(--accent-3);text-decoration:none}
.strip{position:absolute;bottom:10px;left:14px;right:14px;display:flex;align-items:center;justify-content:center;gap:12px}
button{border:1px solid #93d0f03b;border-radius:50%;width:34px;height:34px;color:white;background:var(--card);color:var(--text);cursor:pointer}
input{accent-color:#ffdc71;width:45%;max-width:230px;cursor:pointer}
output{color:var(--text);font-size:13px}
.loading{position:absolute;inset:45% 0 auto;text-align:center}
.strip{bottom:4px;gap:10px;border:1px solid var(--border);padding:4px 6px;background:var(--card);border-radius:32px;margin:auto;max-width:403px}
input{flex:1;min-width:0;margin-inline:6px}
.hud,a{top:10px}
@media(max-width:480px){.hud,a{font-size:10px}.hud{left:5px}a{right:5px}.strip{left:0;right:0}}
</style>
