<template>
  <DemoFrame title="Canvas · 元胞自动机" :fps="fps">
    <template #tools>
      <q-select v-model="rule" dense outlined size="sm" :options="ruleOptions" emit-value map-options label="规则" style="min-width:140px" @update:model-value="applyRule" />
      <q-toggle dense v-model="running" label="运行" />
      <q-btn flat dense icon="refresh" label="重新生成" @click="reset" />
      <q-btn flat dense icon="clear" label="清空" @click="clear" />
    </template>
    <canvas ref="canvas" @pointerdown="paint" @pointermove="paint" />
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'

const canvas = ref<HTMLCanvasElement>()
const running = param('running', true)
const birthRule = param('birthRule', 'B3')
const surviveRule = param('surviveRule', 'S23')
const density = param('density', 0.3)
const cellSize = param('cellSize', 4)
const speed = param('speed', 10)
const colorMode = param('colorMode', 'age')
const wrapEdges = param('wrapEdges', true)

const rule = ref('conway')
const fps = ref(0)

const rules: Record<string, { birth: string; survive: string; name: string }> = {
  conway: { birth: 'B3', survive: 'S23', name: 'Conway 生命游戏' },
  highlife: { birth: 'B36', survive: 'S23', name: 'HighLife' },
  daynight: { birth: 'B3678', survive: 'S34678', name: 'Day & Night' },
  diamoeba: { birth: 'B35678', survive: 'S5678', name: 'Diamoeba 珊瑚' },
  '2x2': { birth: 'B36', survive: 'S125', name: '2x2 方块' },
  maze: { birth: 'B3', survive: 'S12345', name: '迷宫' },
  coral: { birth: 'B3', survive: 'S45678', name: '珊瑚' },
  seeds: { birth: 'B2', survive: 'S', name: 'Seeds 种子' },
  life34: { birth: 'B34', survive: 'S34', name: '34 Life' },
  replicator: { birth: 'B1357', survive: 'S1357', name: '复制者' },
}
const ruleOptions = Object.entries(rules).map(([k, v]) => ({ label: v.name, value: k }))

function applyRule(name: string) {
  const r = rules[name]
  if (!r) return
  birthRule.value = r.birth
  surviveRule.value = r.survive
  reset()
}

// 网格数据
let grid: Uint8Array
let nextGrid: Uint8Array
let ages: Uint16Array
let cols = 0, rows = 0
let animationId = 0
let disposed = false
let mouseDown = false

// 解析规则字符串
function parseRule(str: string): number[] {
  return str.replace(/^[BS]/, '').split('').map(Number).filter(n => !isNaN(n))
}

function countNeighbors(x: number, y: number): number {
  let count = 0
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue
      let nx = x + dx, ny = y + dy
      if (wrapEdges.value) {
        nx = (nx + cols) % cols
        ny = (ny + rows) % rows
      } else {
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue
      }
      count += grid[ny * cols + nx]
    }
  }
  return count
}

function step() {
  if (disposed) return

  const birth = parseRule(birthRule.value)
  const survive = parseRule(surviveRule.value)

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x
      const neighbors = countNeighbors(x, y)
      const alive = grid[idx] === 1

      if (alive) {
        nextGrid[idx] = survive.includes(neighbors) ? 1 : 0
        ages[idx] = nextGrid[idx] ? Math.min(ages[idx] + 1, 65535) : 0
      } else {
        nextGrid[idx] = birth.includes(neighbors) ? 1 : 0
        ages[idx] = nextGrid[idx] ? 1 : 0
      }
    }
  }

  // 交换缓冲区
  const temp = grid
  grid = nextGrid
  nextGrid = temp
}

function render(ctx: CanvasRenderingContext2D, w: number, h: number) {
  if (disposed) return

  ctx.fillStyle = '#0a0e1a'
  ctx.fillRect(0, 0, w, h)

  const cs = cellSize.value
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x
      if (!grid[idx]) continue

      const age = ages[idx]
      let color: string

      if (colorMode.value === 'age') {
        // 按年龄着色：新生亮绿 → 老细胞深蓝
        const t = Math.min(age / 50, 1)
        const r = Math.floor(50 + t * 30)
        const g = Math.floor(255 - t * 150)
        const b = Math.floor(150 + t * 105)
        color = `rgb(${r},${g},${b})`
      } else if (colorMode.value === 'heat') {
        // 热力图
        const t = Math.min(age / 100, 1)
        color = `hsl(${240 - t * 240}, 80%, ${50 + t * 20}%)`
      } else {
        // 单色
        color = '#47d9f2'
      }

      ctx.fillStyle = color
      ctx.fillRect(x * cs, y * cs, cs - 0.5, cs - 0.5)
    }
  }
}

function reset() {
  if (!canvas.value || disposed) return

  const cs = cellSize.value
  const w = canvas.value.width
  const h = canvas.value.height
  cols = Math.floor(w / cs)
  rows = Math.floor(h / cs)

  grid = new Uint8Array(cols * rows)
  nextGrid = new Uint8Array(cols * rows)
  ages = new Uint16Array(cols * rows)

  // 随机初始化
  for (let i = 0; i < grid.length; i++) {
    grid[i] = Math.random() < density.value ? 1 : 0
    ages[i] = grid[i] ? 1 : 0
  }
}

function clear() {
  if (disposed) return
  grid.fill(0)
  nextGrid.fill(0)
  ages.fill(0)
}

function paint(e: PointerEvent) {
  if (e.buttons === 0 && e.type !== 'pointerdown') return
  if (!canvas.value || disposed) return

  const rect = canvas.value.getBoundingClientRect()
  const cs = cellSize.value
  const x = Math.floor((e.clientX - rect.left) / (rect.width / cols))
  const y = Math.floor((e.clientY - rect.top) / (rect.height / rows))

  if (x >= 0 && x < cols && y >= 0 && y < rows) {
    const idx = y * cols + x
    grid[idx] = e.shiftKey ? 0 : 1
    ages[idx] = grid[idx] ? 1 : 0
  }
}

const { requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: '元胞自动机',
  onFrame(ctx, w, h, t) {
    if (!grid || grid.length !== cols * rows) {
      reset()
    }

    if (running.value) {
      for (let i = 0; i < speed.value; i++) {
        step()
      }
    }

    render(ctx, w, h)

    if (running.value) requestDraw()
  },
})

watch([birthRule, surviveRule, density, cellSize, wrapEdges], () => {
  reset()
  requestDraw()
})

watch(running, () => {
  requestDraw()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)
  grid = null as any
  nextGrid = null as any
  ages = null as any
})
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
  cursor: crosshair;
  image-rendering: pixelated;
}
</style>
