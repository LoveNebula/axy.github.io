import type { RouteRecordRaw } from 'vue-router'
const routes: RouteRecordRaw[] = [
  { path: '/lab', redirect: '/lab/graph' },
  {
    path: '/lab/:id(graph|vector|hexgrid|wargame|sse|gis|field|canvas|terrain|reaction-diffusion|lsystem|fluid|raymarching|audio-synth|css)',
    name: 'lab',
    component: () => import('@/pages/LabPage.vue'),
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/IndexPage.vue') },
      { path: 'css', component: () => import('@/pages/CssPage.vue') },
      // 兼容已分享的旧案例地址
      { path: 'case/agriculture-credit', redirect: '/case/remote-sensing' },
      { path: 'case/:id', component: () => import('@/pages/CasePage.vue'), props: true },
      { path: ':catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
    ],
  },
]

export default routes
