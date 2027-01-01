<template>
  <div>
    <div class="row justify-between">
      <q-toggle v-model="store.dark" label="深色模式" />
      <q-toggle v-model="store.motion" label="动态等高线" />
    </div>
    <div class="row justify-between q-mt-md">线条强度 <span class="mono">{{ store.intensity }}%</span></div>
    <q-slider v-model="store.intensity" :step="5" label aria-label="背景线条强度" />
    <div class="dim">移动鼠标或轻触背景，观察等高线的起伏。将强度调到 0 可隐藏线条。</div>
  </div>
</template>

<script setup lang="ts">
import { useLinkStore } from '@/stores/link'
const store = useLinkStore()
</script>
