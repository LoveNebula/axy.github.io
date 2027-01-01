import { fromArrayBuffer } from 'geotiff'

export const bands = ['dem1','ndvi1','clay05','sand05','silt05','soc05','athick1','soiltype1','geology1','ndvimax20201','土地覆盖1']
export const labels = ['高程 m','NDVI','粘粒 %','砂粒 %','粉粒 %','有机碳 %','A 层厚度 cm','土壤代码','地质代码','2020 最大 NDVI','土地覆盖代码']

export async function loadField(signal) {
  const layers = await Promise.all(bands.map(async name => {
    const response = await fetch(new URL('field/' + name + '.tif', document.baseURI), {signal})
    if (!response.ok) throw Error(name)
    const image = await (await fromArrayBuffer(await response.arrayBuffer())).getImage()
    const [data] = await image.readRasters({signal})
    return {data, w:image.getWidth(), h:image.getHeight(), box:image.getBoundingBox(), empty:image.getGDALNoData()}
  }))
  return fieldGrid(layers)
}

export function fieldGrid(layers) {
  const {w,h,box:[west,south,east,north]} = layers[0]
  const lon = (east-west)/w, lat = (north-south)/h
  const dx = lon * 111195 * Math.cos((north+south)*Math.PI/360)
  const dy = lat * 111195
  const at = (x,y) => ({lon:west+(x+.5)*lon,lat:north-(y+.5)*lat})
  function read(layer,x,y) {
    if (x<0 || y<0 || x>=layer.w || y>=layer.h) return NaN
    const v = layer.data[y*layer.w+x]
    return v === layer.empty ? NaN : v
  }
  const z = (x,y) => read(layers[0],x,y)
  function terrain(x,y) {
    const a = (z(x+1,y)-z(x-1,y))/(2*dx)
    const b = (z(x,y+1)-z(x,y-1))/(2*dy)
    return { slope:Math.atan(Math.hypot(a,b))*180/Math.PI,
      aspect:a===0 && b===0 ? NaN : (Math.atan2(-a,b)*180/Math.PI+360)%360 }
  }
  function sample(x,y) {
    const p = at(x,y)
    const values = layers.map(layer=>{
      const [l,b,r,t] = layer.box
      return read(layer, Math.floor((p.lon-l)*layer.w/(r-l)),Math.floor((t-p.lat)*layer.h/(t-b)))
    })
    // Interpolate elevation only. Categorical rasters retain the nearest cell code.
    const i=Math.floor(x), j=Math.floor(y), u=x-i, v=y-j
    const height = (1-v)*((1-u)*z(i,j)+u*z(i+1,j))+v*((1-u)*z(i,j+1)+u*z(i+1,j+1))
    if (Number.isFinite(height)) values[0]=height
    return {x,y,...p,values,...terrain(Math.round(x),Math.round(y))}
  }
  const pixel=(lng,latitude)=>({x:(lng-west)/lon-.5,y:(north-latitude)/lat-.5})
  function profile(a,b,n,C) {
    const carto=p=>{const q=at(p.x,p.y);return C.Cartographic.fromDegrees(q.lon,q.lat)}
    const arc=C?new C.EllipsoidGeodesic(carto(a),carto(b)):null
    const length = arc?.surfaceDistance ?? Math.hypot((b.x-a.x)*dx,(b.y-a.y)*dy)
    const points = Array.from({length:n},(_,i)=>{
      const t=i/(n-1)
      if(arc){
        const q=arc.interpolateUsingFraction(t)
        const p=pixel(C.Math.toDegrees(q.longitude),C.Math.toDegrees(q.latitude))
        return {...sample(p.x,p.y),grade:0,distance:t*length}
      }
      return {...sample(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t),grade:0,distance:t*length}
    })
    points.forEach((p,i)=>{
      const left=points[Math.max(0,i-1)], right=points[Math.min(n-1,i+1)]
      p.grade=Math.atan2(right.values[0]-left.values[0],right.distance-left.distance)*180/Math.PI
    })
    return points
  }
  return {w,h,dx,dy,z,at,pixel,sample,terrain,profile,ndvi:(x,y)=>read(layers[1],x,y)}
}
