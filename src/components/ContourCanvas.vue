<template>
  <canvas ref="surface" aria-hidden="true" class="contours" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useLinkStore } from '@/stores/link'
import { getCase } from '@/data/cases'

const store = useLinkStore()
const surface = ref(null)
let ctx, width, height, frame, last = 0, phase = 0
let x = .72, y = .36, targetX = x, targetY = y

function resize() {
  const canvas = surface.value
  width = canvas.clientWidth
  height = canvas.clientHeight
  const scale = Math.min(devicePixelRatio, 1.5)
  canvas.width = width * scale
  canvas.height = height * scale
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  render()
}

function render() {
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  const focus = getCase(store.hoverCaseId) || store.selectedCase
  ctx.strokeStyle = focus.color
  const spacing = Math.max(13, height / 58)
  for (let i = -10; i < height / spacing + 12; i++) {
    const base = i * spacing
    ctx.beginPath()
    for (let u = 0; u <= width + 20; u += 20) {
      const dx = u - width * x, dy = base - height * y
      const bend = 95 * Math.exp(-(dx * dx + dy * dy) / 58000)
      const wave = 48 * Math.sin(u / 210 + phase + i * .076) + 27 * Math.cos(u / 107 - phase + i * .04)
      ctx.lineTo(u, base + wave - bend)
    }
    ctx.globalAlpha = store.intensity / 100 * (i % 6 ? .21 : .48)
    ctx.stroke()
  }
}
function animate(time) {
  if (time - last >= 65) {
    phase += Math.min(time - last, 80) * .00019
    last = time
    x += (targetX - x) * .19
    y += (targetY - y) * .19
    render()
  }
  frame = requestAnimationFrame(animate)
}
function sync() {
  cancelAnimationFrame(frame)
  render()
  if (store.motion && store.intensity && !document.hidden) frame = requestAnimationFrame(animate)
}
function point(event) {
  targetX = event.clientX / width
  targetY = event.clientY / height
}
watch(() => [store.motion, store.intensity, store.hoverCaseId, store.selectedCaseId], sync)
onMounted(() => {
  ctx = surface.value.getContext('2d')
  resize()
  sync()
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', point)
  window.addEventListener('pointerdown', point)
  document.addEventListener('visibilitychange', sync)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('resize', resize)
  window.removeEventListener('pointermove', point)
  window.removeEventListener('pointerdown', point)
  document.removeEventListener('visibilitychange', sync)
})
</script>

<style scoped>
.contours { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: -1; opacity:.34; }
</style>
