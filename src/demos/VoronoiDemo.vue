<template>
  <DemoFrame title="Canvas · Voronoi 图" :fps="fps">
    <template #tools>
      <q-btn flat dense icon="play_arrow" label="松弛迭代" @click="startLloyd" :disable="running" />
      <q-btn flat dense icon="refresh" label="重新生成" @click="reset" />
      <q-toggle dense v-model="showPoints" label="显示点" />
      <q-toggle dense v-model="showEdges" label="显示边" />
    </template>
    <canvas ref="canvas" @click="addPoint" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'
import { Delaunay } from 'd3-delaunay'

const canvas = ref<HTMLCanvasElement>()
const pointCount = param('pointCount', 100)
const relaxIterations = param('relaxIterations', 0)
const colorMode = param('colorMode', 'random')
const showPoints = param('showPoints', true)
const showEdges = param('showEdges', true)

const running = ref(false)
const fps = ref(0)

let points: [number, number][] = []
let delaunay: Delaunay<[number, number]> | null = null
let voronoi: any = null
let animationId = 0
let disposed = false
let currentIteration = 0

function generatePoints(w: number, h: number) {
  points = []
  const padding = 20
  for (let i = 0; i < pointCount.value; i++) {
    points.push([
      padding + Math.random() * (w - padding * 2),
      padding + Math.random() * (h - padding * 2),
    ])
  }
}

function updateVoronoi(w: number, h: number) {
  if (points.length < 3) return
  delaunay = Delaunay.from(points)
  voronoi = delaunay.voronoi([0, 0, w, h])
}

// Lloyd 松弛：将每个点移动到其 Voronoi 单元质心
function lloydRelax(w: number, h: number) {
  if (!voronoi) return

  const newPoints: [number, number][] = []

  for (let i = 0; i < points.length; i++) {
    const cell = voronoi.cellPolygon(i)
    if (!cell) {
      newPoints.push(points[i])
      continue
    }

    // 计算多边形质心
    let cx = 0, cy = 0, area = 0
    for (let j = 0; j < cell.length - 1; j++) {
      const [x1, y1] = cell[j]
      const [x2, y2] = cell[j + 1]
      const cross = x1 * y2 - x2 * y1
      area += cross
      cx += (x1 + x2) * cross
      cy += (y1 + y2) * cross
    }

    area *= 0.5
    if (Math.abs(area) > 0.001) {
      cx /= (6 * area)
      cy /= (6 * area)
      newPoints.push([cx, cy])
    } else {
      newPoints.push(points[i])
    }
  }

  points = newPoints
  updateVoronoi(w, h)
}

function startLloyd() {
  if (!canvas.value || disposed) return
  running.value = true
  currentIteration = 0
  const w = canvas.value.width
  const h = canvas.value.height

  function iterate() {
    if (disposed || !running.value || currentIteration >= 50) {
      running.value = false
      return
    }

    lloydRelax(w, h)
    currentIteration++
    requestDraw()

    if (currentIteration < 50) {
      animationId = requestAnimationFrame(iterate)
    } else {
      running.value = false
    }
  }

  iterate()
}

function reset() {
  if (!canvas.value || disposed) return
  running.value = false
  cancelAnimationFrame(animationId)
  const w = canvas.value.width
  const h = canvas.value.height
  generatePoints(w, h)
  updateVoronoi(w, h)
  requestDraw()
}

function addPoint(e: MouseEvent) {
  if (!canvas.value || disposed) return
  const rect = canvas.value.getBoundingClientRect()
  const x = (e.clientX - rect.left) * (canvas.value.width / rect.width)
  const y = (e.clientY - rect.top) * (canvas.value.height / rect.height)
  points.push([x, y])
  updateVoronoi(canvas.value.width, canvas.value.height)
  requestDraw()
}

function getColor(i: number, total: number): string {
  if (colorMode.value === 'random') {
    // 基于索引的稳定随机色
    const hue = (i * 137.5) % 360
    return `hsla(${hue}, 60%, 50%, 0.6)`
  } else if (colorMode.value === 'gradient') {
    const t = i / total
    return `hsla(${t * 360}, 70%, 50%, 0.6)`
  } else if (colorMode.value === 'area') {
    // 按单元面积着色（需要计算面积）
    return `hsla(200, 60%, 50%, 0.6)`
  } else {
    return 'hsla(200, 60%, 50%, 0.6)'
  }
}

const { fps: canvasFps, requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: 'Voronoi',
  onFrame(ctx, w, h, t) {
    if (disposed) return

    ctx.fillStyle = '#0a0e1a'
    ctx.fillRect(0, 0, w, h)

    if (!voronoi || points.length === 0) {
      reset()
      return
    }

    // 绘制 Voronoi 单元
    for (let i = 0; i < points.length; i++) {
      ctx.beginPath()
      voronoi.renderCell(i, ctx)
      ctx.fillStyle = getColor(i, points.length)
      ctx.fill()

      if (showEdges.value) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }

    // 绘制点
    if (showPoints.value) {
      ctx.fillStyle = '#fff'
      for (const [x, y] of points) {
        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // 显示迭代信息
    if (running.value) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
      ctx.font = '14px monospace'
      ctx.fillText(`Lloyd 迭代: ${currentIteration}/50`, 10, 20)
    }
  },
})

watch([pointCount], () => {
  reset()
})

watch([colorMode, showPoints, showEdges], () => {
  requestDraw()
})

onBeforeUnmount(() => {
  disposed = true
  running.value = false
  cancelAnimationFrame(animationId)
  points = []
  delaunay = null
  voronoi = null
})

// 初始化
setTimeout(reset, 100)
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
  cursor: crosshair;
}
</style>
