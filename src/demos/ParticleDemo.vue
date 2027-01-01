<template>
  <DemoFrame title="Canvas · 星云粒子场" :fps="fps">
    <template #tools><q-btn flat dense :icon="running ? 'pause' : 'play_arrow'" :label="running ? '暂停' : '运行'" @click="running = !running" /></template>
    <canvas ref="canvas" @pointermove="move" @pointerdown="move" @pointerleave="pointer = null" @pointercancel="pointer = null" />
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
const stars = []
let pointer, last = 0
function move(e) { pointer = { x: e.offsetX, y: e.offsetY } }
const { fps, requestDraw } = useCanvas(canvas, {
  continuous: false, name: '粒子场',
  onFrame(ctx, w, h, t) {
    const dt = running.value ? Math.min(50, t - last) / 1000 : 0
    last = t
    const n = amount.value, r = reach.value
    while (stars.length < n) {
      const a = Math.random() * 2 * Math.PI
      stars.push({ x: Math.random() * w, y: Math.random() * h, dx: Math.cos(a), dy: Math.sin(a) })
    }
    ctx.fillStyle = '#090f22'
    ctx.fillRect(0, 0, w, h)
    const speed = dt * velocity.value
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
        p.x = (p.x + speed * p.dx + w) % w
        p.y = (p.y + speed * p.dy + h) % h
        const size = .6 + group * .27
        ctx.moveTo(p.x + size, p.y)
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2)
      }
      ctx.fill()
    })
    if (running.value) requestDraw()
  },
})
watch([running, amount], requestDraw)
</script>

<style scoped>
canvas { width: 100%; height: clamp(320px, 54vh, 600px); touch-action: none; cursor: crosshair; }
</style>
