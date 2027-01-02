<template>
  <q-layout view="hHh lpR fff">
    <ContourCanvas />
    <q-header class="site-header" :class="{ 'text-dark': !store.dark }">
      <q-toolbar class="toolbar">
        <router-link to="/" class="logo text-grad"><img src="/axy.github.io/icons/favicon.svg?v=2" width="34" height="34" alt="">爱星云</router-link>
        <q-tabs class="nav-links" :model-value="active" inline-label narrow-indicator active-color="primary" aria-label="页面导航">
          <q-tab v-for="item in nav" :key="item.id" :name="item.id" :label="item.label" :icon="item.icon" @click="go(item.id)" />
        </q-tabs>
        <div class="search">
          <q-input ref="searchBox" v-model="store.query" aria-label="搜索案例或技术" @keyup.enter="go('explorer')" dense outlined rounded placeholder="搜索案例 / 技术" clearable debounce="150" :dark="store.dark" input-class="search-input">
            <template #prepend><q-icon name="search" size="18px" /></template>
          </q-input>
        </div>

        <q-badge v-if="store.activeLinkCount" color="accent" class="mono link-badge" rounded>
          <q-icon name="hub" size="14px" /> {{ store.activeLinkCount }} 项联动
        </q-badge>

        <div class="sound-buttons">
          <q-btn dense round flat class="mini-bar" aria-label="音乐播放器" :icon="playing?'graphic_eq':'music_note'" :class="{active:panel||playing}" @click="panel=!panel">
            <q-tooltip v-if="!panel && !$q.platform.is.mobile">{{player?.cur?.name}} · 音乐播放器</q-tooltip>
          </q-btn>
          <q-btn dense round flat class="mini-play" :aria-label="playing?'暂停音乐':'播放音乐'" :icon="playing?'pause':'play_arrow'" @click="player?.toggle()" />
        </div>
        <q-btn flat round dense class="theme-switch" :icon="store.dark ? 'light_mode' : 'dark_mode'" :aria-label="store.dark ? '切换到浅色主题' : '切换到深色主题'" @click="toggleTheme">
          <q-tooltip>{{ store.dark ? '切换到浅色' : '切换到深色' }}</q-tooltip>
        </q-btn>
        <q-btn round unelevated color="primary" class="mobile-menu" :icon="$q.screen.width <= 1150 ? 'menu' : 'tune'"
          aria-label="打开导航与外观设置" @click="drawer = true">
          <q-tooltip v-if="!drawer && !$q.platform.is.mobile">导航与外观设置</q-tooltip>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" side="right" overlay behavior="mobile" bordered :width="Math.min(340, $q.screen.width - 32)">
      <q-scroll-area class="fit">
        <q-toolbar>
          <q-avatar color="primary" text-color="white" icon="auto_awesome" size="34px" />
          <q-toolbar-title>爱星云</q-toolbar-title>
          <q-btn round flat icon="close" aria-label="关闭侧栏" @click="drawer = false" />
        </q-toolbar>
        <q-list padding class="q-px-sm">
          <q-item v-for="item in nav" :key="item.id" clickable v-ripple :active="item.id === active"
            active-class="current-section" class="rounded-borders" @click="go(item.id)">
            <q-item-section avatar><q-icon :name="item.icon" /></q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
        </q-list>
        <q-separator />
        <q-item-label header>外观设置</q-item-label>
        <SceneControls class="q-px-md q-pb-lg" />
      </q-scroll-area>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-btn
      v-show="showTop"
      round
      unelevated
      color="primary"
      class="back-top"
      icon="arrow_upward"
      aria-label="回到顶部"
      @click="scrollTop"
    >
      <q-tooltip anchor="center left" self="center right">回到顶部</q-tooltip>
    </q-btn>

    <q-footer class="site-footer">
      <div class="footer-inner">
        <span>© 2026 爱星云 · Vue 3 · TypeScript · Quasar</span>
        <span class="faint">
          <a href="https://github.com/LoveNebula/axy.github.io" target="_blank" rel="noopener" class="foot-link">GitHub 源码</a>
          <span class="sep">·</span>保留好奇，保持热爱
        </span>
      </div>
    </q-footer>
  </q-layout>
</template>

<script setup lang="ts">
import ContourCanvas from '@/components/ContourCanvas.vue'
import SceneControls from '@/components/SceneControls.vue'

import { panel, playing } from '@/lib/soundtrack'
import type MusicPlayer from '@/components/MusicPlayer.vue'
import { inject, ref, onMounted, onUnmounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { useLinkStore } from '@/stores/link'

const $q = useQuasar()
const router = useRouter()
const store = useLinkStore()

const player = inject<import('vue').Ref<InstanceType<typeof MusicPlayer>>>('musicPlayer')
const drawer = ref(false)
const searchBox = ref()
const showTop = ref(false)

function updateShowTop() {
  showTop.value = window.scrollY > 400
}
function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
onMounted(() => window.addEventListener('scroll', updateShowTop, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', updateShowTop))
function focusSearch(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchBox.value?.focus()
  }
}
onMounted(() => window.addEventListener('keydown', focusSearch))
onUnmounted(() => window.removeEventListener('keydown', focusSearch))
const active = ref('hero')
const nav = [
  { id: 'hero', icon: 'home', label: '首页' },
  { id: 'explorer', icon: 'widgets', label: '案例' },
  { id: 'lab', icon: 'science', label: '实验室' },
  { id: 'about', icon: 'person', label: '关于我' },
  { id: 'tech', icon: 'layers', label: '技术栈' },
  { id: 'timeline', icon: 'timeline', label: '路线图' },
  { id: 'css', icon: 'palette', label: 'CSS 样式' },
]

function syncSection() {
  if (drawer.value) return
  const path = router.currentRoute.value.path
  if (path !== '/') {
    active.value = path.startsWith('/lab') ? 'lab' : path.startsWith('/css') ? 'css' : 'explorer'
    return
  }
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const section = nav.findLast(item => document.getElementById(item.id)?.getBoundingClientRect().top <= innerHeight * .35)
  active.value = atEnd ? 'timeline' : section?.id || 'hero'
}

onMounted(() => {
  window.addEventListener('scroll', syncSection, { passive: true })
  window.addEventListener('resize', syncSection)
})
onUnmounted(() => {
  window.removeEventListener('scroll', syncSection)
  window.removeEventListener('resize', syncSection)
})
watch(router.currentRoute, () => requestAnimationFrame(syncSection), { immediate: true })

async function go(id) {
  drawer.value = false
  if (id === 'lab') return router.push('/lab')
  if (id === 'css') return router.push('/css')
  if (router.currentRoute.value.path !== '/') await router.push('/')
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))
}

function toggleTheme() {
  const update = () => { store.dark = !store.dark }
  if (!document.startViewTransition || !store.motion) return update()
  const transition = document.startViewTransition(update)
  // Resizing can skip the animation. The browser still runs the theme update.
  transition.ready.catch(() => {})
}

onMounted(() => $q.dark.set(store.dark))
watch(() => store.dark, (v) => $q.dark.set(v))
</script>

<style scoped lang="scss">
.site-header {
  background: color-mix(in srgb, var(--bg) 72%, transparent);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border-bottom: 1px solid var(--border-soft);
}
.toolbar { max-width:1400px;margin:auto;height: 66px; padding: 0 24px; gap: 18px; }
.logo { display: flex; gap: 8px; align-items: center; white-space: nowrap; font-weight: 800; font-size: 20px; letter-spacing: -0.5px; text-decoration: none; }
.logo img { filter: drop-shadow(0 2px 6px rgba(91, 140, 255, 0.5)); }
.nav-links { height: 100%; color: var(--text-dim); }
.nav-links :deep(.q-tab__icon) { font-size: 19px; }
.nav-links :deep(.q-tab) { transition: color .2s ease; }
.nav-links :deep(.q-tab:hover) { color: var(--text); }
.current-section { color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
.search { margin-left: auto; min-width: 0; width: 220px; }
.search-input { color: var(--text); font-size: 13px; }
.link-badge { font-size: 11px; padding: 3px 8px; gap: 4px; }
.site-footer { background: transparent; color: var(--text-faint); border-top: 1px solid var(--border-soft); }
.foot-link { color: var(--text-dim); text-decoration: none; }
.foot-link:hover { color: var(--accent); }
.sep { margin: 0 8px; }
.footer-inner { max-width: 1240px; margin: 0 auto; padding: 18px 24px; display: flex; justify-content: space-between; font-size: 12px; }
@media (max-width: 1150px) {
  .nav-links, .link-badge { display: none; }
  .logo { font-size: 16px; gap: 4px; }
  .logo img { width: 26px; height: 26px; }
  .mobile-menu { font-size: 12px; }
  .toolbar { gap: 6px; padding: 0 12px; height: 56px; }
  .footer-inner { flex-direction: column; gap: 8px; }
}
@media (min-width: 1151px) and (max-width: 1260px) { .toolbar { gap: 8px; } .search { width: 170px; } }
.sound-buttons{display:flex;align-items:center;gap:1px;border-radius:24px;background:linear-gradient(120deg,#35caa024,#709afe18);padding:2px 4px;border:1px solid var(--border);flex:none}
.sound-buttons .mini-bar{color:var(--accent-3)}
.sound-buttons .active{background:color-mix(in srgb,var(--accent-3) 16%,transparent)}
.back-top{position:fixed;right:24px;bottom:88px;z-index:2200;box-shadow:var(--shadow-lg);transition:transform .2s ease,opacity .2s ease}
.back-top:hover{transform:translateY(-3px)}
@media(max-width:600px){.back-top{right:16px;bottom:80px}}
@media(max-width:1330px){.sound-buttons .mini-play{display:none}.sound-buttons{background:none;border:none;padding:0}}
@media(max-width:400px){.toolbar{gap:4px;padding:0 8px}.search :deep(.q-field__prepend){padding-right:4px}.search :deep(input){font-size:12px}}
</style>
