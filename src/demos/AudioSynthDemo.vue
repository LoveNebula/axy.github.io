<template>
  <DemoFrame title="Web Audio · 合成器" :fps="fps">
    <template #tools>
      <q-btn flat dense icon="play_arrow" label="播放" @click="play" :disable="playing" />
      <q-btn flat dense icon="stop" label="停止" @click="stop" :disable="!playing" />
      <q-select v-model="preset" dense outlined size="sm" :options="presetOptions" emit-value map-options label="预设" style="min-width:120px" @update:model-value="applyPreset" />
    </template>
    <div class="synth-container">
      <canvas ref="canvas" class="visualizer" />
      <div class="keyboard">
        <div v-for="note in notes" :key="note" class="key" :class="{ active: activeNote === note }" @mousedown="playNote(note)" @mouseup="stopNote" @mouseleave="stopNote">
          {{ note }}
        </div>
      </div>
    </div>
  </DemoFrame>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import DemoFrame from '@/components/DemoFrame.vue'
import { param } from '@/lib/lab'

const canvas = ref<HTMLCanvasElement>()
const waveform = param('waveform', 'sine')
const attack = param('attack', 0.1)
const decay = param('decay', 0.2)
const sustain = param('sustain', 0.5)
const release = param('release', 0.3)
const filterFreq = param('filterFreq', 1000)
const filterQ = param('filterQ', 1)
const lfoRate = param('lfoRate', 5)
const lfoDepth = param('lfoDepth', 50)
const reverbMix = param('reverbMix', 0.3)
const delayTime = param('delayTime', 0.3)
const delayFeedback = param('delayFeedback', 0.4)

const preset = ref('pad')
const playing = ref(false)
const activeNote = ref('')
const fps = ref(0)

const notes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5']

const presets: Record<string, any> = {
  pad: { waveform: 'sine', attack: 0.5, decay: 0.3, sustain: 0.7, release: 1.0, filterFreq: 2000, reverbMix: 0.5 },
  pluck: { waveform: 'triangle', attack: 0.01, decay: 0.3, sustain: 0.2, release: 0.2, filterFreq: 3000, reverbMix: 0.2 },
  bass: { waveform: 'sawtooth', attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.1, filterFreq: 500, reverbMix: 0.1 },
  lead: { waveform: 'square', attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.2, filterFreq: 2000, lfoDepth: 100, reverbMix: 0.3 },
  bell: { waveform: 'sine', attack: 0.01, decay: 0.5, sustain: 0.1, release: 0.5, filterFreq: 4000, reverbMix: 0.6 },
}

const presetOptions = Object.keys(presets).map(k => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: k }))

// Web Audio 资源
let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
let filterNode: BiquadFilterNode | null = null
let lfoNode: OscillatorNode | null = null
let lfoGain: GainNode | null = null
let reverbNode: ConvolverNode | null = null
let reverbGain: GainNode | null = null
let delayNode: DelayNode | null = null
let delayFeedbackNode: GainNode | null = null
let analyserNode: AnalyserNode | null = null
let currentOsc: OscillatorNode | null = null
let currentGain: GainNode | null = null

let animationId = 0
let disposed = false

function initAudio() {
  if (audioCtx || disposed) return

  audioCtx = new AudioContext()
  masterGain = audioCtx.createGain()
  masterGain.gain.value = 0.3

  // 滤波器
  filterNode = audioCtx.createBiquadFilter()
  filterNode.type = 'lowpass'
  filterNode.frequency.value = filterFreq.value
  filterNode.Q.value = filterQ.value

  // LFO
  lfoNode = audioCtx.createOscillator()
  lfoNode.frequency.value = lfoRate.value
  lfoGain = audioCtx.createGain()
  lfoGain.gain.value = lfoDepth.value
  lfoNode.connect(lfoGain)
  lfoGain.connect(filterNode.frequency)
  lfoNode.start()

  // 混响（简单的噪声脉冲响应）
  reverbNode = audioCtx.createConvolver()
  const reverbTime = 2
  const reverbBuffer = audioCtx.createBuffer(2, audioCtx.sampleRate * reverbTime, audioCtx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = reverbBuffer.getChannelData(channel)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2)
    }
  }
  reverbNode.buffer = reverbBuffer
  reverbGain = audioCtx.createGain()
  reverbGain.gain.value = reverbMix.value

  // 延迟
  delayNode = audioCtx.createDelay(1)
  delayNode.delayTime.value = delayTime.value
  delayFeedbackNode = audioCtx.createGain()
  delayFeedbackNode.gain.value = delayFeedback.value

  // 分析器
  analyserNode = audioCtx.createAnalyser()
  analyserNode.fftSize = 2048

  // 连接图
  filterNode.connect(masterGain)
  filterNode.connect(reverbNode)
  reverbNode.connect(reverbGain)
  reverbGain.connect(masterGain)
  filterNode.connect(delayNode)
  delayNode.connect(delayFeedbackNode)
  delayFeedbackNode.connect(delayNode)
  delayNode.connect(masterGain)
  masterGain.connect(analyserNode)
  analyserNode.connect(audioCtx.destination)
}

function noteToFreq(note: string): number {
  const noteMap: Record<string, number> = {
    'C4': 261.63, 'D4': 293.66, 'E4': 329.63, 'F4': 349.23,
    'G4': 392.00, 'A4': 440.00, 'B4': 493.88, 'C5': 523.25,
  }
  return noteMap[note] || 440
}

function playNote(note: string) {
  if (!audioCtx || disposed) return
  initAudio()
  if (!audioCtx) return

  stopNote()

  const freq = noteToFreq(note)
  currentOsc = audioCtx.createOscillator()
  currentGain = audioCtx.createGain()

  currentOsc.type = waveform.value as OscillatorType
  currentOsc.frequency.value = freq

  // ADSR 包络
  const now = audioCtx.currentTime
  currentGain.gain.setValueAtTime(0, now)
  currentGain.gain.linearRampToValueAtTime(1, now + attack.value)
  currentGain.gain.linearRampToValueAtTime(sustain.value, now + attack.value + decay.value)

  currentOsc.connect(currentGain)
  currentGain.connect(filterNode!)
  currentOsc.start(now)

  activeNote.value = note
  playing.value = true
}

function stopNote() {
  if (!audioCtx || !currentOsc || !currentGain) return

  const now = audioCtx.currentTime
  currentGain.gain.cancelScheduledValues(now)
  currentGain.gain.setValueAtTime(currentGain.gain.value, now)
  currentGain.gain.linearRampToValueAtTime(0, now + release.value)

  currentOsc.stop(now + release.value)
  currentOsc = null
  currentGain = null
  activeNote.value = ''
  playing.value = false
}

function play() {
  if (!audioCtx) initAudio()
  if (!audioCtx) return
  audioCtx.resume()
  playing.value = true
  visualize()
}

function stop() {
  stopNote()
  playing.value = false
  cancelAnimationFrame(animationId)
}

function applyPreset(name: string) {
  const p = presets[name]
  if (!p) return

  waveform.value = p.waveform
  attack.value = p.attack
  decay.value = p.decay
  sustain.value = p.sustain
  release.value = p.release
  filterFreq.value = p.filterFreq
  if (p.reverbMix !== undefined) reverbMix.value = p.reverbMix
  if (p.lfoDepth !== undefined) lfoDepth.value = p.lfoDepth
}

// 可视化
function visualize() {
  if (!analyserNode || !canvas.value || disposed) return

  const ctx = canvas.value.getContext('2d')
  if (!ctx) return

  const w = canvas.value.width = canvas.value.offsetWidth
  const h = canvas.value.height = 200

  const bufferLength = analyserNode.frequencyBinCount
  const dataArray = new Uint8Array(bufferLength)

  function draw() {
    if (disposed || !playing.value) return
    animationId = requestAnimationFrame(draw)

    analyserNode!.getByteTimeDomainData(dataArray)

    ctx.fillStyle = '#0a0e1a'
    ctx.fillRect(0, 0, w, h)

    ctx.lineWidth = 2
    ctx.strokeStyle = '#47d9f2'
    ctx.beginPath()

    const sliceWidth = w / bufferLength
    let x = 0

    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0
      const y = (v * h) / 2

      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)

      x += sliceWidth
    }

    ctx.lineTo(w, h / 2)
    ctx.stroke()
  }

  draw()
}

// 参数变化时更新音频节点
watch([filterFreq, filterQ], () => {
  if (filterNode) {
    filterNode.frequency.value = filterFreq.value
    filterNode.Q.value = filterQ.value
  }
})

watch([lfoRate, lfoDepth], () => {
  if (lfoNode && lfoGain) {
    lfoNode.frequency.value = lfoRate.value
    lfoGain.gain.value = lfoDepth.value
  }
})

watch(reverbMix, () => {
  if (reverbGain) reverbGain.gain.value = reverbMix.value
})

watch([delayTime, delayFeedback], () => {
  if (delayNode && delayFeedbackNode) {
    delayNode.delayTime.value = delayTime.value
    delayFeedbackNode.gain.value = delayFeedback.value
  }
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animationId)

  stopNote()

  if (lfoNode) {
    lfoNode.stop()
    lfoNode.disconnect()
  }
  if (lfoGain) lfoGain.disconnect()
  if (filterNode) filterNode.disconnect()
  if (reverbNode) reverbNode.disconnect()
  if (reverbGain) reverbGain.disconnect()
  if (delayNode) delayNode.disconnect()
  if (delayFeedbackNode) delayFeedbackNode.disconnect()
  if (masterGain) masterGain.disconnect()
  if (analyserNode) analyserNode.disconnect()

  if (audioCtx) {
    audioCtx.close()
    audioCtx = null
  }
})
</script>

<style scoped>
.synth-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.visualizer {
  width: 100%;
  height: 200px;
  background: #0a0e1a;
  border-radius: 8px;
}

.keyboard {
  display: flex;
  gap: 4px;
  justify-content: center;
}

.key {
  flex: 1;
  max-width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a2332;
  border: 1px solid #2a3a4a;
  border-radius: 6px;
  color: #e2edff;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  transition: all 0.1s;
}

.key:hover {
  background: #2a3a4a;
  border-color: #47d9f2;
}

.key.active {
  background: #47d9f2;
  color: #0a0e1a;
  border-color: #47d9f2;
}
</style>
