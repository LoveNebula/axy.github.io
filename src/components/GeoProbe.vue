<template>
  <q-expansion-item icon="public" class="surf q-mb-md" label="坐标与球面距离 · EPSG:4326 → EPSG:3857">
    <div class="q-pa-md">
      <div v-for="(point, i) in points" :key="i" class="point q-mb-sm">
        <q-input v-model.number="point.lon" type="number" step="any" dense outlined :label="(i ? 'B' : 'A') + ' 经度'" />
        <q-input v-model.number="point.lat" type="number" step="any" dense outlined label="纬度" />
        <span class="mono">{{ valid(point) ? project(point) : '经度 ±180°，纬度 ±85.0511°' }}</span>
      </div>
      <strong v-if="points.every(valid)">球面距离约 {{ distance.toFixed(2) }} km</strong>
    </div>
  </q-expansion-item>
</template>
<script setup lang="ts">
import { computed, reactive } from 'vue'
const points = reactive([{ lon: 116.4, lat: 39.9 }, { lon: 121.47, lat: 31.23 }])
const rad = deg => deg * Math.PI / 180
const valid = p => Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 85.0511
function project(p) {
  const x = 6378137 * rad(p.lon)
  const y = 6378137 * Math.log(Math.tan(Math.PI / 4 + rad(p.lat) / 2))
  return 'X ' + x.toFixed(1) + ' m · Y ' + y.toFixed(1) + ' m'
}
const distance = computed(() => {
  const [a, b] = points
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1, h)))
})
</script>
<style scoped>
.point { display: grid; grid-template-columns: 1fr 1fr 2fr; gap: 10px; align-items: center; }
@media(max-width:800px) { .point { grid-template-columns: 1fr 1fr; } .point span { grid-column: 1 / -1; } }
</style>
