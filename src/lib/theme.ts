// Canvas 演示与 Vue 组件共享的颜色来源：直接读取 CSS 设计令牌，
// 主题切换时 CSS 变量变化，画布随之重绘，无需维护两套调色板。

let cache = { key: '', map: new Map() }

function isDarkNow() {
  return document.body.classList.contains('body--dark')
}

export function cssVar(name) {
  const el = document.body
  const dark = isDarkNow()
  const key = dark ? 'dark' : 'light'
  if (cache.key !== key) { cache = { key, map: new Map() } }
  if (!cache.map.has(name)) {
    cache.map.set(name, getComputedStyle(el).getPropertyValue(name).trim())
  }
  return cache.map.get(name)
}

const FALLBACK = {
  '--bg': '#0b0d12', '--card': '#161a24', '--border': '#232936', '--text': '#e8ecf3',
  '--text-dim': '#9aa3b5', '--text-faint': '#6b7385', '--accent': '#5b8cff',
}

const v = (n) => cssVar(n) || FALLBACK[n]

export function palette() {
  const isDark = isDarkNow()
  return {
    bg: v('--bg'),
    card: v('--card'),
    border: v('--border'),
    text: v('--text'),
    dim: v('--text-dim'),
    faint: v('--text-faint'),
    accent: v('--accent'),
    isDark,
    terrain: isDark
      ? { 0: '#1b2231', 1: '#16302a', 2: '#3a3324', 3: '#10263c' }
      : { 0: '#e8ecdf', 1: '#bfe3c0', 2: '#e3d3a4', 3: '#bfe0f5' },
    red: '#f472b6',
    blue: '#5b8cff',
    path: '#22d3ee',
  }
}

/** rgba 工具 */
export function alpha(hex, a) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
