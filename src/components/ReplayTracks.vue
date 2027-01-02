<template><div ref="host" class="track-map"></div></template>
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import * as ml from '@/lib/maplibre'
import { buildGrid } from '@/lib/hex'
import { boardMap, position, terrainLayer, gridBounds } from '@/lib/hexTiles'
import { useLinkStore } from '@/stores/link'
const store = useLinkStore()
type Unit = {q:number; r:number; hp:number; type:string; side:string}
const props = defineProps<{frames:{units:Unit[]}[]; index:number; initial:Unit[]}>()
const host = ref(null)
let map, terrain, observer
const tracks:ml.Marker[]=[]
const paths:number[][][]=[]
let last=-1
let initial:Unit[]
function render(){
  const source=map?.getSource('tracks')
  if(!source)return
  const forward=props.index===last+1 && last>=0 && initial===props.initial
  const features=props.initial.flatMap((start,j)=>{
    const unit=props.frames[props.index-1]?.units[j]||start
    const color=unit.hp<=0?'#9298a2':unit.side==='red'?'#fb7185':'#60a5fa'
    if(!tracks[j]){
      const element=document.createElement('button')
      element.style.cssText='width:14px;height:14px;border-radius:50%;border:2px solid white;padding:0'
      tracks[j]=new ml.Marker({element}).setLngLat(position(unit)).setPopup(new ml.Popup({offset:10})).addTo(map)
    }
    const marker=tracks[j], el=marker.getElement()
    el.style.background=color
    el.title=unit.type+' · HP '+Math.max(0,unit.hp)
    marker.getPopup().setText(el.title)
    marker.setLngLat(position(unit))
    const coordinates=forward?paths[j]:[position(start).toArray()]
    paths[j]=coordinates
    for(let i=forward?last:0;i<props.index;i++){
      const pt=position(props.frames[i].units[j])
      if(pt.lng!==coordinates.at(-1)[0] || pt.lat!==coordinates.at(-1)[1])coordinates.push(pt.toArray())
    }
    return coordinates.length<2?[]:[{type:'Feature',properties:{color},geometry:{type:'LineString',coordinates}}]
  })
  last=props.index
  initial=props.initial
  while(tracks.length>props.initial.length)tracks.pop().remove()
  source.setData({type:'FeatureCollection',features})
}
watch(()=>store.dark,()=>terrain?.redraw())
onMounted(()=>{
  map=boardMap(host.value,true)
  terrain=terrainLayer(buildGrid(26,15,false,11),26,15,false,()=>false).addTo(map)
  const fit=()=>map.fitBounds(gridBounds(26,15,false),{animate:false,padding:10})
  ml.addReset(map,fit)
  fit()
  map.on('load',()=>{
    map.addSource('tracks',{type:'geojson',data:{type:'FeatureCollection',features:[]}})
    map.addLayer({id:'tracks',type:'line',source:'tracks',paint:{'line-color':['get','color'],'line-width':2}})
    render()
  })
  observer=new ResizeObserver(()=>map.resize())
  observer.observe(host.value)
})
watch(()=>[props.index,props.initial],render)
onBeforeUnmount(()=>{observer.disconnect();terrain.remove();map.remove()})
</script>
<style scoped>
.track-map { height:300px; min-width:0; z-index:0; background-color:var(--bg); background-image: radial-gradient(#34465c 1px,transparent 1px); background-size:16px 16px; border-radius:10px }
</style>
