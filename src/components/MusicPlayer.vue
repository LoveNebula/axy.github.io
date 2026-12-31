<template>
  <div class="music-player" :class="{ open: panel }">
    <!-- 迷你条 -->
    <div class="mini-bar" @click="panel = !panel">
      <div class="cover" :class="{ spin: playing }">
        <img v-if="cur?.pic" :src="cur.pic" alt="封面" />
        <q-icon v-else name="music_note" size="20px" />
      </div>
      <div class="mini-info">
        <div class="mini-title">{{ cur?.name || '未在播放' }}</div>
        <div class="mini-artist">{{ cur?.artist || '点击展开歌单' }}</div>
      </div>
      <q-btn round dense flat :icon="playing ? 'pause' : 'play_arrow'" color="white" class="mini-play" @click.stop="toggle" />
    </div>

    <!-- 展开面板 -->
    <transition name="panel">
      <div v-if="panel" class="panel">
        <div class="panel-head">
          <div class="now">
            <div class="cover big" :class="{ spin: playing }">
              <img v-if="cur?.pic" :src="cur.pic" alt="封面" />
              <q-icon v-else name="music_note" size="32px" />
            </div>
            <div class="now-info">
              <div class="now-name">{{ cur?.name || '—' }}</div>
              <div class="now-artist">{{ cur?.artist || '—' }}</div>
            </div>
          </div>
          <q-btn round dense flat icon="close" @click="panel = false" />
        </div>

        <!-- 进度条 -->
        <div class="progress-row">
          <span class="mono time">{{ fmtTime(current) }}</span>
          <q-slider v-model="current" :min="0" :max="duration || 1" dense color="primary" class="q-mx-sm" @update:model-value="seek" />
          <span class="mono time">{{ fmtDur() }}</span>
        </div>

        <!-- 控制按钮 -->
        <div class="controls row items-center justify-center q-gutter-sm">
          <q-btn round dense flat icon="skip_previous" @click="prev" />
          <q-btn round unelevated color="primary" :icon="playing ? 'pause' : 'play_arrow'" size="16px" @click="toggle" />
          <q-btn round dense flat icon="skip_next" @click="next" />
        </div>
        <div class="mode row items-center justify-center q-mt-sm q-gutter-xs">
          <q-btn dense flat size="sm" :color="mode === 'list' ? 'primary' : 'grey'" icon="repeat" @click="cycleMode">
            <q-tooltip>{{ modeLabel }}</q-tooltip>
          </q-btn>
          <q-btn dense flat size="sm" :color="mode === 'one' ? 'primary' : 'grey'" icon="repeat_one" @click="setOne" />
          <q-btn dense flat size="sm" :color="mode === 'random' ? 'primary' : 'grey'" icon="shuffle" @click="mode = 'random'" />
        </div>

        <!-- 音量 -->
        <div class="vol row items-center q-px-md q-mt-sm">
          <q-icon :name="muted || volume === 0 ? 'volume_off' : 'volume_up'" size="18px" color="grey" class="q-mr-sm" />
          <q-slider v-model="volume" :min="0" :max="100" dense color="primary" @update:model-value="setVolume" />
        </div>

        <!-- 歌单列表 -->
        <div class="list-label">歌单 <span class="faint">· {{ tracks.length }} 首</span></div>
        <q-scroll-area class="track-list">
          <div class="track" v-for="(t, i) in tracks" :key="t.id" @click="playAt(i)" :class="{ 'playing-item': i === idx }">
            <span class="mono idx-num" :class="{ cur: i === idx }">{{ i === idx && playing ? '♪' : i + 1 }}</span>
            <span class="t-name" :class="{ cur: i === idx }">{{ t.name }}</span>
            <span class="t-artist">{{ t.artist }}</span>
          </div>
        </q-scroll-area>

        <div v-if="error" class="err">{{ error }}</div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'

// Meting API 公开实例（聚合网易云/QQ/酷狗，支持 CORS，无需密钥）
const METING = 'https://api.injahow.cn/meting'
// 默认歌单（用户网易云歌单 ID）
const PLAYLIST_ID = '472415090'
const SERVER = 'netease'

const tracks = ref([])
const idx = ref(0)
const playing = ref(false)
const panel = ref(false)
const volume = ref(70)
const muted = ref(false)
const current = ref(0)
const duration = ref(0)
const mode = ref('list') // list | one | random
const error = ref('')
let audio = null

const cur = computed(() => tracks.value[idx.value] || null)

const modeLabel = computed(() => ({ list: '列表循环', one: '单曲循环', random: '随机播放' }[mode.value]))

async function load() {
  error.value = ''
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 10000)
    const res = await fetch(`${METING}/?type=playlist&id=${PLAYLIST_ID}&server=${SERVER}`, { signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    if (Array.isArray(data) && data.length) {
      tracks.value = data
        .filter((t) => t.url)
        .map((t, i) => ({ ...t, id: t.id || 't' + i }))
    } else {
      error.value = '歌单为空或加载失败'
    }
  } catch {
    error.value = '无法连接音乐服务，请稍后重试'
  }
}

function ensureAudio() {
  if (audio) return
  audio = new Audio()
  audio.preload = 'none'
  audio.volume = volume.value / 100
  audio.addEventListener('timeupdate', () => { current.value = audio.currentTime })
  audio.addEventListener('loadedmetadata', () => { duration.value = audio.duration || 0 })
  audio.addEventListener('play', () => { playing.value = true })
  audio.addEventListener('pause', () => { playing.value = false })
  audio.addEventListener('ended', () => next(true))
  audio.addEventListener('error', () => { if (tracks.value.length) next(true) })
}

function playAt(i) {
  idx.value = i
  const t = tracks.value[i]
  if (!t) return
  ensureAudio()
  audio.src = t.url
  audio.play().catch(() => { error.value = '播放失败，该曲目可能受版权限制' })
}

function toggle() {
  if (!audio || !audio.src) return playAt(idx.value)
  if (audio.paused) audio.play().catch(() => {})
  else audio.pause()
}

function next(auto = false) {
  if (!tracks.value.length) return
  let n
  if (mode.value === 'random') {
    n = Math.floor(Math.random() * tracks.value.length)
  } else if (mode.value === 'one' && auto) {
    n = idx.value
  } else {
    n = idx.value + 1
    if (n >= tracks.value.length) n = mode.value === 'list' ? 0 : idx.value
  }
  playAt(n)
}

function prev() {
  if (!tracks.value.length) return
  if (audio && audio.currentTime > 3) { audio.currentTime = 0; return }
  let n = idx.value - 1
  if (n < 0) n = tracks.value.length - 1
  playAt(n)
}

function seek(v) { if (audio && duration.value) audio.currentTime = v }
function setVolume(v) { muted.value = false; if (audio) audio.volume = v / 100 }
function cycleMode() { const order = ['list', 'one', 'random']; mode.value = order[(order.indexOf(mode.value) + 1) % 3] }
function setOne() { mode.value = mode.value === 'one' ? 'list' : 'one' }

function fmtTime(s) {
  if (!s || !isFinite(s)) return '0:00'
  s = Math.floor(s)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const fmtDur = () => (duration.value ? fmtTime(duration.value) : '--:--')

onMounted(load)
onUnmounted(() => { if (audio) { audio.pause(); audio.src = '' } })
</script>

<style scoped lang="scss">
.music-player { position: fixed; left: 20px; bottom: 20px; z-index: 3000; }

.mini-bar {
  display: flex; align-items: center; gap: 10px; padding: 8px 12px 8px 8px;
  border-radius: 999px; background: color-mix(in srgb, var(--card) 90%, transparent);
  border: 1px solid var(--border); box-shadow: var(--shadow); cursor: pointer;
  backdrop-filter: blur(14px); max-width: 300px;
  transition: transform .2s ease, border-color .2s ease;
}
.mini-bar:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }

.cover { width: 40px; height: 40px; border-radius: 50%; overflow: hidden; flex: none; display: grid; place-items: center; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.cover img { width: 100%; height: 100%; object-fit: cover; }
.cover.spin { animation: rotate 16s linear infinite; }
@keyframes rotate { to { transform: rotate(360deg); } }

.mini-info { min-width: 0; }
.mini-title { font-size: 13px; font-weight: 600; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px; }
.mini-artist { font-size: 11px; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px; }
.mini-play { flex: none; }

.panel {
  position: absolute; left: 0; bottom: 60px; width: 320px; max-height: 70vh;
  display: flex; flex-direction: column;
  background: var(--card); border: 1px solid var(--border); border-radius: 18px;
  box-shadow: var(--shadow-lg); overflow: hidden;
}
.panel-head { display: flex; align-items: center; gap: 12px; padding: 16px 16px 8px; }
.cover.big { width: 56px; height: 56px; }
.now-info { min-width: 0; flex: 1; }
.now-name { font-size: 15px; font-weight: 700; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.now-artist { font-size: 12px; color: var(--text-dim); }

.progress-row { display: flex; align-items: center; padding: 4px 16px 0; }
.time { font-size: 11px; color: var(--text-faint); flex: none; }

.controls { padding-top: 4px; }
.vol { color: var(--text-dim); }

.list-label { padding: 12px 16px 6px; font-size: 12px; font-weight: 700; color: var(--text-dim); flex: none; }
.track-list { flex: none; height: 240px; }
.track-list :deep(.q-scrollarea__thumb) { opacity: 1; }
.track {
  display: flex; align-items: center; gap: 10px; padding: 9px 14px;
  border-radius: 8px; cursor: pointer; transition: background .15s ease;
}
.track:hover { background: var(--card-hover); }
.track .idx-num { color: var(--text-faint); font-size: 12px; width: 22px; text-align: center; display: inline-block; flex: none; font-family: 'JetBrains Mono', Consolas, monospace; }
.track .idx-num.cur { color: var(--accent); }
.t-name { font-size: 13px; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.t-name.cur { color: var(--accent); font-weight: 600; }
.t-artist { font-size: 11px; color: var(--text-faint); flex: none; max-width: 40%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.playing-item { background: color-mix(in srgb, var(--accent) 8%, transparent); }
.err { padding: 12px 16px; font-size: 12px; color: var(--negative); flex: none; }

.panel-enter-active, .panel-leave-active { transition: all .22s ease; }
.panel-enter-from, .panel-leave-to { opacity: 0; transform: translateY(12px); }

@media (max-width: 480px) {
  .music-player { left: 12px; bottom: 12px; }
  .mini-bar { max-width: 230px; }
  .mini-title, .mini-artist { max-width: 110px; }
  .panel { width: 288px; }
}
</style>
