<template>
  <div class="music-player" :class="{ sunrise: idx === 1, ripple: idx === 2 }" @keydown.esc="panel=false">

    <transition name="panel">
      <div v-if="panel" class="panel" role="region" aria-label="音乐播放器">
        <div class="panel-head">
          <div class="now">
            <div class="cover big" :class="{ spin: playing }">
              <q-icon name="music_note" size="32px" />
            </div>
            <div class="now-info">
              <div class="now-name">{{ cur?.name || '—' }}</div>
              <div class="now-artist">{{ cur?.artist || '—' }}</div>
            </div>
          </div>
          <q-btn round dense flat icon="close" aria-label="关闭播放器" @click="panel = false" />
        </div>

        <div class="source-row">
          <input hidden type="file" accept="audio/*" multiple ref="picker" @change="importAudio" />
          <q-btn dense flat color="primary" icon="folder_open" label="本地音乐" @click="picker.click()" />
          <q-btn dense flat :class="{'text-primary':!cur?.local}" icon="album" label="站内原创" @click="cur?.local && replaceTracks(soundtrack)" />
        </div>
        <div v-if="error" class="err" role="alert">{{ error }}</div>
        <svg v-if="cur?.peaks" class="wave" preserveAspectRatio="none" viewBox="0 0 288 40" aria-hidden="true">
          <rect v-for="(peak,i) in cur.peaks" :key="i" :x="i*4" :y="20-peak/2" rx="1.25" width="2.5" :height="peak"
            :fill="duration && i/cur.peaks.length < current/duration ? 'var(--accent-3)' : 'var(--text-faint)'" />
        </svg>
        <div class="progress-row">
          <span class="mono time">{{ fmtTime(current) }}</span>
          <q-slider aria-label="播放进度" :model-value="current" :disable="!duration" :min="0" :max="duration || 1" dense color="primary" class="q-mx-sm" @update:model-value="seek" />
          <span class="mono time">{{ fmtDur() }}</span>
        </div>

        <!-- 控制按钮 -->
        <div class="controls row items-center justify-center q-gutter-sm">
          <q-btn round dense flat icon="skip_previous" aria-label="上一首" @click="prev" />
          <q-btn round unelevated color="primary" :icon="playing ? 'pause' : 'play_arrow'" size="16px" :aria-label="playing?'暂停音乐':'播放音乐'" @click="toggle" />
          <q-btn round dense flat icon="skip_next" aria-label="下一首" @click="next(false)" />
        </div>
        <div class="mode row items-center justify-center q-mt-sm q-gutter-xs">
          <q-btn dense flat size="sm" :color="mode === 'list' ? 'primary' : 'grey'" icon="repeat" aria-label="列表循环" @click="mode='list'">
            <q-tooltip>{{ modeLabel }}</q-tooltip>
          </q-btn>
          <q-btn dense flat size="sm" :color="mode === 'one' ? 'primary' : 'grey'" icon="repeat_one" aria-label="单曲循环" @click="setOne" />
          <q-btn dense flat size="sm" :color="mode === 'random' ? 'primary' : 'grey'" icon="shuffle" aria-label="随机播放" @click="mode = 'random'" />
        </div>

        <!-- 音量 -->
        <div class="vol row items-center q-px-md q-mt-sm">
          <q-icon :name="volume === 0 ? 'volume_off' : 'volume_up'" size="18px" color="grey" class="q-mr-sm" />
          <q-slider aria-label="音量" v-model="volume" :min="0" :max="100" dense color="primary" @update:model-value="setVolume" />
        </div>

        <!-- 歌单列表 -->
        <div class="list-label">歌单 <span class="faint">· {{ tracks.length }} 首</span></div>
        <q-scroll-area v-if="tracks.length" class="track-list" :style="{height: Math.min(210, tracks.length * 42 + 12) + 'px'}">
          <div class="track" v-for="(t, i) in tracks" :key="t.url" role="button" tabindex="0" @keydown.enter="playAt(i)" @click="playAt(i)" :class="{ 'playing-item': i === idx }">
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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { panel, playing, soundtrack, type Track } from '@/lib/soundtrack'

const route = useRoute()

watch(() => route.path, () => { panel.value = false })
const tracks = ref<Track[]>(soundtrack)
const idx = ref(0)
const volume = ref(60)
const current = ref(0)
const duration = ref(0)
const mode = ref('list') // list | one | random
const error = ref('')
const picker = ref(null)
let audio: HTMLAudioElement | null = null
function release() {
  const old = audio
  audio = null
  old?.pause()
  old?.removeAttribute('src')
  old?.load()
  playing.value = false
  current.value = duration.value = 0
}
function replaceTracks(list:Track[]) {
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
  replaceTracks(files.map(file => {
    const url = URL.createObjectURL(file)
    return { url, local: true, name: file.name, artist: '本地音乐' }
  }))
  input.value = ''
  playAt(0)
}

const cur = computed(() => tracks.value[idx.value] || null)

const modeLabel = computed(() => ({ list: '列表循环', one: '单曲循环', random: '随机播放' }[mode.value]))

async function startAudio(player: HTMLAudioElement) {
  error.value = ''
  try { await player.play() }
  catch {
    if (audio === player && !player.error) error.value = '播放未开始，请再次点击播放。'
  }
}
async function playAt(i:number) {
  const t = tracks.value[i]
  if (!t) { panel.value = true; return }
  release()
  idx.value = i
  error.value = ''
  const player = new Audio()
  audio = player
  const listen = (event: keyof HTMLMediaElementEventMap, fn: () => void) => player.addEventListener(event, () => {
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
  if ('mediaSession' in navigator && 'MediaMetadata' in window) {
    navigator.mediaSession.metadata = new MediaMetadata({title:t.name, artist:t.artist, album:'爱星云'})
  }
  player.src = t.url
  await startAudio(player)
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
    n = (idx.value + 1 + Math.floor(Math.random() * (tracks.value.length - 1))) % tracks.value.length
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

function seek(v:number) { if (audio && duration.value) current.value = audio.currentTime = v }
function setVolume(v:number) { if (audio) audio.volume = v / 100 }
function setOne() { mode.value = mode.value === 'one' ? 'list' : 'one' }

function fmtTime(s:number) {
  if (!s || !isFinite(s)) return '0:00'
  s = Math.floor(s)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const fmtDur = () => duration.value || cur.value?.seconds ? fmtTime(duration.value || cur.value.seconds) : '--:--'

function dismiss(event: PointerEvent) {
  if (panel.value && event.target instanceof Element && !event.target.closest('.music-player,.mini-bar,[aria-label="音乐播放器"]')) panel.value = false
}
function escape(e:KeyboardEvent) {
  if (e.key==='Escape') panel.value = false
}
const mediaActions = {
  play: () => audio?.paused && startAudio(audio),
  pause: () => audio?.pause(),
  previoustrack: prev,
  nexttrack: () => next(false),
}
function bindMedia(enabled: boolean) {
  if (!('mediaSession' in navigator)) return
  for (const key of Object.keys(mediaActions) as (keyof typeof mediaActions)[]) {
    try { navigator.mediaSession.setActionHandler(key, enabled ? mediaActions[key] : null) }
    catch { /* Some devices support only play and pause. */ }
  }
}
onMounted(()=>{
  bindMedia(true)
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('keydown',escape)
})
onUnmounted(()=>{
  bindMedia(false)
  document.removeEventListener('pointerdown',dismiss)
  document.removeEventListener('keydown',escape)
})
defineExpose({ toggle, cur })
onUnmounted(() => replaceTracks([]))
</script>

<style scoped lang="scss">
.music-player { position:fixed;right:16px;top:calc(72px + env(safe-area-inset-top));z-index:2100 }
.cover { width: 40px; height: 40px; border-radius: 50%; overflow: hidden; flex: none; display: grid; place-items: center; background: var(--bg-soft); border: 1px solid var(--border-soft); }
.cover img { width: 100%; height: 100%; object-fit: cover; }
.cover.spin { animation: rotate 16s linear infinite; }
@keyframes rotate { to { transform: rotate(360deg); } }

.panel {
  position:absolute;right:0;top:0;width:340px; max-width: calc(100vw - 24px); max-height: calc(100dvh - 96px);
  display: flex; flex-direction: column;
  background: var(--card); border: 1px solid var(--border); border-radius: 18px;
  box-shadow: var(--shadow-lg); overflow: auto;
}
.panel-head { display: flex; align-items: center; gap: 12px; padding: 16px 16px 8px; }
.cover.big { width: 56px; height: 56px; }
.now-info { min-width: 0; flex: 1; }
.now-name { font-size: 15px; font-weight: 700; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.now-artist { font-size: 12px; color: var(--text-dim); }

.wave { height:36px; margin:2px 16px 0; opacity:.78 }
.ripple .cover { background:conic-gradient(#67f7df,#4673da,#713acd,#67f7df); }
.progress-row { display: flex; align-items: center; padding: 4px 16px 0; }
.time { font-size: 11px; color: var(--text-faint); flex: none; }

.controls { padding-top: 4px; }
.vol { color: var(--text-dim);flex-wrap:nowrap }

.list-label { padding: 12px 16px 6px; font-size: 12px; font-weight: 700; color: var(--text-dim); flex: none; }
.source-row { display:flex; justify-content:space-around; padding:4px 8px; }
.panel > * { flex-shrink:0 }
.track-list { flex: none; }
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

.now{display:flex;align-items:center;gap:12px;min-width:0;flex:1}
@media(max-width:480px){.music-player{right:12px;top:calc(62px + env(safe-area-inset-top))}}
.music-player .cover { background:repeating-radial-gradient(circle,transparent 0 3px,#00153138 3.5px 4px),conic-gradient(#88ffdc,#247392,#29307a,#4a98de,#88ffdc);color:white; }
.sunrise .cover { background:conic-gradient(#ffde95,#dc7068,#673b88,#ffde95); }
.track { min-height:42px }
.panel { border-color:color-mix(in srgb,var(--accent-3) 25%,var(--border)); }
.source-row { border-block:1px solid var(--border);margin:8px 0; }
@media(prefers-reduced-motion:reduce){.cover.spin{animation:none}}
</style>
