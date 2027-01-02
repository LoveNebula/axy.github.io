import { geometryBounds, mergeBounds } from './geo'
import * as ml from '@/lib/maplibre'

type Bounds={west:number;east:number;north:number;south:number}
export function corners({west:w,east:e,north:n,south:s}:Bounds):ml.CanvasSourceSpecification['coordinates']{
  return [[w,n],[e,n],[e,s],[w,s]]
}

// Reproject the bundled geographic Natural Earth overview once for both maps.
async function overview(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')!
  await Promise.all([0,1].map(async x=>{
    const image=new Image()
    image.src=new URL('cesium/Assets/Textures/NaturalEarthII/0/'+x+'/0.jpg',document.baseURI).href
    await image.decode()
    for(let y=0;y<1024;y++){
      const lat=new ml.MercatorCoordinate(0,(y+.5)/1024).toLngLat().lat
      ctx.drawImage(image,0,(90-lat)*image.height/180,image.width,1,x*512,y,512,1)
    }
  }))
  return canvas
}

export async function comparison(host:HTMLElement,overlay:HTMLElement,signal:AbortSignal,offline:()=>void){
  const maps=[host,overlay].map((container,i)=>new ml.Map({
    container,interactive:!i,attributionControl:false,maxZoom:23,
    style:{version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#152c40'}}]}
  }))
  const [main,other]=maps
  signal.addEventListener('abort',()=>maps.forEach(m=>m.remove()),{once:true})
  const earth=overview().catch(()=>null)
  await Promise.all(maps.map(m=>m.once('load')))
  signal.throwIfAborted()
  main.on('move',()=>other.jumpTo({center:main.getCenter(),zoom:main.getZoom(),pitch:main.getPitch(),bearing:main.getBearing()}))
  const base=await earth
  signal.throwIfAborted()
  for(const map of maps){
    if(base){
      map.addSource('earth',{type:'canvas',canvas:base,animate:false,coordinates:corners({west:-180,east:180,north:85.05112878,south:-85.05112878})})
      map.addLayer({id:'earth',source:'earth',type:'raster'})
    }
    map.setProjection({type:'globe'})
    map.on('error',e=>{if('sourceId' in e && e.sourceId==='sat')offline()})
    map.addSource('sat',{type:'raster',tileSize:256,maxzoom:19,tiles:['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}']})
    map.addLayer({id:'sat',type:'raster',source:'sat',layout:{visibility:'none'}})
    for(const id of ['plots','ruler']){
      map.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features:[]}})
    }
    map.addLayer({id:'plots',type:'fill',source:'plots',paint:{'fill-color':['get','color'],'fill-opacity':.06}})
    map.addLayer({id:'edges',type:'line',source:'plots',paint:{'line-color':['get','color'],'line-width':['get','width']}})
    map.addLayer({id:'bars',type:'fill-extrusion',filter:['>','height',0],source:'plots',paint:{'fill-extrusion-color':['get','color'],'fill-extrusion-height':['get','height'],'fill-extrusion-opacity':.65}})
    map.addLayer({id:'ruler',type:'line',source:'ruler',paint:{'line-width':4,'line-color':'yellow'}})
    map.addLayer({id:'origin',type:'circle',source:'ruler',filter:['==','$type','Point'],paint:{'circle-color':'yellow'}})
  }
  const ids=new Set<string>()
  const markers:ml.Marker[]=[]
  return {
    main,maps,
    add(key,source:HTMLCanvasElement,bounds:Bounds,job:AbortSignal){
      job.throwIfAborted()
      const id='period'+key
      const canvas=document.createElement('canvas')
      canvas.width=source.width
      canvas.height=source.height
      canvas.getContext('2d')!.drawImage(source,0,0)
      ids.add(id)
      for(const map of maps){
        map.addSource(id,{type:'canvas',canvas,animate:false,coordinates:corners(bounds)})
        map.addLayer({id,source:id,type:'raster',layout:{visibility:'none'},paint:{'raster-fade-duration':0}},'plots')
      }
    },
    clear(){
      for(const map of maps)for(const id of ids){map.removeLayer(id);map.removeSource(id)}
      ids.clear()
    },
    show(a,b,alpha,brightness,contrast){
      maps.forEach((map,i)=>{
        for(const id of ids){
          const active=id==='period'+(i?b:a)
          map.setLayoutProperty(id,'visibility',active?'visible':'none')
          if(active){
            map.setPaintProperty(id,'raster-opacity',alpha)
            map.setPaintProperty(id,'raster-contrast',contrast-1)
            map.setPaintProperty(id,'raster-brightness-max',Math.min(1,brightness))
            map.setPaintProperty(id,'raster-brightness-min',Math.max(0,brightness-1))
          }
        }
      })
    },
    data(id:string,features:any[]){
      for(const m of maps)m.getSource<ml.GeoJSONSource>(id).setData({type:'FeatureCollection',features})
    },
    labels(plots){
      markers.splice(0).forEach(marker=>marker.remove())
      for(const map of maps)for(const plot of plots){
        const element=document.createElement('span')
        element.textContent=plot.text
        element.style.cssText='background:#14223b;padding:2px 5px;border-radius:4px;pointer-events:none;font-weight:bold;color:'+plot.color
        markers.push(new ml.Marker({element}).setLngLat(plot.center).addTo(map))
      }
    }
  }
}

// 将演示图纸归一到独立的 WGS84 样区，坐标不代表实际工程。
export function sampleSite(project, bounds) {
  const {west,east,south,north} = bounds
  const cx = (west+east)/2, cy = (south+north)/2
  const position = ([x,y]) => [cx + (x-310)*(east-west)/850, cy - (y-170)*(north-south)/450]
  const plots = project.plots.map(plot => {
    const ring = plot.points.split(' ').map(pair => position(pair.split(',').map(Number)))
    ring.push(ring[0])
    const bounds = geometryBounds({ type: 'Polygon', coordinates: [ring] })
    return { ...plot, ring, bounds, center: position(plot.label) }
  })
  return { plots, bounds: mergeBounds(plots.map(p => p.bounds)) }
}
