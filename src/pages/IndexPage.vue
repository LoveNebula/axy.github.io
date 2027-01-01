<template>
  <q-page>
    <HeroSection />
    <LabRail />
    <CaseExplorer />
    <KpiBar class="kpi-wrap" />
    <PathLab />
    <AboutSection />
    <TechSection />
    <TimelineRail />
    <div class="spacer" />
  </q-page>
</template>

<script setup lang="ts">
import HeroSection from '@/components/HeroSection.vue'
import LabRail from '@/components/LabRail.vue'
import KpiBar from '@/components/KpiBar.vue'
import CaseExplorer from '@/components/CaseExplorer.vue'
import TimelineRail from '@/components/TimelineRail.vue'
import PathLab from '@/components/PathLab.vue'
import AboutSection from '@/components/AboutSection.vue'
import TechSection from '@/components/TechSection.vue'
</script>

<style scoped lang="scss">
.kpi-wrap { margin-top: 0; margin-bottom: 8px; }
.spacer { height: 40px; }
</style>
