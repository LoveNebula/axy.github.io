import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useLinkStore } from '@/stores/link'

/**
 * Canvas 演示通用底座：
 * - DPR 自适应尺寸（ResizeObserver）
 * - requestAnimationFrame 循环 + FPS 统计，并回写全局 store
 * - 主题变化时触发重绘（绘制函数从 CSS 变量取色）
 */
export function useCanvas(canvasRef, { continuous = true, onFrame, name = '' }: {continuous?: boolean; name?: string; onFrame?: (ctx: CanvasRenderingContext2D, width: number, height: number, time: number) => void} = {}) {
  const store = useLinkStore()
  const fps = ref(0)
  const size = ref({ w: 0, h: 0 })
  let ctx = null
  let raf = 0
  let ro = null
  let frames = 0
  let lastT = performance.now()
  let idleTimer

  function resize() {
    const c = canvasRef.value
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = c.getBoundingClientRect()
    const w = Math.max(1, Math.floor(rect.width))
    const h = Math.max(1, Math.floor(rect.height))
    if (c.width !== Math.floor(w * dpr) || c.height !== Math.floor(h * dpr)) {
      c.width = Math.floor(w * dpr)
      c.height = Math.floor(h * dpr)
    }
    ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    size.value = { w, h }
    requestDraw()
  }

  function loop(t) {
    raf = 0
    if (!ctx) return
    onFrame?.(ctx, size.value.w, size.value.h, t)
    frames++
    if (continuous) requestDraw()
    else if (name) {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        frames = fps.value = 0
        lastT = performance.now()
        store.setLive({ fps: 0, label: name + ' · 静止' })
      }, 1100)
    }
    if (t - lastT >= 1000) {
      fps.value = Math.round((frames * 1000) / (t - lastT))
      frames = 0
      lastT = t
      if (name) store.setLive({ fps: fps.value, label: `${name} · FPS` })
    }
  }

  function requestDraw() {
    if (ctx && !raf) raf = requestAnimationFrame(loop)
  }

  onMounted(() => {
    resize()
    ro = new ResizeObserver(() => resize())
    ro.observe(canvasRef.value)
  })

  onBeforeUnmount(() => {
    ctx = null
    clearTimeout(idleTimer)
    cancelAnimationFrame(raf)
    ro && ro.disconnect()
  })

  watch(() => store.dark, requestDraw)

  return { fps, size, requestDraw }
}
