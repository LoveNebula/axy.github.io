// One cumulative distance axis for route playback, elevation and station jumps.
export function itinerary({id,coords,stops}) {
  const distance=[0]
  const gap=(a,b)=>Math.hypot((a[0]-b[0])*111195*Math.cos((a[1]+b[1])*Math.PI/360),(a[1]-b[1])*111195)
  for(let i=1;i<coords.length;i++){
    const a=coords[i-1], b=coords[i]
    distance.push(distance.at(-1)+Math.hypot(gap(a,b),b[2]-a[2]))
  }
  const total=distance.at(-1)
  const stations=stops.map(s=>{
    let nearest=0,best=Infinity
    coords.forEach((c,i)=>{
      const d=gap(c,s.coord)
      if(d<best){best=d;nearest=i}
    })
    return {...s,metres:distance[nearest]}
  }).sort((a,b)=>a.metres-b.metres)
  const elevations=coords.map(c=>c[2])
  const low=Math.min(...elevations), high=Math.max(...elevations)
  const line=coords.map((p,i)=>[+(distance[i]/total*1000).toFixed(2),+(85-75*(p[2]-low)/(high-low||1)).toFixed(2)].join(',')).join(' ')
  function locate(m){
    const metres=Math.max(0,Math.min(m,total))
    let l=0,r=distance.length-1
    while(r-l>1){
      const mid=(l+r)>>1
      if(distance[mid]<=metres)l=mid
      else r=mid
    }
    const t=(metres-distance[l])/(distance[r]-distance[l]||1)
    const coord=coords[l].map((v,i)=>v+(coords[r][i]-v)*t)
    const station=stations.findLastIndex(s=>s.metres<=metres)
    return {metres,coord,index:l,station}
  }
  return {id,coords,distance,total,stations,low,high,line,locate}
}
