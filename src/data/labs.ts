export interface LabField {
  label: string
  initial: number | boolean | string
  min?: number
  max?: number
  step?: number
  mode?: string
  options?: Record<string, string>
}
const slider = (label: string, initial: number, min: number, max: number, step = 1): LabField => ({ label, initial, min, max, step })
const toggle = (label: string, initial: boolean): LabField => ({ label, initial })
const choice = (label: string, initial: string | number, options: Record<string,string>): LabField => ({ label, initial, options })
const running = toggle('运行', true)

export const labs = {
  graph: {
    title: '关系图谱', icon: 'hub', caseId: 'relation-graph', source: 'lib/graph.worker.ts',
    tip: '放大查看枢纽，点击节点固定位置。调整力参数会重新生成网络，框选和连线开关保留布局。',
    principle: 'Worker 在后台迭代斥力、弹簧和碰撞约束，用 Float32Array 传回坐标。提高斥力会让节点分散，增大碰撞间距会扩大每个节点的排斥范围。缩放到 0.5 倍以下隐藏连线。',
    fields: {
      running: toggle('运行布局', true), count: slider('节点数', 5000, 500, 8000, 500), charge: slider('斥力强度', 18, 1, 60),
      distance: slider('连线目标长度', 16, 5, 80), gap: slider('碰撞间距', 1, 0, 8),
      showLinks: toggle('显示连线', true), brushMode: toggle('框选节点', false),
    },
  },
  hexgrid: {
    title: '六边形网格', icon: 'hexagon', caseId: 'hexgrid', source: 'lib/hex.ts',
    tip: '依次点选起点和终点，打开编辑障碍后点击网格，再对比路径步数和扩展格数。',
    principle: '像素坐标先反解为轴坐标，再按 q + r + s = 0 修正舍入误差。A* 以累计代价与六边形距离之和决定搜索顺序，普通范围圈表示几何距离。代价等时圈使用分桶 Dijkstra 计算预算内的可达格。Leaflet 按瓦片缓存地形，悬停仅更新透明覆盖层。',
    fields: {
      cols: slider('列数', 30, 20, 50), rows: slider('行数', 18, 15, 30),
      costMode: choice('移动成本', 'terrain', { terrain: '地形代价', uniform: '等代价' }),
      budgetMode: toggle('代价等时圈', false), flat: toggle('平顶朝向', false), editBlocks: toggle('编辑障碍', false),
      showCoords: toggle('坐标标注', false), showRange: toggle('显示范围', true), radius: slider('范围半径', 3, 1, 9),
    },
  },
  wargame: {
    title: '兵棋推演', icon: 'flag', caseId: 'wargame', source: 'lib/battle.ts',
    tip: '暂停后点选单位查看路径。修改双方编制或攻击倍率会重新开局。',
    principle: '使用固定随机种子重现战报。每次推进先检查射程和冷却，再寻找可达路径。单位的行动周期和地形防御系数会改变交战结果，伤害包含随机波动。',
    fields: { running, speed: slider('推演倍速', 3, 1, 10), squad: slider('每方单位数', 6, 1, 6), power: slider('攻击倍率 (%)', 100, 50, 200, 10) },
  },
  sse: {
    title: 'SSE 回放', icon: 'sync_alt', caseId: 'sse-replay', source: 'lib/replay.ts',
    tip: '调低客户端 A 的处理速度，观察缓冲区、高水位和暂停信令。拖动进度条暂停定位。构建后运行 npm run preview 可接入真实 SSE。',
    principle: '离线录制或 EventSource 接收后，在浏览器模拟三端分发。按序提交，合计在途和缓冲达到高水位时暂停，下降到低水位后恢复。低水位取高水位的一半向下取整。全员同步限制最快和最慢客户端的进度差。',
    fields: { running, sliceMs: choice('分片时长', 200, {200:'200 ms',500:'500 ms',1000:'1 s'}),
      batch: choice('推送批量', 2, {1:'1',2:'2',4:'4'}), highWater: slider('高水位', 8, 3, 12), rateA: slider('客户端 A 速率', 6, 1, 20),
      barrier: toggle('全员同步', true), slowC: toggle('慢客户端 C', true), jitter: toggle('网络抖动', false) },
  },
  gis: {
    title: 'Web GIS', icon: 'satellite_alt', caseId: 'remote-sensing', source: 'components/MonitorGlobe.vue',
    tip: '拖动白色分界线对比两期工程影像，点选地块查看趋势。打开图层设置，或导入两幅本地 GeoTIFF 对比实际影像。',
    principle: '坐标工具以经度在前、纬度在后输入。Web Mercator 在高纬度放大距离，因此两点间距离用球面半正矢公式估算。Cesium 使用左右两个影像图层和场景分界线实现卷帘。卫星底图不随期次变化，本地影像仅在浏览器内处理。',
    fields: { labels: toggle('地块标注', true), buildings: toggle('三维进度柱', false), brightness: slider('影像亮度 (%)', 100, 40, 180), contrast: slider('影像对比度 (%)', 100, 40, 180), opacity: slider('影像透明度 (%)', 100, 0, 100), split: slider('影像分界 (%)', 52, 10, 90), warningFilter: choice('预警状态', 'all', { all:'全部',open:'未解除',resolved:'已解除' }) },
  },
  field: {
    title: '野外实习', icon: 'terrain', caseId: 'field', source: 'lib/contours.ts',
    tip: '选择实习路线漫游，沿高程图定位土壤与植物观察点。等高线支持矩形选区、线宽、等高距和高程标注；样带分析可联看三维地图与综合剖面。',
    principle: '漫游按三维折线累计里程，二分查找当前路段并插值，驱动相机、轨迹、高程和站点。等高线通过 DEM 三角网逐边插值并连接同高线段，按屏幕弧长标注。样带沿 WGS84 椭球测地线等距取样，按经纬度匹配 11 份栅格。Canvas 根据距离和高差调整纵轴，以色带、纹理和植被图标绘制综合剖面。剖面沿线坡角有正负，反转样带后符号反向。',
    fields: {
      mode: choice('实习工具','contour',{roam:'实习路线漫游',contour:'等高线分析',profile:'样带分析'}),
      subject: {...choice('实习主题','S',{S:'土壤实习',P:'植物实习'}),mode:'roam'},
      day: {...choice('行程',1,{1:'第一天',2:'第二天',3:'第三天'}),mode:'roam'},
      speed: {...choice('播放速度',15,{5:'5 m/s',15:'15 m/s',30:'30 m/s',60:'60 m/s'}),mode:'roam'},
      byStep: {...toggle('按 20 m 采样', true), mode:'profile'},
      lineWidth: {...slider('线宽 (px)',2,.5,10,.5),mode:'contour'},
      density: {...slider('标签密度',2,1,5),mode:'contour'},
      interval: {...slider('等高距 (m)', 20, 1, 500), mode:'contour'},
      samples: {...slider('手动采样点（关闭 20 m 后）', 201, 51, 401, 25), mode:'profile'},
    },
  },
  canvas: {
    title: 'Canvas 粒子', icon: 'auto_awesome', caseId: 'showcase', source: 'demos/ParticleDemo.vue',
    tip: '风场模式下粒子沿 Simplex 噪声场流动，拖尾形成流线。调节噪声尺度改变流线粗细，时间演化速度控制场变化快慢。试试不同配色方案。',
    principle: 'Simplex Noise 在三维空间（x, y, time）采样生成连续向量场，粒子沿场方向运动。拖尾效果通过半透明覆盖实现：每帧用低透明度背景色覆盖画布，旧轨迹逐渐淡出。粒子画线段（从上一帧位置到当前位置）而非圆点，形成连续流线。同颜色粒子合并路径批量描边，减少 draw call。',
    fields: {
      running,
      amount: slider('粒子数量', 1800, 100, 8000, 100),
      velocity: slider('移动速度', 60, 5, 200),
      flow: choice('粒子运动', 'wind', { drift: '星空', vortex: '涡旋', wind: '风场', wave: '波浪' }),
      trail: toggle('保留轨迹', true),
      noiseScale: slider('噪声尺度', 0.003, 0.001, 0.02, 0.001),
      timeScale: slider('演化速度', 0.3, 0.05, 2, 0.05),
      trailFade: slider('轨迹衰减', 0.08, 0.01, 0.3, 0.01),
      lineWidth: slider('线宽', 1.2, 0.3, 4, 0.1),
      colorScheme: choice('配色方案', 'aurora', { aurora: '极光', ocean: '海洋', sunset: '日落', neon: '霓虹', mono: '单色' }),
      reach: slider('交互半径', 120, 30, 300),
      attract: toggle('吸引模式', false),
    },
  },
  terrain: {
    title: '3D 地形', icon: 'landscape', caseId: 'terrain', source: 'demos/TerrainDemo.vue',
    tip: '右侧 lil-gui 面板实时调参：噪声频率控制地形复杂度，振幅控制山高，八度控制细节层次，山脊锐度让山脊更锋利。水面高度和雾效密度可以改变场景氛围。',
    principle: 'Simplex Noise 在二维平面上采样，多层叠加（分形布朗运动）生成自然地形。每个顶点的高程决定其颜色：深水→浅水→草地→森林→岩石→积雪。lil-gui 通过 Proxy 监听参数变化，触发地形重新生成。',
    fields: {
      autoRotate: toggle('自动旋转', false),
      wireframe: toggle('线框模式', false),
    },
  },
}
