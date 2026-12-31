<template>
  <q-page>
    <HeroSection />
    <KpiBar class="kpi-wrap" />
    <CaseExplorer />
    <TechSection />
    <TimelineRail />
    <div class="spacer" />
  </q-page>
</template>

<script setup>
import HeroSection from '@/components/HeroSection.vue'
import KpiBar from '@/components/KpiBar.vue'
import CaseExplorer from '@/components/CaseExplorer.vue'
import TimelineRail from '@/components/TimelineRail.vue'
import TechSection from '@/components/TechSection.vue'
</script>

<style scoped lang="scss">
.kpi-wrap { margin-top: -12px; margin-bottom: 8px; }
.spacer { height: 40px; }
</style>
