import { inject, ref, toRef } from 'vue'

// 普通案例保持自己的状态，工作台通过同一个 ref 双向调参。
export const labKey = Symbol('lab')
export function param(key, fallback) {
  const settings = inject(labKey, null)
  return settings && key in settings ? toRef(settings, key) : ref(fallback)
}

export const labPath = id => '/lab/' + ({
  'relation-graph': 'graph', 'remote-sensing': 'gis', 'sse-replay': 'sse', showcase: 'canvas',
}[id] || id)
