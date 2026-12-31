<template>
  <q-page>
    <HeroSection />
    <KpiBar class="kpi-wrap" />
    <CaseExplorer />
    <PathLab />
    <AboutSection />
    <TechSection />
    <TimelineRail />
    <NewsSection />
    <div class="spacer" />
  </q-page>
</template>

<script setup>
import HeroSection from '@/components/HeroSection.vue'
import KpiBar from '@/components/KpiBar.vue'
import CaseExplorer from '@/components/CaseExplorer.vue'
import TimelineRail from '@/components/TimelineRail.vue'
import PathLab from '@/components/PathLab.vue'
import AboutSection from '@/components/AboutSection.vue'
import TechSection from '@/components/TechSection.vue'
import NewsSection from '@/components/NewsSection.vue'
</script>

<style scoped lang="scss">
.kpi-wrap { margin-top: -12px; margin-bottom: 8px; }
.spacer { height: 40px; }
</style>
