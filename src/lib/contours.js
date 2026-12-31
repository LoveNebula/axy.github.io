// Cut the same two triangles as the DEM mesh. Sorting edge endpoints by
// elevation gives adjacent triangles identical coordinates at a shared edge.
export function contourLines(grid, box, step) {
  if (!box || !(step >= 1)) return []
  const levels = new Map()
  const [left,top,right,bottom] = box
  for(let y=top;y<bottom;y++) for(let x=left;x<right;x++){
    const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([i,j])=>[i,j,grid.z(i,j)])
    if(!corners.every(p=>Number.isFinite(p[2])))continue
    for(const ids of [[0,1,2],[0,2,3]]){
      const [a,b,c]=ids.map(i=>corners[i]).sort((p,q)=>p[2]-q[2])
      for(let h=(Math.floor(a[2]/step)+1)*step;h<=c[2];h+=step){
        const cut=(u,v)=>{
          if(v[2]===h)return v.slice(0,2)
          const t=(h-u[2])/(v[2]-u[2])
          return [u[0]+t*(v[0]-u[0]),u[1]+t*(v[1]-u[1])]
        }
        const p=cut(a,c), q=h<=b[2]?cut(a,b):cut(b,c)
        const i=p.join(),j=q.join()
        if(i===j)continue
        if(!levels.has(h))levels.set(h,new Map())
        const nodes=levels.get(h)
        if(!nodes.has(i))nodes.set(i,{p,links:new Set()})
        if(!nodes.has(j))nodes.set(j,{p:q,links:new Set()})
        const u=nodes.get(i),v=nodes.get(j)
        u.links.add(v);v.links.add(u)
      }
    }
  }
  const lines=[]
  for(const [height,nodes] of levels){
    // Trace open lines first, then closed loops.
    for(const loops of [false,true])for(const start of nodes.values()){
      if(!loops && start.links.size===2)continue
      while(start.links.size){
        const points=[start.p]
        let node=start
        do{
          const next=node.links.values().next().value
          node.links.delete(next); next.links.delete(node)
          points.push(next.p)
          node=next
        }while(node!==start && node.links.size===1)
        lines.push({height,points})
      }
    }
  }
  return lines
}

export function drawContours(ctx,w,h,analysis,project){
  const {lines,width,density,color,labelColor,box,first}=analysis
  ctx.save()
  ctx.lineJoin='round'
  ctx.lineWidth=width
  ctx.strokeStyle=color
  const labels=[]
  ctx.beginPath()
  for(const {height,points} of lines){
    const path=[]
    let length=0,prev
    for(const p of points){
      const xy=project(p,height)
      if(!xy){prev=null;continue}
      const {x,y}=xy
      if(prev){
        length+=Math.hypot(x-prev.x,y-prev.y)
        ctx.lineTo(x,y)
      }else ctx.moveTo(x,y)
      path.push({x,y,length})
      prev=xy
    }
    if(length<42)continue
    const count=Math.min(density,Math.max(1,Math.floor(length/90)))
    let i=1
    for(let k=0;k<count;k++){
      const target=length*(k+.5)/count
      while(i<path.length-1 && path[i].length<target)i++
      const a=path[i-1],b=path[i],t=(target-a.length)/(b.length-a.length||1)
      labels.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,height,length})
    }
  }
  ctx.stroke()
  if(box){
    const [l,t,r,b]=box
    ctx.beginPath()
    for(const p of [[l,t],[r,t],[r,b],[l,b]]){
      const xy=project(p)
      if(xy)ctx.lineTo(xy.x,xy.y)
    }
    ctx.closePath();ctx.lineWidth=1;ctx.setLineDash([5,5]);ctx.strokeStyle='#efffffaa';ctx.stroke()
    ctx.setLineDash([])
  }
  if(first){
    const p=project(first)
    if(p){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,5,0,2*Math.PI);ctx.fill()}
  }
  ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle=labelColor;ctx.strokeStyle='#101820';ctx.lineWidth=3
  const placed=[]
  for(const {x,y,height} of labels.sort((a,b)=>b.length-a.length)){
    if(x<24||y<10||x>w-24||y>h-10||placed.some(p=>Math.abs(p.x-x)<55&&Math.abs(p.y-y)<19))continue
    const text=height+' m'
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y);placed.push({x,y})
  }
  ctx.restore()
}
