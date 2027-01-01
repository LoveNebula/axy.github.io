<template>
  <DemoFrame title="兵棋推演 · 实时沙盘" color="#5b8cff" :fps="fps">
    <template #tools>
      <q-btn dense flat size="sm" :icon="running ? 'pause' : 'play_arrow'" @click="tick>0 && verdict()!=='交战中' ? restart() : running = !running">
        <q-tooltip>{{ running ? '暂停' : '开始推演' }}</q-tooltip>
      </q-btn>
      <q-btn dense flat size="sm" icon="skip_next" label="单步" :disable="tick>0 && verdict()!=='交战中'" @click="singleStep" />
      <q-slider v-model="speed" :min="1" :max="10" dense snap style="width: 110px" color="accent" />
      <span class="mono faint speed">×{{ speed }}</span>
      <q-btn dense flat size="sm" icon="restart_alt" @click="restart">
        <q-tooltip>重新开始</q-tooltip>
      </q-btn>
    </template>

    <div class="wg">
      <div class="wg-map">
        <canvas ref="canvas" @mousemove="onMove" @mouseleave="hover = null" @click="onClick" />
      </div>
      <aside class="wg-side thin-scroll">
        <div class="wg-tick">
          <div>
            <div class="faint">推演步</div>
            <div class="mono big">{{ tick }}</div>
          </div>
          <div class="bar">
            <div class="red" :style="{ width: redPct + '%' }" />
            <div class="blue" :style="{ width: bluePct + '%' }" />
          </div>
        </div>
        <div class="wg-units">
          <div class="side-h">红方 <span class="mono faint">{{ alive('red') }}</span></div>
          <div class="row-list">
            <div v-for="u in reds" :key="u.id" class="unit-row lk" :class="{ 'is-hot': selectedId === u.id, dead: u.hp <= 0 }"
              @click="selectedId = u.id" @mouseenter="hoverUnit = u.id" @mouseleave="hoverUnit = null">
              <span class="sym">{{ sym(u) }}</span><span class="name">{{ u.name }}</span>
              <span class="hp mono">{{ Math.max(0, Math.round(u.hp)) }}</span>
            </div>
          </div>
          <div class="side-h">蓝方 <span class="mono faint">{{ alive('blue') }}</span></div>
          <div class="row-list">
            <div v-for="u in blues" :key="u.id" class="unit-row lk" :class="{ 'is-hot': selectedId === u.id, dead: u.hp <= 0 }"
              @click="selectedId = u.id" @mouseenter="hoverUnit = u.id" @mouseleave="hoverUnit = null">
              <span class="sym b">{{ sym(u) }}</span><span class="name">{{ u.name }}</span>
              <span class="hp mono">{{ Math.max(0, Math.round(u.hp)) }}</span>
            </div>
          </div>
        </div>
        <div v-if="selected" class="wg-detail mono">
          <div class="faint">选中单位</div>
          <div>{{ selected.name }} · 地形 {{ terrainName(selected) }}</div>
          <div>位置 axial({{ selected.q }},{{ selected.r }})</div>
          <div>攻击 {{ selected.atk }} · 射程 {{ selected.range }} · HP {{ Math.max(0, Math.round(selected.hp)) }}</div>
        </div>
        <div class="wg-log">
          <div class="faint">战报</div>
          <div class="log-list thin-scroll">
            <div v-for="ev in logView" :key="ev.id" class="log-row" :class="ev.side">
              <span class="t">T{{ ev.tick }}</span>{{ ev.text }}
            </div>
          </div>
        </div>
      </aside>
    </div>

    <template #metrics>
      <div class="metric"><span class="k">推演步</span><span class="v mono">{{ tick }}</span></div>
      <div class="metric"><span class="k">红方</span><span class="v mono">{{ alive('red') }} / {{ reds.length }}</span></div>
      <div class="metric"><span class="k">蓝方</span><span class="v mono">{{ alive('blue') }} / {{ blues.length }}</span></div>
      <div class="metric"><span class="k">事件</span><span class="v mono">{{ events.length }}</span></div>
      <div class="metric"><span class="k">战况</span><span class="v">{{ verdict() }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup lang="ts">
import { param } from '@/lib/lab'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { useCanvas } from '@/lib/useCanvas'
import { buildGrid, cellAt, interpolatePositions, hexRound } from '@/lib/hex'
import { drawMap, fixedBoard, eventToHex } from '@/lib/hexRender'
import { palette } from '@/lib/theme'
import { createBattle, stepBattle, aliveCount, verdictOf } from '@/lib/battle'

const COLS = 26
const ROWS = 15

const canvas = ref(null)
const cells = shallowRef(buildGrid(COLS, ROWS, false, 11))
const background = fixedBoard(cells.value)
const view = { size: 18, ox: 0, oy: 0 }
const battle = shallowRef(null)
const events = shallowRef([])
const tick = ref(0)
const running = param('running', true)
const speed = param('speed', 3)
const selectedId = ref(null)
const hoverUnit = ref(null)
const hover = ref(null)
const power = param('power', 100)
const squad = param('squad', 6)
watch([power, squad], init)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let previous: { id:number; q:number; r:number }[] = []
let shown: { id:number; q:number; r:number; hp:number }[] = []
let seed = 42
function roll() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
function singleStep() {
  running.value = false
  acc = 0
  step()
  requestDraw()
}

let evId = 0
let acc = 0
let lastT = 0

function restart() { init(); running.value=true }
function init() {
  previous = []
  shown = []
  seed = 42
  lastT = 0
  requestDraw()
  battle.value = createBattle(cells.value, COLS)
  battle.value.units = battle.value.units.filter((_, index) => index % 6 < squad.value)
  for (const unit of battle.value.units) unit.atk = Math.round(unit.atk * power.value / 100)
  events.value = []
  tick.value = 0
  selectedId.value = null
  acc = 0
  log({ tick: 0, side: 'system', text: '想定加载完成，红蓝双方进入战场' })
}

function log(ev) {
  events.value = [...events.value.slice(-199), { ...ev, id: ++evId }]
}

function step() {
  const b = battle.value
  if (!b || (b.tick > 0 && verdictOf(b) !== '交战中')) return
  previous = running.value && !reducedMotion.matches
    ? b.units.map(({ id, q, r }) => ({ id, q, r }))
    : []
  for (const ev of stepBattle(cells.value, b, roll)) log(ev)
  tick.value = b.tick
  if (verdictOf(b) !== '交战中') running.value = false
}

const units = computed(() => battle.value?.units || [])
const reds = computed(() => units.value.filter((u) => u.side === 'red'))
const blues = computed(() => units.value.filter((u) => u.side === 'blue'))
const pct = (side) => {
  tick.value // 显式依赖推演步：单位血量在原地变更，需要 tick 变化来触发重算
  const total = (side === 'red' ? reds.value : blues.value).length || 1
  return (alive(side) / total) * 100
}
const alive = (side) => (battle.value ? aliveCount(battle.value, side) : 0)
const selected = computed(() => units.value.find((u) => u.id === selectedId.value) || null)
const redPct = computed(() => pct('red'))
const bluePct = computed(() => pct('blue'))
const logView = computed(() => [...events.value].reverse().slice(0, 60))
// battle 内部状态刻意不做深度响应式（性能考虑），因此战况在渲染时实时求值
const verdict = () => (battle.value ? verdictOf(battle.value) : '—')
const sym = (u) => (u.type === 'infantry' ? '×' : u.type === 'armor' ? '▬' : '●')
const terrainName = (u) => ({ 0: '平原', 1: '森林', 2: '丘陵', 3: '水域' })[cellAt(cells.value, u)?.terrain]

function onMove(e) { hover.value = eventToHex(e, canvas.value, view, false) }
function onClick(e) {
  const h = eventToHex(e, canvas.value, view, false)
  const u = shown.find(x => {
    const cell = hexRound(x)
    return x.hp>0 && cell.q === h.q && cell.r === h.r
  })
  selectedId.value = u ? u.id : null
}

const { fps, requestDraw } = useCanvas(canvas, {
  continuous: false,
  name: '推演沙盘',
  onFrame(ctx, w, h, t) {
    const dt = lastT ? Math.min(100, t - lastT) : 16
    lastT = t
    if (running.value) {
      acc += (dt * speed.value) / 120 // 速度 ×1 时约每 120ms 推进一步
      let guard = 0
      while (acc >= 1 && guard++ < 6) { acc -= 1; step() }
    }
    if (running.value) requestDraw()
    Object.assign(view, background(ctx, w, h, palette()))
    shown = interpolatePositions(running.value ? previous : [], units.value, acc)
    const list = shown.map(u => u.id === hoverUnit.value ? { ...u, highlight:true } : u)
    drawMap(ctx, w, h, cells.value, {
      ...view, flat: false, hover: hover.value, path: selected.value?.path || [], range: [],
      units: list, selectedUnit: selectedId.value,
    })
  },
})

watch([running,speed],()=>{previous=[];lastT=0;requestDraw()})
watch([hover,hoverUnit,selectedId],requestDraw)
onMounted(init)
</script>

<style scoped lang="scss">
.wg { display: grid; grid-template-columns: 1fr 280px; height: 460px; }
.wg-map canvas { width: 100%; height: 100%; cursor: pointer; }
.wg-side { border-left: 1px solid var(--border-soft); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; }
.wg-tick { display: flex; align-items: center; gap: 12px; }
.big { font-size: 22px; font-weight: 700; color: var(--text); }
.bar { flex: 1; height: 6px; border-radius: 4px; background: var(--border); display: flex; overflow: hidden; }
.bar .red { background: #f472b6; }
.bar .blue { background: #5b8cff; }
.side-h { font-size: 12px; font-weight: 700; color: var(--text-dim); margin-bottom: 4px; }
.row-list { display: flex; flex-direction: column; gap: 2px; margin-bottom: 8px; }
.unit-row { display: grid; grid-template-columns: 18px 1fr auto; gap: 6px; align-items: center; font-size: 12px; padding: 3px 6px; border-radius: 6px; border: 1px solid transparent; cursor: pointer; }
.unit-row:hover { background: var(--card-hover); }
.unit-row.dead { opacity: .35; }
.sym { color: #f472b6; font-weight: 700; }
.sym.b { color: #5b8cff; }
.hp { color: var(--text-faint); }
.wg-detail { font-size: 11px; color: var(--text-dim); padding: 8px 10px; border-radius: 8px; background: var(--bg-soft); display: flex; flex-direction: column; gap: 2px; }
.wg-log { flex: 1; min-height: 120px; display: flex; flex-direction: column; font-size: 11px; }
.log-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.log-row { padding: 2px 4px; border-radius: 4px; color: var(--text-dim); }
.log-row.red { border-left: 2px solid #f472b6; }
.log-row.blue { border-left: 2px solid #5b8cff; }
.log-row.system { border-left: 2px solid var(--text-faint); }
.log-row .t { color: var(--text-faint); margin-right: 6px; }
.speed { font-size: 11px; width: 32px; }
.metric { display: flex; gap: 6px; font-size: 12px; }
.metric .k { color: var(--text-faint); }
.metric .v { color: var(--text); }
@media (max-width: 900px) { .wg { grid-template-columns: 1fr; height: auto; } .wg-map { height: 320px; }
  .wg-log { flex: none; height: 170px; }
}
</style>
