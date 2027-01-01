<template>
  <div class="demo-frame surf">
    <div class="demo-head">
      <div class="demo-title">
        <span class="dot" :style="{ background: color }" />
        <span>{{ title }}</span>
      </div>
      <div class="demo-tools">
        <slot name="tools" />
        <q-badge v-if="fps" outline color="accent" class="mono fps"> {{ fps }} fps </q-badge>
      </div>
    </div>
    <div class="demo-body">
      <slot />
    </div>
    <div v-if="$slots.metrics" class="demo-foot">
      <slot name="metrics" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps({
  title: { type: String, required: true },
  color: { type: String, default: '#5b8cff' },
  fps: { type: [Number, String], default: 0 },
})
</script>

<style scoped lang="scss">
.demo-frame { overflow: hidden; }
.demo-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px 12px; flex-wrap: wrap;
  padding: 10px 16px; border-bottom: 1px solid var(--border-soft);
}
.demo-title { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 14px; white-space: nowrap; min-width: 0; }
.dot { width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 12px currentColor; flex: none; }
.demo-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
.fps { font-size: 11px; }
.demo-foot {
  padding: 10px 16px; border-top: 1px solid var(--border-soft);
  display: flex; gap: 18px; flex-wrap: wrap; align-items: center;
}
@container (max-width: 680px) {
  .demo-head .demo-tools { width:100%; justify-content:flex-start; gap:8px; }
  .demo-tools :deep(.q-btn-group .q-btn) { min-width:34px; padding-inline:6px; font-size:12px !important; }
}
</style>
