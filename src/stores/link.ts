import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { cases, getCase } from '@/data/cases'
import { techs } from '@/data/techs'
import { phases } from '@/data/phases'

/**
 * 全局联动状态：首页所有区块都只读写这一个 store。
 * 任何一处（案例列表 / 技术矩阵 / 关系图 / 时间轴 / 搜索框）改变焦点，
 * 其他区块立刻据此重新计算高亮与过滤，这就是本站「多联动」的核心。
 */
export const useLinkStore = defineStore('link', () => {
  // ---- 焦点状态 ----
  const selectedCaseId = ref('wargame')
  const hoverCaseId = ref(null)
  const hoverTechId = ref(null)
  const filterTechId = ref(null)
  const activePhaseId = ref(null)
  const query = ref('')
  const dark = ref(true)
  const intensity = ref(55)
  const motion = ref(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  // ---- 演示组件回写的实时指标 ----
  const live = ref({ fps: 0, label: '', value: '' })

  // ---- 派生数据 ----
  const selectedCase = computed(() => getCase(selectedCaseId.value))

  const filteredCases = computed(() => {
    const q = (query.value || '').trim().toLowerCase()
    return cases.filter((c) => {
      if (filterTechId.value && !c.techs.includes(filterTechId.value)) return false
      if (q) {
        const hay = [c.name, c.short, c.tag, c.summary, ...c.techs, ...c.techs.map(t=>techs[t]?.name)].join(' ').toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  })

  /** 案例之间的「共享技术」关系边，供关系图使用 */
  const caseEdges = computed(() => {
    const edges = []
    for (let i = 0; i < cases.length; i++) {
      for (let j = i + 1; j < cases.length; j++) {
        const shared = cases[i].techs.filter((t) => cases[j].techs.includes(t))
        if (shared.length) {
          edges.push({ source: cases[i].id, target: cases[j].id, shared, weight: shared.length })
        }
      }
    }
    return edges
  })

  const relatedCases = computed(() => {
    const cur = selectedCase.value
    if (!cur) return []
    return cases
      .map((c) => ({ case: c, shared: c.techs.filter((t) => cur.techs.includes(t)) }))
      .filter((r) => r.case.id !== cur.id && r.shared.length > 0)
      .sort((a, b) => b.shared.length - a.shared.length)
  })

  // ---- 联动判定（所有区块共用） ----
  function isCaseDim(id) {
    if (hoverCaseId.value && hoverCaseId.value !== id) return true
    if (hoverTechId.value) {
      const c = getCase(id)
      if (!c || !c.techs.includes(hoverTechId.value)) return true
    }
    if (activePhaseId.value) {
      const p = phases.find((x) => x.id === activePhaseId.value)
      if (p && !p.cases.includes(id)) return true
    }
    return false
  }

  function isTechDim(techId) {
    const cid = hoverCaseId.value || selectedCaseId.value
    if (hoverTechId.value && hoverTechId.value !== techId) {
      // 悬停某项技术时，只点亮与它相关的案例所用的技术
      const related = cases.filter((c) => c.techs.includes(hoverTechId.value))
      if (!related.some((c) => c.techs.includes(techId))) return true
    }
    if (hoverCaseId.value) {
      const c = getCase(cid)
      if (c && !c.techs.includes(techId)) return true
    }
    return false
  }

  function isTechHot(techId) {
    return filterTechId.value === techId
  }

  function phaseOfCase(id) {
    return phases.filter((p) => p.cases.includes(id))
  }

  // ---- 动作 ----
  function selectCase(id) {
    if (id && getCase(id)) selectedCaseId.value = id
  }
  function hoverCase(id) { hoverCaseId.value = id }
  function hoverTech(id) { hoverTechId.value = id }
  function toggleFilterTech(id) {
    filterTechId.value = filterTechId.value === id ? null : id
  }
  function setPhase(id) { activePhaseId.value = activePhaseId.value === id ? null : id }
  function setLive(metrics) { live.value = { ...live.value, ...metrics } }

  const activeLinkCount = computed(() =>
    [hoverCaseId.value, hoverTechId.value, filterTechId.value, activePhaseId.value, (query.value || '').trim()].filter(Boolean).length,
  )

  return {
    selectedCaseId, hoverCaseId, hoverTechId, filterTechId, activePhaseId, query, dark, live, intensity, motion,
    selectedCase, filteredCases, caseEdges, relatedCases, activeLinkCount,
    isCaseDim, isTechDim, isTechHot, phaseOfCase,
    selectCase, hoverCase, hoverTech, toggleFilterTech, setPhase, setLive,
  }
})
