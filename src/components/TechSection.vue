<template>
  <section id="tech" class="tech">
    <div class="section-head">
      <div>
        <div class="eyebrow">Stack</div>
        <h2>技术栈联动</h2>
      </div>
      <p class="dim head-desc">技术树按领域分组，矩阵展示技术与案例的对应关系。两处共享同一份悬停与筛选状态。</p>
    </div>
    <div class="tech-grid">
      <TechTree />
      <TechMatrix />
    </div>
  </section>
</template>

<script setup lang="ts">
import TechTree from '@/components/TechTree.vue'
import TechMatrix from '@/components/TechMatrix.vue'
</script>

<style scoped lang="scss">
.tech { padding: 48px 24px; max-width: 1400px; margin: 0 auto; }
.section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; margin-bottom: 22px; }
.section-head h2 { font-size: clamp(24px, 3vw, 32px); font-weight: 700; letter-spacing: -1px; margin: 4px 0 0; }
.head-desc { font-size: 13px; max-width: 520px; }
.tech-grid { display: grid; grid-template-columns: minmax(320px, 1fr) minmax(360px, 1.1fr); gap: 16px; align-items: start; }
@media (max-width: 1000px) { .tech-grid { grid-template-columns: 1fr; } }
</style>
