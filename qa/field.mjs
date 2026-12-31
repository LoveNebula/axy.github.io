import assert from 'node:assert/strict'
import {fieldGrid} from '../src/lib/field.js'
const w=9,h=7
const box=[-4.5/111195,-3.5/111195,4.5/111195,3.5/111195]
const data=Array.from({length:w*h},(_,i)=>100+i%w)
const g=fieldGrid([{w,h,box,data,empty:0},{w:2,h:1,box,data:[1,2],empty:0}])
const a={x:1,y:3},b={x:7,y:3}
assert.equal(g.terrain(4,3).aspect,270)
assert.ok(Math.abs(g.terrain(4,3).slope-45)<1e-8)
for(const n of [51,201,401]){
  const forward=g.profile(a,b,n), reverse=g.profile(b,a,n)
  assert.equal(forward[0].values[1],1)
  assert.equal(forward.at(-1).values[1],2)
  forward.forEach((p,i)=>{
    assert.ok(Math.abs(p.grade-45)<1e-8)
    assert.ok(Math.abs(p.grade+reverse[n-i-1].grade)<1e-8)
  })
}
data[3*w+4]=0
assert.ok(Number.isNaN(g.profile(a,b,51)[25].values[0]))
assert.ok(Number.isNaN(g.terrain(5,3).slope))
console.log('field geometry passed')
import { contourLines } from '../src/lib/contours.js'
const plane={z:(x,y)=>100+4*x}
const contours=contourLines(plane,[2,1,8,7],5)
assert.deepEqual(contours.map(l=>l.height),[110,115,120,125,130])
for(const line of contours){
  assert.ok(line.points.every(([x,y])=>100+4*x===line.height&&y>=1&&y<=7))
  assert.equal(Math.abs(line.points.at(-1)[1]-line.points[0][1]),6)
}
const hill=contourLines({z:(x,y)=>Math.max(1,11-(x-3)**2-(y-3)**2)},[0,0,6,6],5)
assert.ok(hill.length===2 && hill.every(l=>l.points[0]===l.points.at(-1)))
const hole=contourLines({z:(x,y)=>y===4?NaN:plane.z(x,y)},[2,1,8,7],5)
assert.equal(hole.length,10)
assert.equal(contourLines(plane,null,5).length,0)
console.log('contour levels, boundaries, closed loops and missing data passed')
