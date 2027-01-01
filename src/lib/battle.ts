// 无头战斗规则（纯函数）：推演沙盘实时调用，SSE 回放则用它预先“录制”一场战斗再流式推送。
import { type HexGrid, cellAt, distance, findPath, neighbors, TERRAIN } from './hex.ts'

export const UNIT_TYPES = {
  infantry:   { name: '步兵', atk: 18, hp: 100, range: 1, every: 2, cooldown: 3 },
  armor:      { name: '装甲', atk: 30, hp: 140, range: 1, every: 1, cooldown: 4 },
  artillery:  { name: '炮兵', atk: 40, hp: 80, range: 3, every: 3, cooldown: 6 },
}

let uid = 0

export function spawnUnit(side, type, q, r) {
  const t = UNIT_TYPES[type]
  return { id: ++uid, side, type, name: `${t.name}-${uid}`, q, r, hp: t.hp, maxHp: t.hp, atk: t.atk, range: t.range, every: t.every, cooldown: t.cooldown, path: [], lastMove: 0, lastFire: -99 }
}

/** 奇数行偏移网格下第 r 行的 q 范围是 [-floor(r/2), cols-1-floor(r/2)] */
export function createBattle(cells: HexGrid, cols, seedTypes = { red: ['infantry', 'infantry', 'armor', 'armor', 'infantry', 'artillery'], blue: ['infantry', 'armor', 'armor', 'infantry', 'artillery', 'infantry'] }) {
  const units = []
  seedTypes.red.forEach((t, i) => { const r = 3 + i; units.push(spawnUnit('red', t, -Math.floor(r / 2) + 1, r)) })
  seedTypes.blue.forEach((t, i) => { const r = 3 + i; units.push(spawnUnit('blue', t, cols - 2 - Math.floor(r / 2), r)) })
  for (const u of units) {
    if (!isFree(cells, units, u, u)) {
      for (const n of [{ q: u.q, r: u.r }, ...neighbors(u)]) { if (isFree(cells, units, u, n)) { u.q = n.q; u.r = n.r; break } }
    }
  }
  return { units, tick: 0, cols }
}

export function isFree(cells: HexGrid, units, unit, h) {
  const c = cellAt(cells, h)
  if (!c || c.terrain === TERRAIN.WATER) return false
  return !units.some((o) => o !== unit && o.hp > 0 && o.q === h.q && o.r === h.r)
}

/** 推进一步，返回本步产生的事件（含 tick、side、type、text、坐标） */
export function stepBattle(cells: HexGrid, battle, random = Math.random) {
  const t = ++battle.tick
  const events = []
  const alive = battle.units.filter((u) => u.hp > 0)
  for (const u of alive) {
    if (t - u.lastFire >= u.cooldown) {
      const target = alive
        .filter((o) => o.side !== u.side && o.hp > 0 && distance(u, o) <= u.range)
        .sort((a, b) => a.hp - b.hp)[0]
      if (target) {
        u.lastFire = t
        const cell = cellAt(cells, target)
        const defense = cell.terrain === TERRAIN.FOREST ? 0.75 : cell.terrain === TERRAIN.HILL ? 0.85 : 1
        const dmg = Math.round(u.atk * (0.6 + random() * 0.5) * defense)
        target.hp -= dmg
        events.push({ tick: t, side: u.side, type: 'attack', text: `${u.name} 对 ${target.name} 造成 ${dmg} 伤害`, q: u.q, r: u.r, target: { q: target.q, r: target.r } })
        if (target.hp <= 0) events.push({ tick: t, side: u.side, type: 'destroy', text: `${target.name} 被摧毁`, q: target.q, r: target.r })
        continue
      }
    }
    if (t - u.lastMove < u.every) continue
    if (!u.path.length) {
      const enemy = alive.filter((o) => o.side !== u.side && o.hp > 0).sort((a, b) => distance(u, a) - distance(u, b))[0]
      if (!enemy) continue
      u.path = findPath(cells, u, enemy).path.slice(1)
    }
    const next = u.path[0]
    if (!next) continue
    const occ = battle.units.find((o) => o !== u && o.hp > 0 && o.q === next.q && o.r === next.r)
    if (occ) { u.path = []; continue }
    u.q = next.q; u.r = next.r
    u.path.shift()
    u.lastMove = t
  }
  return events
}

export const aliveCount = (battle, side) => battle.units.filter((u) => u.side === side && u.hp > 0).length
export const verdictOf = (battle) => {
  const r = aliveCount(battle, 'red'), b = aliveCount(battle, 'blue')
  if (!battle.tick) return '—'
  if (r && !b) return '红方胜'
  if (b && !r) return '蓝方胜'
  return '交战中'
}

/** 录制一场战斗为若干切片：每 sliceTicks 步聚合为一个切片，并附带该切片末的单位快照 */
export function recordBattle(cells: HexGrid, cols, steps, sliceTicks, random = Math.random) {
  const battle = createBattle(cells, cols)
  const slices = []
  let cur = []
  const snapshot = () => battle.units.map((u) => ({ q: u.q, r: u.r, hp: u.hp, maxHp: u.maxHp, side: u.side, type: u.type, id: u.id }))
  // Recording IDs are local to the session, independent of previous live battles.
  battle.units.forEach((u, index) => {
    u.id = index + 1
    u.name = UNIT_TYPES[u.type].name + '-' + u.id
  })
  const initial = snapshot()
  for (let i = 1; i <= steps; i++) {
    cur.push(...stepBattle(cells, battle, random))
    if (i % sliceTicks === 0) { slices.push({ index: slices.length, tick: battle.tick, events: cur, units: snapshot() }); cur = [] }
  }
  if (cur.length) slices.push({ index: slices.length, tick: battle.tick, events: cur, units: snapshot() })
  return { initial, slices, battle }
}
