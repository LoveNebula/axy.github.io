import { buildGrid } from './hex.ts'
import { recordBattle } from './battle.ts'

export function fixture() {
  let seed = 42
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  // Preserve discrete combat events, stretching only movement between adjacent ticks.
  const data = recordBattle(buildGrid(26, 15, false, 11), 26, 360, 1, random)
  const active = []
  let previous = data.initial
  for (const frame of data.slices) {
    const moving = frame.units.some((u, j) => u.q !== previous[j].q || u.r !== previous[j].r)
    if (moving || frame.events.length) active.push({ frame, previous, moving })
    previous = frame.units
  }
  const moves = active.filter(a => a.moving).length
  const extra = 120 - active.length
  const slices = []
  let moved = 0
  for (const { frame, previous, moving } of active) {
    if (moving) {
      const count = Math.floor((moved + 1) * extra / moves) - Math.floor(moved * extra / moves)
      moved++
      for (let k = 1; k <= count; k++) {
        const t = k / (count + 1)
        const units = previous.map((u, j) => ({
          ...u, q: u.q + (frame.units[j].q - u.q) * t, r: u.r + (frame.units[j].r - u.r) * t,
        }))
        slices.push({ index: slices.length, tick: frame.tick - 1, units, events: [] })
      }
    }
    slices.push({ ...frame, index: slices.length })
  }
  return { ...data, slices }
}

// Every tenth frame is independently decodable. IDs are stable within one recording.
export function encode({ initial, slices }) {
  let before = initial
  return slices.map(({ units, ...meta }, i) => {
    const key = i % 10 === 0
    const changes = key ? units : units.flatMap(({ q, r, hp }, j) => {
      const old = before[j]
      return old.q === q && old.r === r && old.hp === hp ? [] : [[j, q, r, hp]]
    })
    before = units
    return { ...meta, key, changes }
  })
}

export function decode(previous, frame) {
  const { changes, key, ...meta } = frame
  const units = key ? changes.map(u => ({ ...u })) : previous.slice()
  if (!key) for (const [j, q, r, hp] of changes) units[j] = { ...units[j], q, r, hp }
  return { ...meta, units }
}

// Reconstruct from a separate wire archive, never from the potentially damaged display cache.
export function restoreFrame(wire, index) {
  let start = index
  while (start > 0 && !wire[start].key) start--
  let state
  for (let i = start; i <= index; i++) state = decode(state?.units, wire[i])
  return state
}

export function advanceQueues(clients, dt, limit, tolerance, onApply, stats) {
  const anchor = Math.min(...clients.map(c => c.applied))
  for (const c of clients) {
    for (const p of c.inflight) p.t += dt / p.dur
    for (const p of c.inflight) {
      if (p.t < 1) continue
      if (p.slice < c.applied || c.buffer.includes(p.slice)) { stats.duplicates++; continue }
      if (p.slice !== c.applied + c.buffer.length) stats.reordered++
      c.buffer.push(p.slice)
    }
    c.inflight = c.inflight.filter(p => p.t < 1)
    // A missing sequence must not deadlock a paused sender. Repair from the local archive.
    const missing = c.cursor > c.applied && !c.buffer.includes(c.applied) &&
      !c.inflight.some(p => p.slice === c.applied)
    c.wait = missing ? (c.wait || 0) + dt : 0
    if (c.wait >= 350) {
      c.inflight.push({ slice: c.applied, dur: c.latency, t: 0 })
      stats.repairs++
      c.wait = 0
    }
    c.buffer.sort((a,b) => a-b)
    c.acc = Math.min(2, c.acc + c.rate * dt / 1000)
    while (c.acc >= 1 && c.buffer[0] === c.applied && c.applied < anchor + tolerance) {
      c.acc--
      c.buffer.shift()
      onApply(c.id, c.applied++)
    }
    if (!c.buffer.length || c.applied >= anchor + tolerance) c.acc = Math.min(c.acc, 1)
    const outstanding = c.cursor - c.applied
    if (!c.paused && outstanding >= limit) {
      c.paused = true
      c.signal = 'pause'
      c.signalT = 0
      stats.pauseCount++
    } else if (c.paused && outstanding <= Math.floor(limit / 2)) {
      c.paused = false
      c.signal = 'resume'
      c.signalT = 0
      stats.resumeCount++
    }
    c.signalT = Math.min(1, c.signalT + dt / 600)
    c.state = c.buffer.length ? 'run' : 'wait'
  }
}
