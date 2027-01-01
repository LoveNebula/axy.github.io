<template>
  <DemoFrame title="Canvas · 遗传算法" :fps="fps">
    <template #tools>
      <q-select v-model="problem" dense outlined size="sm" :options="problemOptions" emit-value map-options label="问题" style="min-width:140px" @update:model-value="reset" />
      <q-toggle dense v-model="running" label="运行" />
      <q-btn flat dense icon="refresh" label="重置" @click="reset" />
    </template>
    <canvas ref="canvas" />
    <div class="stats">
      <div class="stat">代数: <b>{{ generation }}</b></div>
      <div class="stat">最优适应度: <b>{{ bestFitness.toFixed(4) }}</b></div>
      <div class="stat">平均适应度: <b>{{ avgFitness.toFixed(4) }}</b></div>
    </div>
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'
import { useCanvas } from '@/lib/useCanvas'

const canvas = ref<HTMLCanvasElement>()
const running = param('running', false)
const populationSize = param('populationSize', 100)
const mutationRate = param('mutationRate', 0.01)
const crossoverRate = param('crossoverRate', 0.8)
const tournamentSize = param('tournamentSize', 3)
const eliteCount = param('eliteCount', 2)
const speed = param('speed', 5)

const problem = ref('function')
const fps = ref(0)
const generation = ref(0)
const bestFitness = ref(0)
const avgFitness = ref(0)

const problemOptions = [
  { label: '函数优化', value: 'function' },
  { label: '字符串匹配', value: 'string' },
  { label: 'TSP 路径', value: 'tsp' },
]

// 个体接口
interface Individual {
  genes: any
  fitness: number
}

let population: Individual[] = []
let best: Individual | null = null
let animationId = 0
let disposed = false

// 问题定义
const TARGET_STRING = 'HELLO WORLD'
const TSP_CITIES = 10

// 函数优化：求 f(x) = sin(x) * cos(2x) 在 [0, 2π] 的最大值
function evalFunction(x: number): number {
  return Math.sin(x) * Math.cos(2 * x)
}

// 初始化种群
function initPopulation() {
  population = []
  generation.value = 0

  for (let i = 0; i < populationSize.value; i++) {
    let genes: any

    if (problem.value === 'function') {
      genes = Math.random() * Math.PI * 2
    } else if (problem.value === 'string') {
      genes = Array.from({ length: TARGET_STRING.length }, () =>
        String.fromCharCode(32 + Math.floor(Math.random() * 95))
      ).join('')
    } else {
      // TSP：随机排列
      genes = Array.from({ length: TSP_CITIES }, (_, i) => i)
      for (let j = genes.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1))
        ;[genes[j], genes[k]] = [genes[k], genes[j]]
      }
    }

    population.push({ genes, fitness: 0 })
  }

  evaluatePopulation()
}

// 评估适应度
function evaluatePopulation() {
  let total = 0
  best = null

  for (const ind of population) {
    if (problem.value === 'function') {
      ind.fitness = evalFunction(ind.genes) + 1 // 平移到正数
    } else if (problem.value === 'string') {
      let matches = 0
      for (let i = 0; i < TARGET_STRING.length; i++) {
        if (ind.genes[i] === TARGET_STRING[i]) matches++
      }
      ind.fitness = matches / TARGET_STRING.length
    } else {
      // TSP：路径长度的倒数
      let dist = 0
      for (let i = 0; i < ind.genes.length; i++) {
        const a = getCityPos(ind.genes[i])
        const b = getCityPos(ind.genes[(i + 1) % ind.genes.length])
        dist += Math.hypot(a.x - b.x, a.y - b.y)
      }
      ind.fitness = 1 / dist
    }

    total += ind.fitness
    if (!best || ind.fitness > best.fitness) {
      best = { ...ind }
    }
  }

  bestFitness.value = best?.fitness || 0
  avgFitness.value = total / population.length
}

// 锦标赛选择
function tournamentSelect(): Individual {
  let bestInd = population[Math.floor(Math.random() * population.length)]

  for (let i = 1; i < tournamentSize.value; i++) {
    const candidate = population[Math.floor(Math.random() * population.length)]
    if (candidate.fitness > bestInd.fitness) {
      bestInd = candidate
    }
  }

  return bestInd
}

// 交叉
function crossover(parent1: Individual, parent2: Individual): Individual {
  if (Math.random() > crossoverRate.value) {
    return { ...parent1 }
  }

  let genes: any

  if (problem.value === 'function') {
    // 算术交叉
    const alpha = Math.random()
    genes = alpha * parent1.genes + (1 - alpha) * parent2.genes
  } else if (problem.value === 'string') {
    // 单点交叉
    const point = Math.floor(Math.random() * TARGET_STRING.length)
    genes = parent1.genes.slice(0, point) + parent2.genes.slice(point)
  } else {
    // TSP：顺序交叉
    const start = Math.floor(Math.random() * parent1.genes.length)
    const end = Math.floor(Math.random() * (parent1.genes.length - start)) + start
    genes = [...parent1.genes]
    const segment = parent2.genes.slice(start, end)
    const remaining = parent1.genes.filter(g => !segment.includes(g))
    genes = [...remaining.slice(0, start), ...segment, ...remaining.slice(start)]
  }

  return { genes, fitness: 0 }
}

// 变异
function mutate(ind: Individual) {
  if (problem.value === 'function') {
    if (Math.random() < mutationRate.value) {
      ind.genes += (Math.random() - 0.5) * 0.5
      ind.genes = Math.max(0, Math.min(Math.PI * 2, ind.genes))
    }
  } else if (problem.value === 'string') {
    const chars = ind.genes.split('')
    for (let i = 0; i < chars.length; i++) {
      if (Math.random() < mutationRate.value) {
        chars[i] = String.fromCharCode(32 + Math.floor(Math.random() * 95))
      }
    }
    ind.genes = chars.join('')
  } else {
    // TSP：交换两个城市
    for (let i = 0; i < ind.genes.length; i++) {
      if (Math.random() < mutationRate.value) {
        const j = Math.floor(Math.random() * ind.genes.length)
        ;[ind.genes[i], ind.genes[j]] = [ind.genes[j], ind.genes[i]]
      }
    }
  }
}

// 进化一代
function evolve() {
  if (disposed) return

  // 排序
  population.sort((a, b) => b.fitness - a.fitness)

  // 精英保留
  const newPopulation: Individual[] = population.slice(0, eliteCount.value).map(ind => ({ ...ind }))

  // 生成新个体
  while (newPopulation.length < populationSize.value) {
    const parent1 = tournamentSelect()
    const parent2 = tournamentSelect()
    const child = crossover(parent1, parent2)
    mutate(child)
    newPopulation.push(child)
  }

  population = newPopulation
  evaluatePopulation()
  generation.value++
}

// TSP 城市位置
function getCityPos(i: number): { x: number; y: number } {
  const angle = (i / TSP_CITIES) * Math.PI * 2
  const radius = 0.35
  return {
    x: 0.5 + Math.cos(angle) * radius,
    y: 0.5 + Math.sin(angle) * radius,
  }
}

// 渲染
function render(ctx: CanvasRenderingContext2D, w: number, h: number) {
  if (disposed) return

  ctx.fillStyle = '#0a0e1a'
  ctx.fillRect(0, 0, w, h)

  if (problem.value === 'function') {
    // 绘制函数曲线
    ctx.strokeStyle = '#47d9f2'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i <= w; i++) {
      const x = (i / w) * Math.PI * 2
      const y = evalFunction(x)
      const py = h / 2 - (y * h) / 3
      if (i === 0) ctx.moveTo(i, py)
      else ctx.lineTo(i, py)
    }
    ctx.stroke()

    // 绘制种群
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
    for (const ind of population) {
      const x = (ind.genes / (Math.PI * 2)) * w
      const y = h / 2 - (evalFunction(ind.genes) * h) / 3
      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fill()
    }

    // 绘制最优个体
    if (best) {
      const x = (best.genes / (Math.PI * 2)) * w
      const y = h / 2 - (evalFunction(best.genes) * h) / 3
      ctx.fillStyle = '#ff6b6b'
      ctx.beginPath()
      ctx.arc(x, y, 6, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (problem.value === 'string') {
    // 显示目标字符串和最优字符串
    ctx.font = '24px monospace'
    ctx.fillStyle = '#7e94b2'
    ctx.fillText('目标: ' + TARGET_STRING, 20, 50)

    if (best) {
      ctx.fillStyle = '#47d9f2'
      ctx.fillText('最优: ' + best.genes, 20, 90)

      // 高亮匹配的字符
      let matchCount = 0
      for (let i = 0; i < TARGET_STRING.length; i++) {
        if (best.genes[i] === TARGET_STRING[i]) matchCount++
      }
      ctx.fillStyle = '#4a7c59'
      ctx.fillText(`匹配: ${matchCount}/${TARGET_STRING.length}`, 20, 130)
    }
  } else {
    // TSP：绘制城市和路径
    const cities = Array.from({ length: TSP_CITIES }, (_, i) => getCityPos(i))

    // 绘制最优路径
    if (best) {
      ctx.strokeStyle = '#47d9f2'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let i = 0; i < best.genes.length; i++) {
        const city = cities[best.genes[i]]
        const x = city.x * w
        const y = city.y * h
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.stroke()
    }

    // 绘制城市
    ctx.fillStyle = '#ff6b6b'
    for (let i = 0; i < cities.length; i++) {
      const x = cities[i].x * w
      const y = cities[i].y * h
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#fff'
      ctx.font = '12px monospace'
      ctx.fillText(String(i), x + 8, y + 4)
      ctx.fillStyle = '#ff6b6b'
    }
  }
}

const { fps: canvasFps, requestDraw, size } = useCanvas(canvas, {
  continuous: false, name: '遗传算法',
  onFrame(ctx, w, h, t) {
    if (!population.length) {
      initPopulation()
    }

    if (running.value) {
      for (let i = 0; i < speed.value; i++) {
        evolve()
      }
    }

    render(ctx, w, h)

    if (running.value) requestDraw()
  },
})

function reset() {
  initPopulation()
  requestDraw()
}

watch([populationSize, mutationRate, crossoverRate, tournamentSize, eliteCount], () => {
  // 参数变化时继续进化
})

watch(running, () => {
  requestDraw()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)
  population = []
  best = null
})

setTimeout(reset, 100)
</script>

<style scoped>
canvas {
  width: 100%;
  height: clamp(320px, 54vh, 600px);
  touch-action: none;
}

.stats {
  display: flex;
  gap: 20px;
  padding: 12px;
  background: #111827;
  border-radius: 6px;
  margin-top: 8px;
}

.stat {
  font-size: 13px;
  color: #7e94b2;
}

.stat b {
  color: #47d9f2;
  font-family: monospace;
}
</style>
