<template><div ref="host" class="track-map"></div></template>
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { buildGrid } from '@/lib/hex'
import { position, terrainLayer, gridBounds } from '@/lib/hexTiles'
import { useLinkStore } from '@/stores/link'
const store = useLinkStore()
type Unit = {q:number; r:number; hp:number; type:string; side:string}
const props = defineProps<{frames:{units:Unit[]}[]; index:number; initial:Unit[]}>()
const host = ref(null)
let map, terrain, observer
const tracks = []
let last = -1
function render() {
  if (!map) return
  const forward = props.index === last + 1
  props.initial.forEach((start, j) => {
    const unit = props.frames[props.index-1]?.units[j] || start
    const color = unit.hp <= 0 ? '#9298a2' : unit.side === 'red' ? '#fb7185' : '#60a5fa'
    const point = position(unit)
    if (!tracks[j]) {
      const line = L.polyline([], { color, weight: 2, opacity: .7, interactive:false }).addTo(map)
      const marker = L.circleMarker(point, { color, radius: 6, fillOpacity: .9 }).bindTooltip(' ').addTo(map)
      tracks[j] = { line, marker }
    }
    const { line, marker } = tracks[j]
    if (forward && last >= 0) {
      if (!point.equals(marker.getLatLng())) line.addLatLng(point)
    } else {
      const points = [position(start)]
      for (let i=0; i<props.index; i++) {
        const p = position(props.frames[i].units[j])
        if (!p.equals(points.at(-1))) points.push(p)
      }
      line.setLatLngs(points)
    }
    line.setStyle({color})
    marker.setLatLng(point).setStyle({color}).setTooltipContent(unit.type + ' · HP ' + Math.max(0, unit.hp))
  })
  last = props.index
}
watch(() => store.dark, () => terrain.redraw())
onMounted(() => {
  map = L.map(host.value, { crs: L.CRS.Simple, minZoom: -2, maxZoom: 5, scrollWheelZoom: false })
  terrain = terrainLayer(buildGrid(26,15,false,11),26,15,false,()=>false).addTo(map)
  observer = new ResizeObserver(() => map.invalidateSize())
  observer.observe(host.value)
  map.fitBounds(gridBounds(26,15,false))
  render()
})
watch(() => [props.index, props.initial], render)
onBeforeUnmount(() => { observer.disconnect(); map.remove() })
</script>
<style scoped>
.track-map { height:300px; min-width:0; z-index:0; background-color:var(--bg); background-image: radial-gradient(#34465c 1px,transparent 1px); background-size:16px 16px; border-radius:10px }
</style>
