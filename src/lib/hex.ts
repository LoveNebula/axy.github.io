export interface Axial { q: number; r: number }
/** Interpolate only positions. Other properties (including HP) belong to the committed step. */
export function interpolatePositions<T extends Axial & { id: number }>(
  previous: (Axial & { id: number })[], current: T[], fraction: number,
): T[] {
  if (!previous.length || fraction >= 1) return current
  const t = Math.max(0, fraction)
  return current.map((unit, i) => {
    const start = previous[i]
    if (start?.id !== unit.id || (start.q === unit.q && start.r === unit.r)) return unit
    return { ...unit, q: start.q + (unit.q-start.q)*t, r: start.r + (unit.r-start.r)*t }
  })
}

export interface HexCell extends Axial {
  terrain: number
  blocked: boolean
  cost: number
}
export interface PathResult {path: Axial[]; visited: number; ms: number}
export type HexGrid = Map<string, HexCell>

// 六边形网格引擎 —— 轴向坐标（axial）为唯一内部表达
// 参考 Red Blob Games 的六边形网格算法体系，统一实现坐标互转、邻接、距离、环、范围与 A* 寻路。

export const DIRS = [
  { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
  { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 },
]

export const TERRAIN = { PLAIN: 0, FOREST: 1, HILL: 2, WATER: 3 }
export const TERRAIN_COST = { 0: 1, 1: 2, 2: 3, 3: Infinity }

export const hexKey = (q: number, r: number) => `${q},${r}`
export function hexToPixel(h: Axial, size: number, flat = false) {
  if (flat) return { x: size * 1.5 * h.q, y: size * Math.sqrt(3) * (h.r + h.q / 2) }
  return { x: size * Math.sqrt(3) * (h.q + h.r / 2), y: size * 1.5 * h.r }
}
export function pixelToHexFloat(x: number, y: number, size: number, flat = false) {
  if (flat) { const q = (x * 2 / 3) / size; const r = (-x / 3 + Math.sqrt(3) / 3 * y) / size; return { q, r } }
  const q = (Math.sqrt(3) / 3 * x - y / 3) / size
  const r = (2 / 3 * y) / size
  return { q, r }
}
export function hexRound(h) {
  let q = Math.round(h.q), r = Math.round(h.r), s = Math.round(-h.q - h.r)
  const dq = Math.abs(q - h.q), dr = Math.abs(r - h.r), ds = Math.abs(s - (-h.q - h.r))
  if (dq > dr && dq > ds) q = -r - s
  else if (dr > ds) r = -q - s
  return { q, r }
}
export const pixelToHex = (x, y, size, flat) => hexRound(pixelToHexFloat(x, y, size, flat))

export const distance = (a: Axial, b: Axial) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2
export const neighbors = (h: Axial) => DIRS.map((d) => ({ q: h.q + d.q, r: h.r + d.r }))
export function ring(center, radius) {
  if (radius === 0) return [center]
  const results = []
  let cur = { q: center.q + DIRS[4].q * radius, r: center.r + DIRS[4].r * radius }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < radius; j++) {
      results.push(cur)
      cur = { q: cur.q + DIRS[i].q, r: cur.r + DIRS[i].r }
    }
  }
  return results
}
export function range(center, radius) {
  const out = []
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      out.push({ q: center.q + q, r: center.r + r })
    }
  }
  return out
}

export function axialToOffset(h, flat) {
  return flat ? { col: h.q, row: h.r + (h.q - (h.q & 1)) / 2 } : { col: h.q + (h.r - (h.r & 1)) / 2, row: h.r }
}
export function axialToCube(h) { return { q: h.q, r: h.r, s: -h.q - h.r } }

/** 构建一个矩形（按偏移坐标）网格，并生成确定性伪随机地形 */
export function buildGrid(cols: number, rows: number, flat = false, seed = 7) {
  const cells: HexGrid = new Map()
  let s = seed >>> 0
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  const grid = new Array(cols).fill(0).map(() => new Array(rows).fill(0))
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) grid[i][j] = rnd()
  const smooth = (i, j) => {
    let sum = 0, n = 0
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const x = i + di, y = j + dj
      if (x >= 0 && x < cols && y >= 0 && y < rows) { sum += grid[x][y]; n++ }
    }
    return sum / n
  }
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const h = flat
        ? { q: c, r: r - (c - (c & 1)) / 2 }
        : { q: c - (r - (r & 1)) / 2, r }
      const v = smooth(c, r)
      const t = v > 0.68 ? TERRAIN.HILL : v > 0.56 ? TERRAIN.FOREST : v < 0.36 ? TERRAIN.WATER : TERRAIN.PLAIN
      cells.set(hexKey(h.q, h.r), { ...h, terrain: t, blocked: false, cost: TERRAIN_COST[t] })
    }
  }
  return cells
}

export const cellAt = <T extends Axial>(cells: ReadonlyMap<string, T>, h: Axial) => cells.get(hexKey(h.q, h.r)) || null
export const passable = (cell: HexCell | null) => cell && !cell.blocked && cell.cost !== Infinity

/**
 * A* 寻路。costFn(cell) 返回进入该格的代价（默认取地形代价，不可通行返回 Infinity）
 * 返回 { path, visited, ms }
 */
export function findPath(cells: HexGrid, start: Axial, goal: Axial): PathResult
export function findPath<T extends Axial>(cells: ReadonlyMap<string,T>, start: Axial, goal: Axial, costFn: (cell:T) => number): PathResult
export function findPath(cells: ReadonlyMap<string,Axial>, start: Axial, goal: Axial, costFn = (c: Axial & Partial<HexCell>) => (!c.blocked ? c.cost ?? Infinity : Infinity)) {
  const t0 = performance.now()
  const open = [{ ...start, g: 0, f: distance(start, goal) }]
  const came = new Map()
  const gScore = new Map([[hexKey(start.q, start.r), 0]])
  const closed = new Set()
  let visited = 0
  while (open.length) {
    let bi = 0
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i
    const cur = open.splice(bi, 1)[0]
    const ck = hexKey(cur.q, cur.r)
    if (closed.has(ck)) continue
    closed.add(ck)
    visited++
    if (cur.q === goal.q && cur.r === goal.r) {
      const path = []
      let k = ck
      while (k !== undefined) { const [q, r] = k.split(',').map(Number); path.unshift({ q, r }); k = came.get(k) }
      return { path, visited, ms: performance.now() - t0 }
    }
    for (const n of neighbors(cur)) {
      const nk = hexKey(n.q, n.r)
      const cell = cells.get(nk)
      if (!cell || closed.has(nk)) continue
      const step = costFn(cell)
      if (!Number.isFinite(step)) continue
      const tentative = gScore.get(ck) + step
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        came.set(nk, ck)
        gScore.set(nk, tentative)
        open.push({ q: n.q, r: n.r, g: tentative, f: tentative + distance(n, goal) })
      }
    }
  }
  return { path: [], visited, ms: performance.now() - t0 }
}

/** 六边形顶点（屏幕像素），用于绘制 */
export function hexCorners(center, size: number, flat = false) {
  const pts = []
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - (flat ? 0 : 30))
    pts.push({ x: center.x + size * Math.cos(angle), y: center.y + size * Math.sin(angle) })
  }
  return pts
}

// Integer-cost Dijkstra, bounded by the selected movement budget.
export function reachable(cells: HexGrid, start: Axial, budget: number, uniform = false) {
  const buckets = Array.from({ length: budget + 1 }, () => [])
  const best = new Map()
  const origin = cellAt(cells, start)
  if (!origin || origin.blocked || (!uniform && !passable(origin))) return best
  best.set(origin, 0)
  buckets[0].push(origin)
  for (let cost = 0; cost <= budget; cost++) {
    for (const cell of buckets[cost]) {
      if (best.get(cell) !== cost) continue
      for (const h of neighbors(cell)) {
        const n = cellAt(cells, h)
        if (!n || n.blocked) continue
        const next = cost + (uniform ? 1 : n.cost)
        if (next > budget || next >= (best.get(n) ?? Infinity)) continue
        best.set(n, next)
        buckets[next].push(n)
      }
    }
  }
  return best
}
