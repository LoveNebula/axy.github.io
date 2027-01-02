import vt from 'vt-pbf'

// 40 × 25 leaf tiles, each containing 10,000 packed local coordinates.
const points=new Uint32Array(10_000_000)
const bins=new Uint16Array(40*32*25*32)
let seed=123456
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
const start=performance.now()
for(let tile=0;tile<1000;tile++){
  const tx=tile%40,ty=Math.floor(tile/40)
  // Synthetic neighbourhoods with clustered sites and sparse background points.
  const centers=Array.from({length:8},()=>[random(),random()])
  for(let i=0;i<10000;i++){
    const c=centers[i%8]
    const coord=(v:number)=>Math.floor(4096*(i<2000?random():(1+v+(random()-random())*.16)%1))
    const x=coord(c[0]),y=coord(c[1])
    points[tile*10000+i]=x|(y<<12)
    bins[(ty*32+(y>>7))*1280+tx*32+(x>>7)]++
  }
}
self.postMessage({ready:true,count:points.length,ms:performance.now()-start})
self.onmessage=({data:{id,z,x,y}})=>{
  const features=[]
  const span=2**(14-z),left=x*span-13470,top=y*span-6195
  if(z===14 && left>=0&&left<40&&top>=0&&top<25){
    const offset=(top*40+left)*10000
    for(let i=offset;i<offset+10000;i++){
      const p=points[i],u=p&4095,v=p>>12
      const density=bins[(top*32+(v>>7))*1280+left*32+(u>>7)]
      features.push({id:i+1,type:1,geometry:[[u,v]],tags:{n:1,d:density}})
    }
  }else if(z<14){
    const cells=z<=11?128:32
    const step=4096/cells
    const stride=span*32/cells
    for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
      let n=0
      const u=left*32+i*stride,v=top*32+j*stride
      for(let b=Math.max(0,v);b<Math.min(800,v+stride);b++)
        for(let a=Math.max(0,u);a<Math.min(1280,u+stride);a++)n+=bins[b*1280+a]
      if(n)features.push({type:1,geometry:[[(i+.5)*step,(j+.5)*step]],tags:{n,d:Math.round(n/stride**2)}})
    }
  }
  const bytes:Uint8Array=vt.fromGeojsonVt({sites:{features}},{version:2})
  const buffer=bytes.slice().buffer
  self.postMessage({id,buffer,count:features.length},{transfer:[buffer]})
}
