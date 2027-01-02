// 技术栈字典：id → 展示信息。所有案例通过 techs 数组引用这里的 id，
// 从而形成「案例 ↔ 技术」的多对多联动关系。
export const techCategories = [
  { id: 'frontend', name: '前端', color: '#5b8cff' },
  { id: 'dataviz', name: '可视化', color: '#22d3ee' },
  { id: 'backend', name: '后端', color: '#8b5cf6' },
  { id: 'data', name: '数据与中间件', color: '#f59e0b' },
  { id: 'comm', name: '通信', color: '#f472b6' },
]

export const techs = {
  vue3:      { name: 'Vue 3', cat: 'frontend', note: 'Composition API / script setup' },
  vue2:      { name: 'Vue 2.6', cat: 'frontend', note: '存量系统基线' },
  quasar:    { name: 'Quasar 2', cat: 'frontend', note: 'Material 组件 + Vite 工具链' },
  pinia:     { name: 'Pinia', cat: 'frontend', note: '全局联动状态' },
  vite:      { name: 'Vite', cat: 'frontend', note: '极速构建' },
  typescript:{ name: 'TypeScript', cat: 'frontend', note: '类型化业务与地图模块' },
  elementplus:{ name: 'Element Plus', cat: 'frontend', note: '企业级表单与反馈组件' },
  unocss:    { name: 'UnoCSS', cat: 'frontend', note: '原子化样式' },
  echarts:   { name: 'ECharts', cat: 'dataviz', note: '趋势 / 分布 / 处置率图表' },
  cesium:    { name: 'Cesium', cat: 'dataviz', note: '三维地图与双底图纠偏' },
  geotiff:   { name: 'GeoTIFF', cat: 'dataviz', note: '遥感影像解码与多期卷帘' },
  maplibre: { name: 'MapLibre GL', cat: 'dataviz', note: '矢量航迹、栅格影像与卷帘' },
  leaflet:   { name: 'Leaflet', cat: 'dataviz', note: '地理底图' },
  antdv:     { name: 'Ant Design Vue', cat: 'frontend', note: '后台 UI' },
  d3:        { name: 'D3.js', cat: 'dataviz', note: 'd3-force / hierarchy / zoom' },
  three:     { name: 'Three.js', cat: 'dataviz', note: 'WebGL 3D 场景与地形网格' },
  webgl2:    { name: 'WebGL 2', cat: 'dataviz', note: 'DEM 网格与片元着色器等高线' },
  offscreen: { name: 'OffscreenCanvas', cat: 'dataviz', note: '固定地形缓存与动态覆盖层' },
  worker:    { name: 'Web Worker', cat: 'frontend', note: '布局计算与主线程绘制分离' },
  transition:{ name: 'View Transitions', cat: 'frontend', note: '支持减少动态效果的主题过渡' },
  css:       { name: 'CSS', cat: 'frontend', note: '现代特性 / 合成层动画 / 容器查询' },
  canvas:    { name: 'Canvas', cat: 'dataviz', note: '大规模渲染层' },
  spring:    { name: 'Spring Boot', cat: 'backend', note: '2.3.1 服务框架' },
  snowy:     { name: 'Snowy', cat: 'backend', note: '1.6.0 快速开发平台' },
  mybatis:   { name: 'MyBatis-Plus', cat: 'backend', note: 'ORM' },
  postgres:  { name: 'PostgreSQL', cat: 'data', note: '主库' },
  mongo:     { name: 'MongoDB', cat: 'data', note: 'v_system_20' },
  redis:     { name: 'Redis', cat: 'data', note: '缓存 / 切片索引' },
  activemq:  { name: 'ActiveMQ', cat: 'data', note: '消息总线' },
  mqtt:      { name: 'MQTT', cat: 'comm', note: '实时数据订阅' },
  protobuf:  { name: 'Protobuf', cat: 'comm', note: '二进制协议 + pako 压缩' },
  sse:       { name: 'SSE', cat: 'comm', note: '服务端推送回放流' },
  axios:     { name: 'Axios', cat: 'comm', note: '业务接口与适配层' },
}

export const techIds = Object.keys(techs)
