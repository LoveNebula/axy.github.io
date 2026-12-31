<template>
  <q-layout view="hHh lpR fff">
    <q-header reveal class="site-header" :class="{ 'text-dark': !store.dark }">
      <q-toolbar class="toolbar">
        <router-link to="/" class="logo text-grad">axy</router-link>
        <nav class="nav-links">
          <a v-for="l in nav" :key="l.id" href="javascript:void(0)" @click="go(l.id)">{{ l.label }}</a>
        </nav>

        <q-space />

        <div class="search">
          <q-input v-model="store.query" dense borderless placeholder="搜索案例 / 技术" clearable debounce="150" :dark="store.dark" input-class="search-input">
            <template #prepend><q-icon name="search" size="18px" /></template>
          </q-input>
        </div>

        <q-badge v-if="store.activeLinkCount" color="accent" class="mono link-badge" rounded>
          <q-icon name="hub" size="14px" /> {{ store.activeLinkCount }} 项联动
        </q-badge>

        <q-btn flat round dense :icon="store.dark ? 'light_mode' : 'dark_mode'" :aria-label="store.dark ? '切换到浅色主题' : '切换到深色主题'" @click="toggleTheme">
          <q-tooltip>{{ store.dark ? '切换到浅色' : '切换到深色' }}</q-tooltip>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <q-footer class="site-footer">
      <div class="footer-inner">
        <span>© 2026 axy · 用 Quasar + Vue 3 构建</span>
        <span class="faint">
          <a href="https://github.com/LoveNebula/axy.github.io" target="_blank" rel="noopener" class="foot-link">GitHub 源码</a>
          <span class="sep">·</span>保留好奇，保持热爱
        </span>
      </div>
    </q-footer>
  </q-layout>
</template>

<script setup>
import { onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import { useLinkStore } from '@/stores/link'

const $q = useQuasar()
const router = useRouter()
const store = useLinkStore()

const nav = [
  { id: 'hero', label: '首页' },
  { id: 'explorer', label: '案例' },
  { id: 'tech', label: '技术栈' },
  { id: 'timeline', label: '时间轴' },
]

function go(id) {
  if (router.currentRoute.value.path !== '/') router.push('/')
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function toggleTheme() {
  store.dark = !store.dark
}

onMounted(() => $q.dark.set(store.dark))
watch(() => store.dark, (v) => $q.dark.set(v))
</script>

<style scoped lang="scss">
.site-header {
  background: color-mix(in srgb, var(--bg) 78%, transparent);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-soft);
}
.toolbar { height: 60px; padding: 0 20px; gap: 18px; }
.logo { font-weight: 800; font-size: 20px; letter-spacing: -0.5px; text-decoration: none; }
.nav-links { display: flex; gap: 4px; }
.nav-links a { color: var(--text-dim); text-decoration: none; font-size: 13px; font-weight: 500; padding: 6px 12px; border-radius: 8px; transition: all .2s; }
.nav-links a:hover { color: var(--text); background: var(--card-hover); }
.search { width: 220px; padding: 0 10px; border-radius: 8px; background: var(--card); border: 1px solid var(--border-soft); }
.search-input { color: var(--text); font-size: 13px; }
.link-badge { font-size: 11px; padding: 3px 8px; gap: 4px; }
.site-footer { background: transparent; color: var(--text-faint); border-top: 1px solid var(--border-soft); }
.foot-link { color: var(--text-dim); text-decoration: none; }
.foot-link:hover { color: var(--accent); }
.sep { margin: 0 8px; }
.footer-inner { max-width: 1240px; margin: 0 auto; padding: 18px 24px; display: flex; justify-content: space-between; font-size: 12px; }
@media (max-width: 900px) { .nav-links, .search { display: none; } }
</style>
