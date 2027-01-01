import type { RouteRecordRaw } from 'vue-router'
const routes: RouteRecordRaw[] = [
  { path: '/lab', redirect: '/lab/graph' },
  {
    path: '/lab/:id(graph|hexgrid|wargame|sse|gis|field|canvas|terrain|reaction-diffusion|cellular-automata|lsystem|sorting|voronoi|fluid|genetic|raymarching|audio-synth|webgpu-particles)',
    name: 'lab',
    component: () => import('@/pages/LabPage.vue'),
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/IndexPage.vue') },
      // 兼容已分享的旧案例地址
      { path: 'case/agriculture-credit', redirect: '/case/remote-sensing' },
      { path: 'case/:id', component: () => import('@/pages/CasePage.vue'), props: true },
      { path: ':catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
    ],
  },
]

export default routes
