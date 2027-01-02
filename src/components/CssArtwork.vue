<template>
  <div :class="name" role="img" :aria-label="artNames[settings.design]">
    <component :is="'style'">{{ style }}</component>
    <div><i v-for="n in settings.layers" :key="n" :style="{'--i':n-1}" /></div>
  </div>
</template>
<script setup lang="ts">
import { computed, useId } from 'vue'
import { artNames, artStyle, type ArtSettings } from '@/data/cssArt'
const props = defineProps<{settings:ArtSettings}>()
const name = 'css-art-'+useId()
const style = computed(()=>artStyle(props.settings,name))
</script>
