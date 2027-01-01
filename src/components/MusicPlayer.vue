<template>
  <div class="music-player" :class="{ open: panel }">
    <!-- 迷你条 -->
    <div class="mini-bar" @click="panel = !panel">
      <div class="cover" :class="{ spin: playing }">
        <img v-if="cur?.pic" :src="cur.pic" alt="封面" />
        <q-icon v-else name="music_note" size="20px" />
      </div>
      <div class="mini-info">
        <div class="mini-title">{{ cur?.name || (loading ? '加载歌单中…' : '选择音乐') }}</div>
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

        <div class="source-row">
          <input hidden type="file" accept="audio/*" multiple ref="picker" @change="importAudio" />
          <q-btn dense flat color="primary" icon="folder_open" label="本地音乐" @click="picker.click()" />
          <q-btn dense flat :disable="loading" icon="refresh" :label="loading ? '加载中' : '刷新歌单'" @click="load" />
        </div>
        <div v-if="error" class="err" role="alert">{{ error }}</div>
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
          <q-btn round dense flat icon="skip_next" @click="next(false)" />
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
        <q-scroll-area v-if="tracks.length" class="track-list">
          <div class="track" v-for="(t, i) in tracks" :key="t.id" @click="playAt(i)" :class="{ 'playing-item': i === idx }">
            <span class="mono idx-num" :class="{ cur: i === idx }">{{ i === idx && playing ? '♪' : i + 1 }}</span>
            <span class="t-name" :class="{ cur: i === idx }">{{ t.name }}</span>
            <span class="t-artist">{{ t.artist }}</span>
          </div>
        </q-scroll-area>


      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

// 自建网易云后端（Vercel 部署，解锁 VIP 完整版）。部署后填入你的 API 地址
// 留空 '' 时降级为公开 Meting 实例（仅 30 秒试听）
const API_BASE: string = ''
// 公开 Meting 实例（降级备用）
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
const picker = ref(null)
const loading = ref(false)
let audio = null
let generation = 0
let selection = 0
function release() {
  selection++
  const old = audio
  audio = null
  old?.pause()
  old?.removeAttribute('src')
  old?.load()
  playing.value = false
  current.value = duration.value = 0
}
function replaceTracks(list) {
  release()
  for (const track of tracks.value) if (track.local) URL.revokeObjectURL(track.url)
  tracks.value = list
  idx.value = 0
  error.value = ''
}
function importAudio(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files)
  if (!files.length) return
  generation++
  loading.value = false
  replaceTracks(files.map(file => {
    const url = URL.createObjectURL(file)
    return { id: url, url, local: true, name: file.name, artist: '本地音乐' }
  }))
  input.value = ''
  playAt(0)
}

const cur = computed(() => tracks.value[idx.value] || null)

const modeLabel = computed(() => ({ list: '列表循环', one: '单曲循环', random: '随机播放' }[mode.value]))

// 拉歌单：优先自建后端（完整版），失败则降级 Meting（试听）
async function load() {
  const request = ++generation
  loading.value = true
  error.value = ''
  try {
    let list = API_BASE ? await loadFromSelfHost() : false
    if (request !== generation) return
    if (!list) list = await loadFromMeting()
    if (request !== generation) return
    if (list?.length) replaceTracks(list)
    else error.value = '在线歌单暂不可用，可刷新或选择本地音乐。'
  } finally {
    if (request === generation) loading.value = false
  }
}

// 自建后端：/playlist/detail 拿歌曲列表（url 播放时懒加载）
async function loadFromSelfHost() {
  try {
    const res = await fetch(`${API_BASE}/playlist/detail?id=${PLAYLIST_ID}`, { signal: AbortSignal.timeout(10000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    const list = data?.playlist?.tracks || data?.tracks
    if (Array.isArray(list) && list.length) {
      return list.map((t, i) => ({
        id: t.id || 't' + i,
        name: t.name || '未知歌曲',
        artist: (t.ar || []).map((a) => a.name).join(' / ') || (t.artists || []).map((a) => a.name).join(' / ') || '未知歌手',
        pic: t.al?.picUrl || t.album?.picUrl || '',
        url: '' // 播放时懒加载完整版 url
      }))
    }
  } catch { /* 降级到 Meting */ }
  return false
}

// Meting 降级：直接拿带 url 的列表（但多为试听片段）
async function loadFromMeting() {
  try {
    const res = await fetch(`${METING}/?type=playlist&id=${PLAYLIST_ID}&server=${SERVER}`, { signal: AbortSignal.timeout(10000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    if (Array.isArray(data) && data.length) {
      return data
        .filter((t) => t.url)
        .map((t, i) => ({ ...t, id: t.id || 't' + i }))
    }
  } catch { return [] }
}

async function startAudio(player) {
  error.value = ''
  try { await player.play() }
  catch {
    if (audio === player && !player.error) error.value = '播放未开始，请再次点击播放。'
  }
}
async function playAt(i) {
  const t = tracks.value[i]
  if (!t) { panel.value = true; return }
  release()
  idx.value = i
  const request = selection
  error.value = ''
  // 自建后端模式下，url 为空需懒加载完整版音频
  if (API_BASE && !t.url) {
    const url = await fetchSongUrl(t.id)
    if (request !== selection) return
    if (!url) { error.value = '获取音频失败，该曲目可能受版权限制'; return }
    t.url = url
  }
  const player = new Audio()
  audio = player
  const listen = (event, fn) => player.addEventListener(event, () => {
    if (player === audio) fn()
  })
  player.volume = volume.value / 100
  listen('timeupdate', () => { current.value = player.currentTime })
  listen('durationchange', () => { duration.value = Number.isFinite(player.duration) ? player.duration : 0 })
  listen('playing', () => { playing.value = true; error.value = '' })
  listen('pause', () => { playing.value = false })
  listen('ended', () => next(true))
  listen('error', () => {
    playing.value = false
    panel.value = true
    error.value = '当前音频无法播放，请重试、切歌或选择本地文件。'
  })
  player.src = t.url
  await startAudio(player)
}

// 自建后端：/song/url 拿完整版音频直链
async function fetchSongUrl(id) {
  try {
    const res = await fetch(`${API_BASE}/song/url?id=${id}&br=320000`, { signal: AbortSignal.timeout(10000) })
    if (!res.ok) return ''
    const data = await res.json()
    return data?.data?.[0]?.url || ''
  } catch {
    return ''
  }
}

function toggle() {
  if (!audio || audio.error) return playAt(idx.value)
  if (audio.paused) startAudio(audio)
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
    if (n >= tracks.value.length) n = 0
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
onUnmounted(() => { generation++; replaceTracks([]) })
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
  position: absolute; left: 0; bottom: 60px; width: 320px; max-width: calc(100vw - 24px); max-height: calc(100dvh - 96px);
  display: flex; flex-direction: column;
  background: var(--card); border: 1px solid var(--border); border-radius: 18px;
  box-shadow: var(--shadow-lg); overflow: auto;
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
.source-row { display:flex; justify-content:space-around; padding:4px 8px; }
.panel > * { flex-shrink:0 }
.track-list { flex: 0 0 clamp(130px, 30dvh, 240px); }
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
.err { padding: 12px 16px; font-size: 12px; color: var(--q-negative); flex: none; }

.panel-enter-active, .panel-leave-active { transition: all .22s ease; }
.panel-enter-from, .panel-leave-to { opacity: 0; transform: translateY(12px); }

@media (max-width: 480px) {
  .music-player { left: 12px; bottom: 12px; }
  .mini-bar { max-width: 230px; }
  .mini-title, .mini-artist { max-width: 110px; }
  .panel { width: 288px; }
}
</style>
