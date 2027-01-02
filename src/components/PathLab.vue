<template>
  <section id="lab">
    <div class="eyebrow">Algorithm lab · A*</div>
    <h2>最近的路，代价最低吗？</h2>
    <div class="experiment surf">
      <div class="map">
        <div class="row items-center justify-between q-px-md q-pt-md">
          <strong>六边形路径对照</strong>
          <q-btn flat dense round icon="refresh" aria-label="重置地形成本" @click="cost = 3" />
        </div>
        <svg viewBox="-30 -28 466 244" role="img" aria-label="橙色虚线为最少步数路线，蓝色实线为按地形成本计算的路线">
          <polygon v-for="cell in grid" :key="cell.key" :points="cell.points" :class="{ hill: cell.hill }" />
          <polyline :points="weighted.points" class="optimal" />
          <polyline :points="direct.points" class="direct" />
          <g v-for="cell in [start, goal]" :key="cell.key">
            <circle :cx="cell.x" :cy="cell.y" r="15" fill="#3155bc" />
            <text :x="cell.x" :y="cell.y + 5">{{ cell === start ? '起' : '终' }}</text>
          </g>
        </svg>
        <div class="legend"><span>普通格 · 1</span><span>山地 · {{ cost }}</span></div>
      </div>
      <div class="controls">
        <div class="row justify-between"><strong>进入一格山地的成本</strong><b class="mono">{{ cost }}</b></div>
        <q-slider v-model="cost" :min="1" :max="6" :step="1" markers snap label aria-label="山地成本" />
        <div v-for="route in [direct, weighted]" :key="route.name" class="result">
          <strong>{{ route.name }}</strong><span>{{ route.steps }} 步</span><b>成本 {{ route.total }}</b>
        </div>
        <p aria-live="polite">{{ conclusion }}</p>
        <q-expansion-item dense icon="functions" label="A* 如何选择下一格？">
          <p>优先探索 f = g + h 最小的格子。g 是从起点走到当前格的累计成本，h 是到终点的六边形距离。这里每步至少花费 1，所以 h 不会高估剩余成本。</p>
          <p>两次搜索使用相同起终点。等权搜索扩展了 {{ direct.visited }} 个格子，加权搜索扩展了 {{ weighted.visited }} 个。表中的成本都按真实地形重新计算，不计起点。</p>
        </q-expansion-item>
        <q-btn flat color="primary" no-caps icon-right="arrow_forward" label="进入网格引擎，自定义障碍" to="/lab/hexgrid" />
      </div>
    </div>
    <q-list bordered separator class="notes surf">
      <q-expansion-item v-for="note in notes" :key="note.id" :icon="note.icon" :label="note.title" :caption="note.caption">
        <div class="q-px-lg q-pb-md">
          <p>{{ note.body }}</p>
          <q-btn flat color="primary" icon-right="open_in_new" :label="note.action" :to="'/case/' + note.id" />
        </div>
      </q-expansion-item>
    </q-list>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { hexKey, hexToPixel, hexCorners, findPath, cellAt } from '@/lib/hex'

const cost = ref(3)
const coords = points => points.map(p => [p.x, p.y].join(',')).join(' ')
const grid = Array.from({ length: 45 }, (_, i) => {
  const r = Math.floor(i / 9)
  const q = i % 9 - Math.floor(r / 2)
  const center = hexToPixel({ q, r }, 27)
  return { q, r, ...center, key: hexKey(q, r), hill: r === 2 && q >= 2 && q <= 4,
    points: coords(hexCorners(center, 25)) }
})
const cells = new Map(grid.map(c => [c.key, c]))
const start = grid[18], goal = grid[26]
const terrain = c => c.hill ? cost.value : 1

function route(name, evaluate) {
  const { path, visited } = findPath(cells, start, goal, evaluate)
  const points = path.map(p => cellAt(cells, p))
  return { name, visited, points: coords(points), steps: path.length - 1,
    total: points.slice(1).reduce((sum, c) => sum + terrain(c), 0) }
}
const direct = computed(() => route('最少步数', () => 1))
const weighted = computed(() => route('最低成本', terrain))
const conclusion = computed(() => {
  const a = direct.value, b = weighted.value
  return a.total === b.total ? '两条路线重合。试着提高山地成本，观察蓝线何时绕行。'
    : '绕开山地多走 ' + (b.steps - a.steps) + ' 步，总成本降低 ' + (a.total - b.total) + '。'
})
const notes = [
  { id: 'relation-graph', icon: 'hub', title: '图谱缩放后，鼠标怎样找到节点？', caption: 'Canvas · Web Worker · 四叉树',
    body: '先从指针位置减去画布偏移和平移量，再除以缩放倍数，得到布局坐标。用四叉树查询附近节点，省去逐点计算距离。布局线程传回新坐标后，旧索引会失效，下一次拾取时才重建。试着放大到 1.4 倍以上，观察度数至少为 8 的节点标签。', action: '体验图谱拾取' },
  { id: 'sse-replay', icon: 'sync_alt', title: '回放时，慢客户端会拖住其他人吗？', caption: '事件流 · 高低水位 · 同步锚点',
    body: '将一个客户端的处理速度调低，观察它的缓冲区和暂停信令。缓冲达到高水位后暂停推送，回落到低水位再恢复。两个阈值之间留出空间，能减少临界值附近的频繁启停。演示用浏览器定时器模拟推送。', action: '调节回放速度' },
  { id: 'remote-sensing', icon: 'satellite_alt', title: '两期影像出现偏移，如何排查？', caption: 'Web GIS · 坐标参考系 · 像素配准',
    body: '先选道路交叉口等稳定控制点，核对坐标系、经纬度顺序和影像范围。若边界对齐而像素错位，再检查像元大小、行列方向和重采样。卷帘只改变可见范围，无法修复配准误差。可在 MapLibre 地图下方导入两期正北向 WGS84 GeoTIFF，在重叠区域检查对应位置。', action: '查看影像对照' },
]
</script>

<style scoped>
#lab { max-width: 1400px; padding: 56px 24px 0; margin: auto; }
h2 { margin: 6px 0 24px; font-size: clamp(22px, 3vw, 32px); font-weight: 700; line-height: 1.4; }
.experiment { display: grid; grid-template-columns: 1.3fr 1fr; overflow: hidden; }
.map { background: radial-gradient(ellipse at top, #5183ff22, transparent), var(--bg-soft); padding: 12px; }
svg { width: 100%; max-height: 315px; display: block; margin: 12px auto; }
polygon { fill: #609aff18; stroke: #689aff55; }
.hill { fill: #f49b3133; stroke: #f49b31; }
polyline { fill: none; stroke-linejoin: round; }
.optimal { stroke: var(--accent); stroke-width: 6; }
.direct { stroke: #ef9135; stroke-width: 3; stroke-dasharray: 6 5; }
text { fill: white; font-size: 14px; text-anchor: middle; }
.legend { display: flex; justify-content: center; gap: 24px; font-size: 13px; }
.legend span::before { content: ''; display: inline-block; width: 12px; height: 12px; border: 1px solid #689aff; margin-right: 6px; }
.legend span:last-child::before { border-color: #f49b31; background: #f49b3133; }
.controls { padding: clamp(16px, 3vw, 36px); }
.result { display: grid; grid-template-columns: 1.35fr 1fr 1fr; align-items: center; margin-top: 14px; }
.result strong::before { content: ''; display: inline-block; width: 18px; margin-right: 8px; vertical-align: middle; border-top: 3px solid var(--accent); }
.result:has(+ .result) strong::before { border-top: 3px dashed #ef9135; }
p { line-height: 1.85; color: var(--text-dim); margin: 16px 0; }
.notes { margin-top: 16px; }
.notes :deep(.q-item) { padding-block: 18px; }
.notes :deep(.q-icon) { color: var(--accent); }
.notes :deep(.q-item__label--caption) { color: var(--text-dim); }
@media(max-width: 800px) {
  #lab { padding: 36px 14px 0; }
  .experiment { grid-template-columns: minmax(0, 1fr); }
  .result { font-size: 13px; }
}
</style>
