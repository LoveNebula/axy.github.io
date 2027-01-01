import assert from 'node:assert/strict'
import { fixture, encode, restoreFrame, advanceQueues } from '../src/lib/replay.ts'
import { interpolatePositions } from '../src/lib/hex.ts'
const before = [{id:1,q:1,r:2,hp:90}]
const after = [{id:1,q:3,r:1,hp:60}]
assert.deepEqual(interpolatePositions(before,after,.5),[{id:1,q:2,r:1.5,hp:60}])
assert.equal(interpolatePositions(before,after,1),after)
assert.equal(after[0].q,3)
assert.equal(before[0].q,1)
assert.equal(interpolatePositions([{...before[0],id:2}],after,.3)[0],after[0])
const data = fixture()
assert.deepEqual(data.slices, fixture().slices)
assert.equal(data.slices.length, 120)
assert.ok(data.slices.at(-1).events.length)
let lastMove = 0
for (const [i, frame] of data.slices.entries()) {
  const prev = data.slices[i-1]?.units ?? data.initial
  const moved = frame.units.some((u,j) => u.q !== prev[j].q || u.r !== prev[j].r)
  if (moved) lastMove = i + 1
  assert.ok(moved || frame.events.length)
}
assert.ok(lastMove >= 110)
const wire = encode(data)
for (let target = 0; target < wire.length; target++) {
  assert.deepEqual(restoreFrame(wire, target), data.slices[target])
}
console.log('120 seeks OK, bytes', Buffer.byteLength(JSON.stringify(data.slices)), '=>', Buffer.byteLength(JSON.stringify(wire)))
for (const limit of [3, 8, 12]) for (const dt of [8, 33, 100, 200]) {
  const stats = { repairs:0, duplicates:0, reordered:0, pauseCount:0, resumeCount:0 }
  const clients = [2.2,9,20].map((rate,id)=>({id, rate, latency:60, cursor:0, applied:0, acc:0, signalT:0, buffer:[], inflight:[]}))
  const next = [0,0,0]
  for (let t=0; t<100000 && Math.min(...next)<120; t+=dt) {
    for (const c of clients) {
      while (!c.paused && c.cursor < Math.min(120,c.applied+limit)) {
        const slice = c.cursor++
        if (slice === 4) continue
        for (const dur of slice===5 ? [10,20] : [slice%2 ? 70 : 300]) c.inflight.push({slice,dur,t:0})
      }
    }
    advanceQueues(clients,dt,limit,2,(id,index)=>assert.equal(index,next[id]++),stats)
    assert.ok(Math.max(...next)-Math.min(...next)<=2)
  }
  assert.deepEqual(next,[120,120,120])
  assert.equal(stats.repairs,3)
  assert.equal(stats.duplicates,3)
}
console.log('12 queue scenarios passed')
