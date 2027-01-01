// Configuration for your app
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from '#q-app'

// 站点部署在 GitHub Pages 的项目子路径下：https://lovenebula.github.io/axy.github.io/
const PUBLIC_PATH = '/axy.github.io/'

export default defineConfig((/* ctx */) => {
  return {
    // boot 文件见 src/boot/
    boot: [],

    css: ['app.scss'],

    extras: [
      'roboto-font',
      'material-icons',
    ],

    build: {
      vueOptionsAPI: true, // 原平台样带 Canvas 使用 Options API
      vueRouterMode: 'hash', // GitHub Pages 无需 404 回退即可直接访问任意路由
      publicPath: PUBLIC_PATH,
      // distDir: 'dist/spa',

      // Vite 配置扩展：让新安装的依赖被预构建，避免 504 Outdated Optimize Dep
      extendViteConf(viteConf) {
        viteConf.optimizeDeps = viteConf.optimizeDeps || {}
        viteConf.optimizeDeps.include = viteConf.optimizeDeps.include || []
        viteConf.optimizeDeps.include.push('three', 'lil-gui', 'simplex-noise')
        viteConf.optimizeDeps.include.push('three/addons/controls/OrbitControls.js')
      },
    },

    devServer: {
      open: false,
      port: 9100,
    },

    framework: {
      config: {
        brand: {
          primary: '#5b8cff',
          secondary: '#8b5cf6',
          accent: '#22d3ee',
          dark: '#0b0d12',
          'dark-page': '#0b0d12',
          positive: '#22d3ee',
          negative: '#f472b6',
          info: '#5b8cff',
          warning: '#f59e0b',
        },
        dark: true,
        notify: { position: 'bottom-right' },
      },

      plugins: ['Dark', 'Notify', 'Loading'],
    },

    // https://v2.quasar.dev/options/animations
    animations: [],
  }
})
