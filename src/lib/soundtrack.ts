import { ref } from 'vue'

export const panel = ref(false)
export const playing = ref(false)
export interface Track {
  name: string
  artist: string
  url: string
  local?: boolean
  seconds?: number
  /** Normalized RMS per 1/72 of the encoded track, ready before the first audio request. */
  peaks?: number[]
}
export const soundtrack: Track[] = [
  {
    name: '子午线', artist: '原创 · 电子律动', seconds: 64,
    url: import.meta.env.BASE_URL + 'audio/meridian.mp3',
    peaks: [32,27,23,20,13,16,32,27,25,24,16,19,31,27,24,26,23,23,32,27,25,22,16,25,30,26,26,20,16,22,25,22,25,24,22,29,30,26,28,23,17,36,29,23,25,16,22,36,31,27,25,17,27,27,22,24,24,22,36,34,28,33,21,12,6,3,2,2,2,2,2,2],
  },
  {
    name: '山脊晨光', artist: '原创 · 钢琴与弦乐', seconds: 60,
    url: import.meta.env.BASE_URL + 'audio/summit.mp3',
    peaks: [16,7,2,12,8,2,17,14,2,5,2,10,16,8,6,17,8,7,20,13,12,6,2,2,20,14,8,11,2,9,13,13,2,25,11,4,13,4,5,20,16,14,26,16,9,25,27,15,23,12,4,35,29,26,24,20,12,36,8,5,6,2,2,19,11,14,4,2,2,27,3,2],
  },
  {
    name: '微澜', artist: '原创 · 氛围电子', seconds: 90,
    url: import.meta.env.BASE_URL + 'audio/ripple.mp3',
    peaks: [22,23,22,15,8,21,16,15,10,8,31,27,20,7,21,23,22,17,9,27,22,19,13,7,24,18,13,9,16,32,26,14,5,27,21,20,17,16,36,30,20,23,22,34,32,27,23,30,23,21,19,20,32,23,20,17,23,27,24,23,16,30,29,24,23,27,30,21,23,14,9,6],
  },
]
