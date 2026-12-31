const routes = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', component: () => import('@/pages/IndexPage.vue') },
      { path: 'case/:id', component: () => import('@/pages/CasePage.vue'), props: true },
      { path: ':catchAll(.*)*', component: () => import('@/pages/ErrorNotFound.vue') },
    ],
  },
]

export default routes
