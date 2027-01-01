<template>
  <DemoFrame title="Canvas · 排序算法竞赛" :fps="fps">
    <template #tools>
      <q-btn flat dense icon="play_arrow" label="开始" @click="start" :disable="running" />
      <q-btn flat dense icon="pause" label="暂停" @click="pause" :disable="!running" />
      <q-btn flat dense icon="refresh" label="重置" @click="reset" />
    </template>
    <div class="sorting-container">
      <div v-for="(algo, idx) in algorithms" :key="algo.name" class="algo-panel">
        <div class="algo-header">
          <span class="algo-name">{{ algo.displayName }}</span>
          <span class="algo-stats">
            比较: {{ algo.comparisons }} | 交换: {{ algo.swaps }} | {{ algo.finished ? '完成' : '进行中' }}
          </span>
        </div>
        <canvas :ref="el => setCanvas(el, idx)" class="algo-canvas" />
      </div>
    </div>
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount, onMounted } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

const dataSize = param('dataSize', 50)
const distribution = param('distribution', 'random')
const animationSpeed = param('animationSpeed', 10)

const fps = ref(0)
const running = ref(false)
const canvases: HTMLCanvasElement[] = []

// 算法状态
interface AlgoState {
  name: string
  displayName: string
  data: number[]
  comparisons: number
  swaps: number
  finished: boolean
  generator: Generator<void> | null
  color: string
}

const algorithms = ref<AlgoState[]>([
  { name: 'bubble', displayName: '冒泡排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#ff6b6b' },
  { name: 'selection', displayName: '选择排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#4ecdc4' },
  { name: 'insertion', displayName: '插入排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#45b7d1' },
  { name: 'merge', displayName: '归并排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#f7b731' },
  { name: 'quick', displayName: '快速排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#5f27cd' },
  { name: 'heap', displayName: '堆排序', data: [], comparisons: 0, swaps: 0, finished: false, generator: null, color: '#00d2d3' },
])

function setCanvas(el: any, idx: number) {
  if (el) canvases[idx] = el
}

// 生成数据
function generateData(): number[] {
  const n = dataSize.value
  const data: number[] = []

  switch (distribution.value) {
    case 'random':
      for (let i = 0; i < n; i++) data.push(Math.random())
      break
    case 'nearly':
      for (let i = 0; i < n; i++) data.push(i / n)
      // 交换少量元素
      for (let i = 0; i < n * 0.1; i++) {
        const a = Math.floor(Math.random() * n)
        const b = Math.floor(Math.random() * n)
        ;[data[a], data[b]] = [data[b], data[a]]
      }
      break
    case 'reversed':
      for (let i = 0; i < n; i++) data.push(1 - i / n)
      break
    case 'duplicates':
      for (let i = 0; i < n; i++) data.push(Math.floor(Math.random() * 5) / 5)
      break
  }

  return data
}

// 排序算法生成器
function* bubbleSort(state: AlgoState): Generator<void> {
  const arr = state.data
  const n = arr.length
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      state.comparisons++
      yield
      if (arr[j] > arr[j + 1]) {
        ;[arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]
        state.swaps++
        yield
      }
    }
  }
  state.finished = true
}

function* selectionSort(state: AlgoState): Generator<void> {
  const arr = state.data
  const n = arr.length
  for (let i = 0; i < n - 1; i++) {
    let minIdx = i
    for (let j = i + 1; j < n; j++) {
      state.comparisons++
      yield
      if (arr[j] < arr[minIdx]) minIdx = j
    }
    if (minIdx !== i) {
      ;[arr[i], arr[minIdx]] = [arr[minIdx], arr[i]]
      state.swaps++
      yield
    }
  }
  state.finished = true
}

function* insertionSort(state: AlgoState): Generator<void> {
  const arr = state.data
  const n = arr.length
  for (let i = 1; i < n; i++) {
    const key = arr[i]
    let j = i - 1
    while (j >= 0) {
      state.comparisons++
      yield
      if (arr[j] > key) {
        arr[j + 1] = arr[j]
        state.swaps++
        yield
        j--
      } else break
    }
    arr[j + 1] = key
  }
  state.finished = true
}

function* mergeSort(state: AlgoState): Generator<void> {
  const arr = state.data

  function* merge(left: number, mid: number, right: number): Generator<void> {
    const temp: number[] = []
    let i = left, j = mid + 1

    while (i <= mid && j <= right) {
      state.comparisons++
      yield
      if (arr[i] <= arr[j]) {
        temp.push(arr[i++])
      } else {
        temp.push(arr[j++])
      }
    }
    while (i <= mid) temp.push(arr[i++])
    while (j <= right) temp.push(arr[j++])

    for (let k = 0; k < temp.length; k++) {
      arr[left + k] = temp[k]
      state.swaps++
      yield
    }
  }

  function* sort(left: number, right: number): Generator<void> {
    if (left < right) {
      const mid = Math.floor((left + right) / 2)
      yield* sort(left, mid)
      yield* sort(mid + 1, right)
      yield* merge(left, mid, right)
    }
  }

  yield* sort(0, arr.length - 1)
  state.finished = true
}

function* quickSort(state: AlgoState): Generator<void> {
  const arr = state.data

  function* partition(low: number, high: number): Generator<void, number> {
    const pivot = arr[high]
    let i = low - 1

    for (let j = low; j < high; j++) {
      state.comparisons++
      yield
      if (arr[j] < pivot) {
        i++
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
        state.swaps++
        yield
      }
    }
    ;[arr[i + 1], arr[high]] = [arr[high], arr[i + 1]]
    state.swaps++
    yield
    return i + 1
  }

  function* sort(low: number, high: number): Generator<void> {
    if (low < high) {
      const pi = yield* partition(low, high)
      yield* sort(low, pi - 1)
      yield* sort(pi + 1, high)
    }
  }

  yield* sort(0, arr.length - 1)
  state.finished = true
}

function* heapSort(state: AlgoState): Generator<void> {
  const arr = state.data
  const n = arr.length

  function* heapify(size: number, root: number): Generator<void> {
    let largest = root
    const left = 2 * root + 1
    const right = 2 * root + 2

    if (left < size) {
      state.comparisons++
      yield
      if (arr[left] > arr[largest]) largest = left
    }
    if (right < size) {
      state.comparisons++
      yield
      if (arr[right] > arr[largest]) largest = right
    }

    if (largest !== root) {
      ;[arr[root], arr[largest]] = [arr[largest], arr[root]]
      state.swaps++
      yield
      yield* heapify(size, largest)
    }
  }

  // 建堆
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
    yield* heapify(n, i)
  }

  // 排序
  for (let i = n - 1; i > 0; i--) {
    ;[arr[0], arr[i]] = [arr[i], arr[0]]
    state.swaps++
    yield
    yield* heapify(i, 0)
  }

  state.finished = true
}

const sortFunctions: Record<string, (state: AlgoState) => Generator<void>> = {
  bubble: bubbleSort,
  selection: selectionSort,
  insertion: insertionSort,
  merge: mergeSort,
  quick: quickSort,
  heap: heapSort,
}

function reset() {
  running.value = false
  const baseData = generateData()

  for (const algo of algorithms.value) {
    algo.data = [...baseData]
    algo.comparisons = 0
    algo.swaps = 0
    algo.finished = false
    algo.generator = null
  }

  render()
}

function start() {
  running.value = true

  for (const algo of algorithms.value) {
    if (!algo.generator && !algo.finished) {
      algo.generator = sortFunctions[algo.name](algo)
    }
  }

  animate()
}

function pause() {
  running.value = false
}

let animationId = 0
let disposed = false

function animate() {
  if (disposed || !running.value) return

  let allFinished = true

  for (let step = 0; step < animationSpeed.value; step++) {
    for (const algo of algorithms.value) {
      if (algo.generator && !algo.finished) {
        const result = algo.generator.next()
        if (result.done) {
          algo.finished = true
          algo.generator = null
        }
        allFinished = false
      }
    }
  }

  render()

  if (!allFinished) {
    animationId = requestAnimationFrame(animate)
  } else {
    running.value = false
  }
}

function render() {
  if (disposed) return

  for (let idx = 0; idx < algorithms.value.length; idx++) {
    const algo = algorithms.value[idx]
    const canvas = canvases[idx]
    if (!canvas) continue

    const ctx = canvas.getContext('2d')
    if (!ctx) continue

    const w = canvas.width = canvas.offsetWidth
    const h = canvas.height = 120

    ctx.fillStyle = '#0a0e1a'
    ctx.fillRect(0, 0, w, h)

    const n = algo.data.length
    const barWidth = w / n
    const maxVal = Math.max(...algo.data, 1)

    for (let i = 0; i < n; i++) {
      const barHeight = (algo.data[i] / maxVal) * (h - 10)
      ctx.fillStyle = algo.finished ? '#4a7c59' : algo.color
      ctx.fillRect(i * barWidth + 1, h - barHeight, barWidth - 2, barHeight)
    }
  }
}

watch([dataSize, distribution], () => {
  reset()
})

onMounted(() => {
  reset()
})

onBeforeUnmount(() => {
  disposed = true
  running.value = false
  cancelAnimationFrame(animationId)
  for (const algo of algorithms.value) {
    algo.generator = null
    algo.data = []
  }
})
</script>

<style scoped>
.sorting-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 12px;
  padding: 12px;
  background: #0a0e1a;
  border-radius: 8px;
}

.algo-panel {
  background: #111827;
  border-radius: 6px;
  overflow: hidden;
}

.algo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #1a2332;
  font-size: 12px;
}

.algo-name {
  font-weight: 600;
  color: #e2edff;
}

.algo-stats {
  color: #7e94b2;
  font-size: 11px;
}

.algo-canvas {
  width: 100%;
  height: 120px;
  display: block;
}
</style>
