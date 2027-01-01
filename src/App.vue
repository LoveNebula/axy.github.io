<template>
  <router-view />
  <!-- 音乐播放器异步挂载：首屏骨架先渲染，播放器在浏览器空闲时再加载 -->
  <component :is="MusicPlayerComp" v-if="MusicPlayerComp" ref="musicPlayer" />
</template>

<script setup lang="ts">
import { nextTick, onMounted, provide, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
const router = useRouter()
const MusicPlayerComp = shallowRef(null)
const musicPlayer = ref(null)
provide('musicPlayer', musicPlayer)

onMounted(async () => {
  await router.isReady()
  await nextTick()
  window.dispatchEvent(new Event('app-ready'))

  // 首屏渲染完成后再加载音乐播放器（包含 q-slider / q-dialog 等较重的 Quasar 组件）
  const load = () => {
    import('@/components/MusicPlayer.vue').then((m) => { MusicPlayerComp.value = m.default })
  }
  if ('requestIdleCallback' in window) {
    ;(window as any).requestIdleCallback(load, { timeout: 2000 })
  } else {
    setTimeout(load, 300)
  }
})
</script>
