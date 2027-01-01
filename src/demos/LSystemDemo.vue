<template>
  <DemoFrame title="Canvas · L-System 分形" :fps="fps">
    <template #tools>
      <q-select v-model="preset" dense outlined size="sm" :options="presetOptions" emit-value map-options label="预设" style="min-width:140px" @update:model-value="applyPreset" />
      <q-toggle dense v-model="animate" label="生长动画" />
      <q-btn flat dense icon="refresh" label="重新生成" @click="generate" />
    </template>
    <canvas ref="canvas" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'

const canvas = ref<HTMLCanvasElement>()
const iterations = param('iterations', 5)
const angle = param('angle', 25)
const lengthDecay = param('lengthDecay', 0.7)
const randomness = param('randomness', 0.1)
const lineWidth = param('lineWidth', 1.5)
const colorMode = param('colorMode', 'gradient')
const animate = param('animate', false)

const preset = ref('tree')
const fps = ref(0)

// L-System 规则
interface Rule {
  axiom: string
  rules: Record<string, string>
  name: string
  defaultAngle: number
  defaultIterations: number
}

const presets: Record<string, Rule> = {
  tree: {
    axiom: 'X',
    rules: { X: 'F[+X][-X]FX', F: 'FF' },
    name: '分形树',
    defaultAngle: 25,
    defaultIterations: 5,
  },
  fern: {
    axiom: 'X',
    rules: { X: 'F[+X]F[-X]+X', F: 'FF' },
    name: '蕨类',
    defaultAngle: 20,
    defaultIterations: 6,
  },
  bush: {
    axiom: 'F',
    rules: { F: 'FF+[+F-F-F]-[-F+F+F]' },
    name: '灌木',
    defaultAngle: 22.5,
    defaultIterations: 4,
  },
  koch: {
    axiom: 'F',
    rules: { F: 'F+F-F-F+F' },
    name: '科赫雪花',
    defaultAngle: 90,
    defaultIterations: 4,
  },
  dragon: {
    axiom: 'FX',
    rules: { X: 'X+YF+', Y: '-FX-Y' },
    name: '龙曲线',
    defaultAngle: 90,
    defaultIterations: 10,
  },
  sierpinski: {
    axiom: 'F-G-G',
    rules: { F: 'F-G+F+G-F', G: 'GG' },
    name: '谢尔宾斯基',
    defaultAngle: 120,
    defaultIterations: 5,
  },
  plant: {
    axiom: 'Y',
    rules: { X: 'X[-FFF][+FFF]FX', Y: 'YFX[+Y][-Y]', F: 'FF' },
    name: '植物',
    defaultAngle: 25.7,
    defaultIterations: 5,
  },
  coral: {
    axiom: 'F',
    rules: { F: 'F[+F]F[-F][F]' },
    name: '珊瑚',
    defaultAngle: 20,
    defaultIterations: 5,
  },
}

const presetOptions = Object.entries(presets).map(([k, v]) => ({ label: v.name, value: k }))

function applyPreset(name: string) {
  const p = presets[name]
  if (!p) return
  angle.value = p.defaultAngle
  iterations.value = p.defaultIterations
  generate()
}

// 生成 L-System 字符串
function generateString(): string {
  const p = presets[preset.value]
  if (!p) return ''

  let str = p.axiom
  for (let i = 0; i < iterations.value; i++) {
    let next = ''
    for (const ch of str) {
      next += p.rules[ch] || ch
    }
    str = next
  }
  return str
}

// Turtle 图形解释器
interface Segment {
  x1: number; y1: number
  x2: number; y2: number
  depth: number
}

function interpret(str: string): Segment[] {
  const segments: Segment[] = []
  const stack: { x: number; y: number; angle: number; depth: number }[] = []

  let x = 0, y = 0, currentAngle = -Math.PI / 2, depth = 0
  let length = 100
  const angleRad = (angle.value * Math.PI) / 180

  for (const ch of str) {
    if (ch === 'F' || ch === 'G') {
      const newX = x + Math.cos(currentAngle) * length
      const newY = y + Math.sin(currentAngle) * length
      segments.push({ x1: x, y1: y, x2: newX, y2: newY, depth })
      x = newX
      y = newY
    } else if (ch === '+') {
      currentAngle += angleRad * (1 + (Math.random() - 0.5) * randomness.value * 2)
    } else if (ch === '-') {
      currentAngle -= angleRad * (1 + (Math.random() - 0.5) * randomness.value * 2)
    } else if (ch === '[') {
      stack.push({ x, y, angle: currentAngle, depth })
      depth++
      length *= lengthDecay.value
    } else if (ch === ']') {
      const state = stack.pop()
      if (state) {
        x = state.x
        y = state.y
        currentAngle = state.angle
        depth = state.depth
      }
      length /= lengthDecay.value
    }
  }

  return segments
}

let segments: Segment[] = []
let animationProgress = 0
let animationId = 0
let disposed = false

function generate() {
  if (disposed) return
  const str = generateString()
  segments = interpret(str)
  animationProgress = animate.value ? 0 : 1
  requestDraw()
}

function getColor(depth: number, maxDepth: number): string {
  if (colorMode.value === 'gradient') {
    const t = depth / Math.max(maxDepth, 1)
    // 从深绿到浅绿
    const r = Math.floor(34 + t * 100)
    const g = Math.floor(139 + t * 100)
    const b = Math.floor(34 + t * 50)
    return `rgb(${r},${g},${b})`
  } else if (colorMode.value === 'autumn') {
    const t = depth / Math.max(maxDepth, 1)
    const r = Math.floor(139 + t * 116)
    const g = Math.floor(69 + t * 100)
    const b = Math.floor(19 + t * 50)
    return `rgb(${r},${g},${b})`
  } else {
    return '#4a7c59'
  }
}

const { fps: canvasFps, requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: 'L-System',
  onFrame(ctx, w, h, t) {
    if (disposed) return

    ctx.fillStyle = '#0a0e1a'
    ctx.fillRect(0, 0, w, h)

    if (segments.length === 0) {
      generate()
      return
    }

    // 计算边界
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    let maxDepth = 0
    for (const seg of segments) {
      minX = Math.min(minX, seg.x1, seg.x2)
      maxX = Math.max(maxX, seg.x1, seg.x2)
      minY = Math.min(minY, seg.y1, seg.y2)
      maxY = Math.max(maxY, seg.y1, seg.y2)
      maxDepth = Math.max(maxDepth, seg.depth)
    }

    const padding = 40
    const scaleX = (w - padding * 2) / (maxX - minX || 1)
    const scaleY = (h - padding * 2) / (maxY - minY || 1)
    const scale = Math.min(scaleX, scaleY)
    const offsetX = (w - (maxX - minX) * scale) / 2 - minX * scale
    const offsetY = (h - (maxY - minY) * scale) / 2 - minY * scale

    // 绘制
    const visibleCount = Math.floor(segments.length * animationProgress)
    ctx.lineCap = 'round'

    for (let i = 0; i < visibleCount; i++) {
      const seg = segments[i]
      ctx.strokeStyle = getColor(seg.depth, maxDepth)
      ctx.lineWidth = Math.max(0.5, lineWidth.value * (1 - seg.depth * 0.1))
      ctx.beginPath()
      ctx.moveTo(seg.x1 * scale + offsetX, seg.y1 * scale + offsetY)
      ctx.lineTo(seg.x2 * scale + offsetX, seg.y2 * scale + offsetY)
      ctx.stroke()
    }

    // 动画进度
    if (animate.value && animationProgress < 1) {
      animationProgress = Math.min(1, animationProgress + 0.02)
      requestDraw()
    }
  },
})

watch([iterations, angle, lengthDecay, randomness, lineWidth, colorMode], () => {
  generate()
})

watch(animate, (val) => {
  if (val) {
    animationProgress = 0
    requestDraw()
  } else {
    animationProgress = 1
    requestDraw()
  }
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)
  segments = []
})

// 初始化
setTimeout(generate, 100)
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
}
</style>
