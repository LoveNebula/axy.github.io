<template>
  <DemoFrame title="Canvas · 星云粒子场" :fps="fps">
    <template #tools>
      <q-btn-toggle v-model="flow" dense unelevated size="sm" toggle-color="accent" :options="[{value:'drift',label:'星空'},{value:'vortex',label:'涡旋'},{value:'wind',label:'风场'},{value:'wave',label:'波浪'}]"/>
      <q-toggle dense v-model="trail" label="轨迹"/>
      <q-btn flat dense icon="photo_camera" aria-label="保存粒子图" @click="capture"/>
      <q-btn flat dense :icon="running ? 'pause' : 'play_arrow'" :label="running ? '暂停' : '运行'" @click="running = !running" />
    </template>
    <canvas ref="canvas" @pointermove="move" @pointerdown="move" @pointerleave="pointer = null" @pointercancel="pointer = null" @pointerup="release" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'
import { createNoise3D } from 'simplex-noise'

const canvas = ref(null)
const running = param('running', true)
const amount = param('amount', 1800)
const velocity = param('velocity', 60)
const reach = param('reach', 120)
const attract = param('attract', false)
const flow = param('flow', 'wind')
const trail = param('trail', true)
// 新增参数
const noiseScale = param('noiseScale', 0.003)
const timeScale = param('timeScale', 0.3)
const trailFade = param('trailFade', 0.08)
const lineWidth = param('lineWidth', 1.2)
const colorScheme = param('colorScheme', 'aurora')

let phase = 0, clear = true
const noise3D = createNoise3D(() => 42)

function release(event: PointerEvent) {
  if (event.pointerType !== 'mouse') pointer = null
}
function capture() {
  canvas.value.toBlob((blob: Blob) => {
    if (!blob) return
    const link = document.createElement('a')
    link.download = '星云-' + flow.value + '.png'
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  })
}

// 粒子：记录上一帧位置用于画线段
interface Particle {
  x: number; y: number
  px: number; py: number  // 上一帧位置
  dx: number; dy: number  // 基础方向（星空模式用）
  speed: number           // 个体速度系数 0.5-1.5
  colorIdx: number        // 颜色索引
}
const stars: Particle[] = []
let pointer: { x: number; y: number } | null = null
let last = 0
function move(e: PointerEvent) { pointer = { x: e.offsetX, y: e.offsetY } }

// 配色方案
const palettes: Record<string, string[]> = {
  aurora: ['#47d9f2', '#7ce9de', '#a5b4fc', '#c4b5fd', '#e2edff'],
  ocean: ['#0ea5e9', '#06b6d4', '#22d3ee', '#67e8f9', '#a5f3fc'],
  sunset: ['#f97316', '#fb923c', '#fbbf24', '#fde68a', '#fef3c7'],
  neon: ['#f43f5e', '#ec4899', '#a855f7', '#6366f1', '#3b82f6'],
  mono: ['#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#f1f5f9'],
}

const { fps, requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: '粒子场',
  onFrame(ctx, w, h, t) {
    const dt = running.value ? Math.min(50, t - last) / 1000 : 0
    last = t
    const n = amount.value, r = reach.value
    const colors = palettes[colorScheme.value] || palettes.aurora
    const nc = colors.length

    // 补充粒子
    while (stars.length < n) {
      const a = Math.random() * 2 * Math.PI
      const x = Math.random() * w, y = Math.random() * h
      stars.push({
        x, y, px: x, py: y,
        dx: Math.cos(a), dy: Math.sin(a),
        speed: 0.5 + Math.random(),
        colorIdx: Math.floor(Math.random() * nc),
      })
    }
    if (stars.length > n) stars.length = n

    if (trail.value && !clear && !dt) return
    phase += dt * timeScale.value

    // 背景覆盖：轨迹模式用半透明渐隐，非轨迹模式全清
    if (trail.value && !clear) {
      ctx.fillStyle = `rgba(9, 15, 34, ${trailFade.value})`
    } else {
      ctx.fillStyle = '#090f22'
    }
    ctx.fillRect(0, 0, w, h)
    clear = false

    const speed = dt * velocity.value
    const motion = flow.value
    const cx = pointer?.x ?? 0.5 * w, cy = pointer?.y ?? 0.5 * h
    const ns = noiseScale.value

    // 按颜色分组批量画线段（性能优化：同颜色合并路径）
    ctx.lineCap = 'round'
    ctx.lineWidth = lineWidth.value

    for (let c = 0; c < nc; c++) {
      ctx.strokeStyle = colors[c]
      ctx.fillStyle = colors[c]
      ctx.beginPath()

      for (let i = 0; i < n; i++) {
        const p = stars[i]
        if (p.colorIdx !== c) continue

        // 保存上一帧位置
        p.px = p.x
        p.py = p.y

        // 指针交互
        if (pointer) {
          const dx = p.x - pointer.x, dy = p.y - pointer.y
          const d = (dx * dx + dy * dy) / (r * r)
          if (d < 1) {
            const force = (attract.value ? -1 : 1) * (1 - d) * dt * 4
            p.x += dx * force
            p.y += dy * force
          }
        }

        // 流场计算速度方向
        let vx = p.dx, vy = p.dy
        if (motion === 'wind') {
          // Simplex Noise 连续流场：角度由 3D 噪声决定（x, y, time）
          const angle = noise3D(p.x * ns, p.y * ns, phase) * Math.PI * 2
          vx = Math.cos(angle)
          vy = Math.sin(angle)
        } else if (motion === 'vortex') {
          const dx = p.x - cx, dy = p.y - cy
          const inv = 1 / Math.sqrt(dx * dx + dy * dy + 300)
          vx = dy * inv * 50 + p.dx * 0.12
          vy = -dx * inv * 50 + p.dy * 0.12
        } else if (motion === 'wave') {
          // 波浪场：水平推进 + 正弦垂直振荡
          const angle = noise3D(p.x * ns * 0.5, p.y * ns * 0.5, phase * 0.5) * Math.PI
          vx = 0.8 + Math.cos(angle) * 0.4
          vy = Math.sin(p.x * 0.01 + phase * 2) * 0.6 + Math.sin(angle) * 0.3
        }
        // drift 模式保持基础方向

        const sp = speed * p.speed
        p.x += sp * vx
        p.y += sp * vy

        // 边界处理：风场/波浪模式从左边界回绕，其他模式四边回绕
        if (motion === 'wind' || motion === 'wave') {
          if (p.x > w + 10) { p.x = -10; p.px = p.x }
          if (p.x < -20) { p.x = w + 10; p.px = p.x }
          if (p.y > h + 10) { p.y = -10; p.py = p.y }
          if (p.y < -20) { p.y = h + 10; p.py = p.y }
        } else {
          p.x = ((p.x % w) + w) % w
          p.y = ((p.y % h) + h) % h
        }

        if (trail.value) {
          // 画线段（拖尾）：从上一帧位置到当前位置
          // 避免跨边界的长线
          const dx = Math.abs(p.x - p.px), dy = Math.abs(p.y - p.py)
          if (dx < w * 0.5 && dy < h * 0.5) {
            ctx.moveTo(p.px, p.py)
            ctx.lineTo(p.x, p.y)
          }
        } else {
          // 非轨迹模式：画小圆点
          const sz = 0.6 + p.colorIdx * 0.15
          ctx.moveTo(p.x + sz, p.y)
          ctx.arc(p.x, p.y, sz, 0, Math.PI * 2)
        }
      }

      if (trail.value) ctx.stroke()
      else ctx.fill()
    }

    if (running.value) requestDraw()
  },
})

watch([flow, trail, amount, size, colorScheme], () => { clear = true; requestDraw() })
watch(running, () => { last = 0; requestDraw() })
</script>

<style scoped>
canvas { width: 100%; height: clamp(320px, 54vh, 600px); touch-action: none; cursor: crosshair; }
</style>
