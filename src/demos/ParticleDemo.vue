<template>
  <DemoFrame title="Canvas · 星云粒子场" :fps="fps">
    <template #tools>
      <q-btn-toggle v-model="flow" dense unelevated size="sm" toggle-color="accent" :options="[{value:'drift',label:'星空'},{value:'vortex',label:'涡旋'},{value:'wind',label:'风场'}]"/>
      <q-toggle dense v-model="trail" label="轨迹"/>
      <q-btn flat dense icon="photo_camera" aria-label="保存粒子图" @click="capture"/>
      <q-btn flat dense :icon="running ? 'pause' : 'play_arrow'" :label="running ? '暂停' : '运行'" @click="running = !running" /></template>
    <canvas ref="canvas" @pointermove="move" @pointerdown="move" @pointerleave="pointer = null" @pointercancel="pointer = null" @pointerup="release" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'

const canvas = ref(null)
const running = param('running', true)
const amount = param('amount', 1200)
const velocity = param('velocity', 36)
const reach = param('reach', 120)
const attract = param('attract', false)
const flow = param('flow','drift')
const trail = param('trail',false)
let phase=0, clear=true
function release(event: PointerEvent) {
  if(event.pointerType!=='mouse') pointer=null
}
function capture(){
  canvas.value.toBlob((blob:Blob)=>{
    if(!blob) return
    const link=document.createElement('a')
    link.download='星云-'+flow.value+'.png'
    link.href=URL.createObjectURL(blob)
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  })
}
const stars: {x:number;y:number;dx:number;dy:number}[] = []
let pointer, last = 0
function move(e) { pointer = { x: e.offsetX, y: e.offsetY } }
const { fps, requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: '粒子场',
  onFrame(ctx, w, h, t) {
    const dt = running.value ? Math.min(50, t - last) / 1000 : 0
    last = t
    const n = amount.value, r = reach.value
    while (stars.length < n) {
      const a = Math.random() * 2 * Math.PI
      stars.push({ x: Math.random() * w, y: Math.random() * h, dx: Math.cos(a), dy: Math.sin(a) })
    }
    if (trail.value && !clear && !dt) return
    phase+=dt
    ctx.fillStyle = '#090f22'
    if(trail.value && !clear && dt) ctx.globalAlpha=1-Math.exp(-dt*4.5)
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha=1
    clear=false
    const speed = dt * velocity.value
    const motion = flow.value
    const cx=pointer?.x ?? .5*w, cy=pointer?.y ?? .5*h
    const colors = ['#667dc3', '#9783ff', '#47d9f2', '#e2edff']
    colors.forEach((color, group) => {
      ctx.beginPath()
      ctx.fillStyle = color
      for (let i = group; i < n; i += 4) {
        const p = stars[i]
        if (pointer) {
          const x = p.x - pointer.x, y = p.y - pointer.y
          const d = (x*x + y*y) / (r*r)
          if (d < 1) {
            const force = (attract.value ? -1 : 1) * (1 - d) * dt * 4
            p.x += x * force
            p.y += y * force
          }
        }
        let vx=p.dx,vy=p.dy
        if (motion==='wind'){
          const a=1.7*Math.sin(p.y*.017+phase*.51)+1.05*Math.cos(p.x*.014-phase*.32)
          vx=.3+Math.cos(a)
          vy=Math.sin(a)
        }else if(motion==='vortex'){
          const dx=p.x-cx,dy=p.y-cy
          const inv=1/Math.sqrt(dx*dx+dy*dy+300)
          vx=dy*inv+vx*.12
          vy=-dx*inv+vy*.12
        }
        p.x = (p.x + speed * vx + w) % w
        p.y = (p.y + speed * vy + h) % h
        const size = .6 + group * .27
        ctx.moveTo(p.x + size, p.y)
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2)
      }
      ctx.fill()
    })
    if (running.value) requestDraw()
  },
})
watch([flow,trail,amount,size],()=>{ clear=true;requestDraw() })
watch(running,()=>{last=0;requestDraw()})
</script>

<style scoped>
canvas { width: 100%; height: clamp(320px, 54vh, 600px); touch-action: none; cursor: crosshair; }
</style>
