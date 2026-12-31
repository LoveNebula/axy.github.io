<template>
  <section id="news" class="news">
    <div class="section-head">
      <div>
        <div class="eyebrow">News feed</div>
        <h2>开发者前沿</h2>
      </div>
      <div class="head-actions">
        <q-btn no-caps outline dense color="primary" icon="refresh" label="刷新" :loading="loading" @click="load" />
        <p class="dim head-desc">来自 Hacker News 首页的实时技术资讯，点击条目在新标签页打开原文。数据由公开 API 提供，无需密钥。</p>
      </div>
    </div>

    <div class="news-grid">
      <!-- 加载骨架 -->
      <template v-if="loading && !items.length">
        <q-card v-for="i in 6" :key="i" flat bordered class="news-card">
          <q-card-section class="q-pa-md">
            <q-skeleton type="text" width="70%" />
            <q-skeleton type="text" width="95%" class="q-mt-sm" />
            <q-skeleton type="text" width="40%" class="q-mt-sm" />
          </q-card-section>
        </q-card>
      </template>

      <!-- 错误态 -->
      <q-card v-else-if="error && !items.length" flat bordered class="news-card error-card">
        <q-card-section class="column items-center q-pa-lg text-center">
          <q-icon name="cloud_off" size="42px" color="negative" />
          <div class="text-subtitle1 q-mt-sm q-mb-xs">资讯加载失败</div>
          <p class="dim">无法连接 Hacker News 公开 API，可能是网络受限。你的其余内容不受影响。</p>
          <q-btn no-caps unelevated color="primary" icon="refresh" label="重试" @click="load" />
        </q-card-section>
      </q-card>

      <!-- 新闻条目 -->
      <template v-else>
        <a v-for="(n, i) in items" :key="n.objectID" class="news-card lk" :href="n.url || hnLink(n)" target="_blank" rel="noopener">
          <div class="rank mono">{{ String(i + 1).padStart(2, '0') }}</div>
          <div class="news-body">
            <h4 class="news-title">{{ n.title }}</h4>
            <div class="news-meta">
              <span class="meta-item"><q-icon name="arrow_upward" size="14px" />{{ n.points }}</span>
              <span class="meta-item"><q-icon name="chat_bubble_outline" size="13px" />{{ n.num_comments }}</span>
              <span class="meta-item"><q-icon name="person_outline" size="14px" />{{ n.author }}</span>
              <span class="meta-item"><q-icon name="schedule" size="13px" />{{ relTime(n.created_at) }}</span>
            </div>
            <div v-if="n.url" class="news-domain mono">{{ domain(n.url) }}</div>
          </div>
        </a>
      </template>
    </div>

    <p class="foot-note faint">
      数据来源：<a href="https://news.ycombinator.com" target="_blank" rel="noopener" class="foot-link">Hacker News</a>
      （<a href="https://hn.algolia.com/api" target="_blank" rel="noopener" class="foot-link">Algolia API</a>）
    </p>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'

const items = ref([])
const loading = ref(false)
const error = ref(false)
const endpoint = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=9'

async function load() {
  loading.value = true
  error.value = false
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    const res = await fetch(endpoint, { signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    items.value = (data.hits || []).filter((h) => h.title).slice(0, 9)
    if (!items.value.length) error.value = true
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

const hnLink = (n) => `https://news.ycombinator.com/item?id=${n.objectID}`
const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return '' } }
const relTime = (iso) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return '刚刚'
  if (s < 3600) return `${Math.floor(s / 60)} 分钟前`
  if (s < 86400) return `${Math.floor(s / 3600)} 小时前`
  return `${Math.floor(s / 86400)} 天前`
}

onMounted(load)
</script>

<style scoped lang="scss">
.news { padding: 48px 24px 8px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-actions { display: flex; align-items: center; gap: 16px; max-width: 560px; }
.head-desc { font-size: 13px; max-width: 460px; margin: 0; }
.news-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.news-card { position: relative; display: flex; gap: 14px; padding: 18px; min-height: 150px; border-radius: 16px; border: 1px solid var(--border); background: var(--card); text-decoration: none; color: inherit; transition: transform .22s ease, border-color .22s ease, box-shadow .22s ease; }
.news-card:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); box-shadow: var(--shadow); }
.rank { font-size: 22px; font-weight: 800; color: var(--accent); opacity: .55; line-height: 1; letter-spacing: -1px; flex: none; min-width: 26px; }
.news-body { min-width: 0; flex: 1; }
.news-title { font-size: 14.5px; font-weight: 600; line-height: 1.5; margin: 0 0 10px; color: var(--text); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.news-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: var(--text-dim); }
.meta-item { display: inline-flex; align-items: center; gap: 4px; }
.news-domain { margin-top: 10px; font-size: 11px; color: var(--text-faint); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.error-card { grid-column: 1 / -1; }
.foot-note { text-align: center; font-size: 12px; margin: 20px 0 0; }
.foot-link { color: var(--accent); text-decoration: none; }
.foot-link:hover { text-decoration: underline; }
@media (max-width: 1000px) { .news-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .news-grid { grid-template-columns: minmax(0, 1fr); }
  .section-head, .head-actions { flex-direction: column; align-items: flex-start; gap: 10px; }
  .news { padding-inline: 14px; }
}
</style>
