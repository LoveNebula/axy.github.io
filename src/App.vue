<template>
  <router-view />
  <MusicPlayer ref="musicPlayer" />
</template>

<script setup lang="ts">
import MusicPlayer from '@/components/MusicPlayer.vue'
import { provide, ref } from 'vue'
const musicPlayer = ref<InstanceType<typeof MusicPlayer>>()
provide('musicPlayer',musicPlayer)
</script>
