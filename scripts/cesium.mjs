import { cpSync, mkdirSync } from 'node:fs'

// 仅在安装时复制官方浏览器构建，开发与 Pages 均从同源加载。
const dest = 'public/cesium'
mkdirSync(dest, { recursive: true })
for (const path of ['Cesium.js', 'Workers', 'Assets', 'Widgets', 'ThirdParty']) {
  cpSync('node_modules/cesium/Build/Cesium/' + path, dest + '/' + path, { recursive: true })
}
cpSync('node_modules/cesium/LICENSE.md', dest + '/LICENSE.md')
cpSync('node_modules/cesium/ThirdParty.json', dest + '/ThirdParty.json')
