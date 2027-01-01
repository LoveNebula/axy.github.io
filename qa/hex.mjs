import assert from 'node:assert/strict'
import { buildGrid, reachable, findPath, cellAt, hexToPixel, pixelToHex } from '../src/lib/hex.ts'
let total = 0
for (const flat of [false,true]) {
  const cells = buildGrid(14,10,flat)
  const start = [...cells.values()].find(c=>c.cost === 1)
  for (const c of cells.values()) {
    if (c !== start && (c.q + 2*c.r) % 7 === 0) c.blocked = true
    for (const size of [3.125, 10, 23.78, 160]) {
      const p = hexToPixel(c,size,flat)
      assert.equal(cellAt(cells,pixelToHex(p.x,p.y,size,flat)),c)
    }
  }
  for (const uniform of [false,true]) {
    const cost = c => c.blocked ? Infinity : uniform ? 1 : c.cost
    for (const budget of [1,3,9]) {
      const area = reachable(cells,start,budget,uniform)
      for (const c of cells.values()) {
        const {path} = findPath(cells,start,c,cost)
        const expected = path.length ? path.slice(1).reduce((sum,h)=>sum+cost(cellAt(cells,h)),0) : Infinity
        assert.equal(area.get(c),expected <= budget ? expected : undefined)
        total++
      }
    }
  }
}
console.log(total,'reachability comparisons passed')
