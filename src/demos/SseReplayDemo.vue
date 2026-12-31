<template>
  <DemoFrame title="SSE 回放 · 分片 / 流控 / 索引同步" color="#f472b6" :fps="fps">
    <template #tools>
      <div class="ctl"><span class="faint">分片时长</span>
        <q-btn-toggle v-model="sliceMs" dense size="sm" unelevated toggle-color="accent"
          :options="[{ label: '200ms', value: 200 }, { label: '500ms', value: 500 }, { label: '1000ms', value: 1000 }]" />
      </div>
      <div class="ctl"><span class="faint">批量</span>
        <q-btn-toggle v-model="batch" dense size="sm" unelevated toggle-color="accent"
          :options="[{ label: '1', value: 1 }, { label: '2', value: 2 }, { label: '4', value: 4 }]" />
      </div>
      <q-toggle v-model="barrier" dense size="sm" label="全员同步" />
      <q-toggle v-model="slowC" dense size="sm" label="慢客户端 C" />
      <q-toggle v-model="jitter" dense size="sm" label="网络抖动" />
      <q-btn dense flat size="sm" icon="restart_alt" @click="reset"><q-tooltip>重新回放</q-tooltip></q-btn>
    </template>

    <div class="sse">
      <!-- 服务端 -->
      <section class="seg-col server">
        <div class="col-h">服务端 · 分片推送 <span class="mono faint">{{ slices.length }} 切片</span></div>
        <div class="server-bar">
          <div v-for="s in slices" :key="s.index" class="seg" :class="{ done: maxCursor > s.index }" />
        </div>
        <div class="kv mono"><span>已推送至</span><span>#{{ maxCursor }} / {{ slices.length }}</span></div>
        <div class="kv mono"><span>时钟</span><span>{{ sliceMs }}ms × 批量 {{ batch }}</span></div>
        <div class="kv mono"><span>暂停信令</span><span>{{ pauseCount }} 次</span></div>
        <div class="kv mono"><span>同步锚点</span><span class="anchor">#{{ anchor }}</span></div>
        <div class="sync" :class="{ ok: synced }">
          <q-icon :name="synced ? 'check_circle' : 'hourglass_empty'" />
          {{ synced ? `全员切片索引同步（偏差 ≤ ${SYNC_TOLERANCE}）` : `等待慢客户端，偏差 ${spread}` }}
        </div>
      </section>

      <!-- 通道 -->
      <section class="seg-col channel">
        <div class="col-h">通道 <span class="faint">在途切片</span></div>
        <div class="lanes">
          <div v-for="c in clients" :key="c.id" class="lane">
            <span class="lid mono">{{ c.id }}</span>
            <div class="pipe">
              <div class="rail" />
              <div v-for="(p, i) in c.inflight" :key="i" class="pkt" :style="{ left: (p.t * 100) + '%' }" />
            </div>
            <div class="sig" :class="c.signal">
              {{ c.signal === 'pause' ? '◀ pause' : c.signal === 'resume' ? 'resume ▶' : '' }}
            </div>
          </div>
        </div>
        <div class="faint chan-note">切片经通道延迟后进入客户端缓冲区；缓冲越线 → 回发流控信令</div>
      </section>

      <!-- 客户端 -->
      <section class="seg-col clients">
        <div class="col-h">客户端 ×3 <span class="faint">缓冲区 / 高低水位 / 已应用切片</span></div>
        <div v-for="c in clients" :key="c.id" class="client lk" :class="{ hot: c.id === 'A' }">
          <div class="c-top">
            <span class="cid mono">{{ c.id }}</span>
            <span class="mono faint">{{ c.rate.toFixed(1) }} 切片/秒</span>
            <span class="state" :class="c.state">{{ stateLabel(c) }}</span>
          </div>
          <div class="buf">
            <div v-for="i in HWM_MAX" :key="i" class="slot" :class="{ fill: c.buffer.length >= i, over: i > highWater && c.buffer.length >= i }" />
            <div class="mark hwm" :style="{ left: (highWater / HWM_MAX * 100) + '%' }"><span>HWM</span></div>
            <div class="mark lwm" :style="{ left: (lowWater / HWM_MAX * 100) + '%' }"><span>LWM</span></div>
          </div>
          <div class="c-bot mono">
            <span>缓冲 {{ c.buffer.length }}</span>
            <span>已应用 #{{ c.applied }}</span>
            <span v-if="c.applied - anchor > 0" class="ahead">领先 {{ c.applied - anchor }}</span>
          </div>
        </div>
      </section>
    </div>

    <!-- 回放画面：客户端 A -->
    <div class="replay">
      <div class="replay-head">
        <span class="faint">客户端 A 回放画面</span>
        <span class="mono">切片 #{{ clientA.applied }} · 推演步 T{{ currentSlice?.tick ?? 0 }}</span>
        <q-linear-progress :value="slices.length ? clientA.applied / slices.length : 0" color="accent" size="4px" style="width: 220px" />
      </div>
      <div class="replay-body">
        <canvas ref="canvas" />
        <div class="flash mono thin-scroll">
          <div v-for="ev in recentEvents" :key="ev.id" class="ev" :class="ev.side">T{{ ev.tick }} {{ ev.text }}</div>
        </div>
      </div>
      <div class="rates">
        <span class="faint">客户端 A 处理速度</span>
        <q-slider v-model="rateA" :min="1" :max="20" dense snap color="accent" style="width: 180px" />
        <span class="mono faint">{{ rateA }} 切片/秒</span>
        <span class="faint" style="margin-left: 12px">高水位</span>
        <q-slider v-model="highWater" :min="3" :max="HWM_MAX" dense snap color="secondary" style="width: 120px" />
      </div>
    </div>

    <template #metrics>
      <div class="metric"><span class="k">切片</span><span class="v mono">{{ clientA.applied }} / {{ slices.length }}</span></div>
      <div class="metric"><span class="k">暂停/恢复</span><span class="v mono">{{ pauseCount }} / {{ resumeCount }}</span></div>
      <div class="metric"><span class="k">A 缓冲</span><span class="v mono">{{ clientA.buffer.length }}</span></div>
      <div class="metric"><span class="k">同步</span><span class="v" :class="{ ok: synced }">{{ synced ? '同步' : `偏差 ${spread}` }}</span></div>
      <div class="metric"><span class="k">服务端</span><span class="v mono">{{ serverDone ? '已发完' : '推送中' }}</span></div>
    </template>
  </DemoFrame>
</template>

<script setup>
import { param } from '@/lib/lab'
import { computed, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { useCanvas } from '@/lib/useCanvas'
import { buildGrid, hexToPixel } from '@/lib/hex'
import { drawMap, fitGrid } from '@/lib/hexRender'
import { palette, alpha } from '@/lib/theme'
import { recordBattle } from '@/lib/battle'

const COLS = 26
const ROWS = 15
const HWM_MAX = 12
const SYNC_TOLERANCE = 2

const cells = shallowRef(buildGrid(COLS, ROWS, false, 11))
const recording = shallowRef({ slices: [] })
const slices = computed(() => recording.value.slices)

// ---- 可调参数 ----
const running = param('running', true)
const sliceMs = param('sliceMs', 200)
const batch = param('batch', 2)
const rateA = param('rateA', 6)
const highWater = param('highWater', 8)
const slowC = param('slowC', true)
const barrier = param('barrier', true)
const jitter = param('jitter', false)
const lowWater = computed(() => Math.max(1, Math.floor(highWater.value / 2)))

// ---- 流模型 ----
function makeClients() {
  return [
    { id: 'A', rate: rateA.value, latency: 60, cursor: 0, applied: 0, buffer: [], inflight: [], acc: 0, paused: false, signal: '', signalT: 0, state: 'run' },
    { id: 'B', rate: 9, latency: 120, cursor: 0, applied: 0, buffer: [], inflight: [], acc: 0, paused: false, signal: '', signalT: 0, state: 'run' },
    { id: 'C', rate: 2.2, latency: 220, cursor: 0, applied: 0, buffer: [], inflight: [], acc: 0, paused: false, signal: '', signalT: 0, state: 'run' },
  ]
}
const model = reactive({ clients: makeClients(), serverAcc: 0, clock: 0, pauseCount: 0, resumeCount: 0 })
const pauseCount = computed(() => model.pauseCount)
const resumeCount = computed(() => model.resumeCount)
const clientA = computed(() => model.clients[0])
const clients = computed(() => model.clients)

const anchor = computed(() => Math.min(...model.clients.map((c) => c.applied)))
const maxCursor = computed(() => Math.max(...model.clients.map((c) => c.cursor)))
const spread = computed(() => Math.max(...model.clients.map((c) => c.applied)) - anchor.value)
const synced = computed(() => spread.value <= SYNC_TOLERANCE)
const serverDone = computed(() => model.clients.every((c) => c.cursor >= slices.value.length))
const currentSlice = computed(() => slices.value[clientA.value.applied - 1] || null)
const recentEvents = shallowRef([])
let evId = 0
const view = { size: 18, ox: 0, oy: 0 }
const flash = { tick: 0, events: [] }

function reset() {
  model.clients = makeClients()
  model.serverAcc = 0
  model.clock = 0
  model.pauseCount = 0
  model.resumeCount = 0
  recentEvents.value = []
}
watch([slowC, jitter], () => reset())
watch(rateA, (v) => { model.clients[0].rate = v })

function stateLabel(c) {
  if (c.applied >= slices.value.length) return '回放完成'
  if (c.paused) return '已请求暂停'
  if (!c.buffer.length) return '等待切片'
  return '消费中'
}

const latencyOf = (c) => (jitter.value ? c.latency * (0.5 + Math.random() * 2) : c.latency)

/** 推进流模型一帧 */
function advance(dt) {
  const total = slices.value.length
  const clients = model.clients
  // 1) 服务端时钟：每 sliceMs 向未暂停的客户端推送最多 batch 个切片（受全员同步屏障约束）
  model.serverAcc += dt
  const period = sliceMs.value
  while (model.serverAcc >= period) {
    model.serverAcc -= period
    for (const c of clients) {
      if (c.paused || c.cursor >= total) continue
      if (barrier.value) {
        // 屏障：任何客户端不得领先最慢者超过容差，保证全员切片索引同步
        const minApplied = Math.min(...clients.map((o) => o.applied))
        if (c.cursor >= minApplied + SYNC_TOLERANCE + highWater.value) continue
      }
      for (let i = 0; i < batch.value && c.cursor < total; i++) {
        c.inflight.push({ t: 0, dur: latencyOf(c), slice: c.cursor++ })
      }
    }
  }
  // 2) 传输中：切片经过延迟后进入客户端缓冲区
  for (const c of clients) {
    for (const p of c.inflight) p.t += dt / p.dur
    const arrived = c.inflight.filter((p) => p.t >= 1)
    c.inflight = c.inflight.filter((p) => p.t < 1)
    c.buffer.push(...arrived.map((p) => p.slice))
  }
  // 3) 客户端按自身处理速度消费切片
  for (const c of clients) {
    c.acc += (c.rate * dt) / 1000
    while (c.acc >= 1 && c.buffer.length) {
      c.acc -= 1
      const idx = c.buffer.shift()
      c.applied = idx + 1
      if (c.id === 'A') {
        const s = slices.value[idx]
        if (s.events.length) {
          flash.tick = 0
          flash.events = s.events
          recentEvents.value = [...s.events.map((e) => ({ ...e, id: ++evId })), ...recentEvents.value].slice(0, 40)
        }
      }
    }
    // 4) 双向流控：高水位 → 发送暂停；低水位 → 发送恢复
    if (!c.paused && c.buffer.length >= highWater.value) { c.paused = true; c.signal = 'pause'; c.signalT = 0; model.pauseCount++ }
    else if (c.paused && c.buffer.length <= lowWater.value) { c.paused = false; c.signal = 'resume'; c.signalT = 0; model.resumeCount++ }
    if (c.signalT < 1) c.signalT = Math.min(1, c.signalT + dt / 600)
    else c.signal = ''
    c.state = c.buffer.length ? 'run' : 'wait'
  }
  flash.tick += dt
}

const canvas = ref(null)
const { fps } = useCanvas(canvas, {
  continuous: true,
  name: 'SSE 回放',
  onFrame(ctx, w, h, t) {
    const dt = Math.min(50, t - (advance.lastT || t))
    advance.lastT = t
    Object.assign(view, fitGrid(w, h, cells.value, false))
    if (running.value) advance(dt)
    const s = currentSlice.value
    drawMap(ctx, w, h, cells.value, {
      ...view, flat: false, pal: palette(), hover: null, path: [], range: [], units: s ? s.units : [],
    })
    // 新到切片的交火闪烁
    if (s && flash.events.length && flash.tick < 600) {
      const a = 1 - flash.tick / 600
      ctx.lineWidth = 2
      const toPx = (h) => { const p = hexToPixel(h, view.size, false); return { x: p.x + view.ox, y: p.y + view.oy } }
      for (const e of flash.events) {
        if (!e.target) continue
        const from = toPx(e), to = toPx(e.target)
        ctx.beginPath()
        ctx.moveTo(from.x, from.y)
        ctx.lineTo(to.x, to.y)
        ctx.strokeStyle = alpha(e.side === 'red' ? '#f472b6' : '#5b8cff', a)
        ctx.stroke()
      }
    }
  },
})

onMounted(() => {
  recording.value = recordBattle(cells.value, COLS, 360, 3)
})
</script>

<style scoped lang="scss">
.sse { display: grid; grid-template-columns: 236px minmax(180px, 1fr) 336px; height: 320px; border-bottom: 1px solid var(--border-soft); }
.seg-col { padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.seg-col + .seg-col { border-left: 1px solid var(--border-soft); }
.col-h { font-size: 12px; font-weight: 700; color: var(--text-dim); display: flex; justify-content: space-between; }
.server-bar { display: flex; gap: 1px; height: 14px; flex-wrap: wrap; }
.seg { width: 6px; height: 6px; border-radius: 2px; background: var(--border); }
.seg.done { background: var(--accent); }
.kv { display: flex; justify-content: space-between; font-size: 11px; color: var(--text); }
.kv span:first-child { color: var(--text-faint); }
.anchor { color: var(--accent); font-weight: 700; }
.sync { margin-top: auto; font-size: 11px; padding: 6px 8px; border-radius: 6px; display: flex; gap: 6px; align-items: center; background: var(--bg-soft); color: var(--warning); }
.sync.ok { color: var(--positive); }
.lanes { display: flex; flex-direction: column; gap: 14px; flex: 1; justify-content: center; }
.lane { display: grid; grid-template-columns: 14px 1fr 66px; align-items: center; gap: 8px; }
.lid { font-size: 11px; color: var(--text-dim); font-weight: 700; }
.pipe { position: relative; height: 12px; border-radius: 6px; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.rail { position: absolute; left: 6px; right: 6px; top: 50%; height: 1px; background: var(--border); }
.pkt { position: absolute; top: 2px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent); }
.sig { font-size: 10px; height: 14px; color: var(--text-faint); font-family: monospace; text-align: right; white-space: nowrap; }
.chan-note { font-size: 10px; line-height: 1.5; }
.sig.pause { color: var(--negative); }
.sig.resume { color: var(--positive); }
.clients { gap: 6px; }
.client { padding: 8px; border-radius: 8px; border: 1px solid var(--border-soft); }
.client.hot { border-color: var(--accent); }
.c-top { display: flex; justify-content: space-between; font-size: 11px; align-items: center; }
.cid { font-weight: 700; color: var(--text); }
.state { padding: 1px 6px; border-radius: 10px; font-size: 10px; background: var(--bg-soft); color: var(--text-dim); }
.state.run { color: var(--positive); }
.buf { position: relative; display: flex; gap: 2px; margin: 8px 0 16px; height: 10px; }
.slot { flex: 1; border-radius: 2px; background: var(--border-soft); }
.slot.fill { background: var(--accent); }
.slot.over { background: var(--negative); }
.mark { position: absolute; top: -3px; width: 1px; height: 16px; background: var(--text-faint); }
.mark span { position: absolute; top: 15px; left: -6px; font-size: 9px; color: var(--text-faint); white-space: nowrap; }
.c-bot { display: flex; gap: 10px; font-size: 10px; color: var(--text-dim); }
.ahead { color: var(--warning); }
.replay { padding: 12px 16px; }
.replay-head { display: flex; gap: 14px; align-items: center; font-size: 12px; margin-bottom: 8px; }
.replay-body { display: grid; grid-template-columns: 1fr 260px; gap: 12px; }
canvas { width: 100%; height: 300px; border-radius: 10px; }
.flash { height: 300px; overflow-y: auto; font-size: 11px; padding: 8px; border-radius: 10px; background: var(--bg-soft); display: flex; flex-direction: column; gap: 3px; }
.ev { padding: 2px 6px; border-radius: 4px; color: var(--text-dim); }
.ev.red { border-left: 2px solid #f472b6; }
.ev.blue { border-left: 2px solid #5b8cff; }
.rates { display: flex; align-items: center; gap: 10px; font-size: 12px; margin-top: 6px; }
.ctl { display: flex; align-items: center; gap: 6px; font-size: 11px; }
.metric { display: flex; gap: 6px; font-size: 12px; }
.metric .k { color: var(--text-faint); }
.metric .v { color: var(--text); }
.v.ok { color: var(--positive); }
@media (max-width: 1130px) { .sse { grid-template-columns: 1fr; height: auto; } .replay-body { grid-template-columns: 1fr; } }
</style>
