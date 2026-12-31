const slider = (label, initial, min, max, step = 1) => ({ label, initial, min, max, step })
const toggle = (label, initial) => ({ label, initial })
const choice = (label, initial, options) => ({ label, initial, options })
const running = toggle('运行', true)

export const labs = {
  graph: {
    title: '关系图谱', icon: 'hub', caseId: 'relation-graph', source: 'lib/graph.worker.js',
    tip: '放大查看枢纽，点击节点固定位置。调整力参数会重新生成网络，框选和连线开关保留布局。',
    principle: 'Worker 在后台迭代斥力、弹簧和碰撞约束，用 Float32Array 传回坐标。提高斥力会让节点分散，增大碰撞间距会扩大每个节点的排斥范围。缩放到 0.5 倍以下隐藏连线。',
    fields: {
      running: toggle('运行布局', true), count: slider('节点数', 5000, 500, 8000, 500), charge: slider('斥力强度', 18, 1, 60),
      distance: slider('连线目标长度', 16, 5, 80), gap: slider('碰撞间距', 1, 0, 8),
      showLinks: toggle('显示连线', true), brushMode: toggle('框选节点', false),
    },
  },
  hexgrid: {
    title: '六边形网格', icon: 'hexagon', caseId: 'hexgrid', source: 'lib/hex.js',
    tip: '依次点选起点和终点，打开编辑障碍后点击网格，再对比路径步数和扩展格数。',
    principle: '像素坐标先反解为轴坐标，再按 q + r + s = 0 修正舍入误差。A* 以累计代价与六边形距离之和决定搜索顺序，范围圈只表示几何距离。',
    fields: {
      cols: slider('列数', 30, 20, 50), rows: slider('行数', 18, 15, 30),
      costMode: choice('移动成本', 'terrain', { terrain: '地形代价', uniform: '等代价' }),
      flat: toggle('平顶朝向', false), editBlocks: toggle('编辑障碍', false),
      showCoords: toggle('坐标标注', false), showRange: toggle('显示范围', true), radius: slider('范围半径', 3, 1, 9),
    },
  },
  wargame: {
    title: '兵棋推演', icon: 'flag', caseId: 'wargame', source: 'lib/battle.js',
    tip: '暂停后点选单位查看路径。修改双方编制或攻击倍率会重新开局。',
    principle: '每次推进先检查射程和冷却，再寻找可达路径。单位的行动周期和地形防御系数会改变交战结果，伤害包含随机波动。',
    fields: { running, speed: slider('推演倍速', 3, 1, 10), squad: slider('每方单位数', 6, 1, 6), power: slider('攻击倍率 (%)', 100, 50, 200, 10) },
  },
  sse: {
    title: 'SSE 回放', icon: 'sync_alt', caseId: 'sse-replay', source: 'demos/SseReplayDemo.vue',
    tip: '调低客户端 A 的处理速度，观察缓冲区、高水位和暂停信令。切换抖动或慢客户端会重新回放。',
    principle: '定时器模拟分片推送。缓冲达到高水位时暂停，下降到低水位后恢复。低水位取高水位的一半向下取整。全员同步限制最快和最慢客户端的进度差。',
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
  canvas: {
    title: 'Canvas 粒子', icon: 'auto_awesome', caseId: 'showcase', source: 'demos/ParticleDemo.vue',
    tip: '在画布上移动指针或按住拖动，观察粒子偏转。逐步增加数量，对比帧间隔。',
    principle: '粒子按时间差移动，离开边缘后从对侧进入。用距离平方筛选交互范围，每种颜色合并成一条路径批量填充。',
    fields: { running, amount: slider('粒子数量', 1200, 100, 6000, 100), velocity: slider('移动速度', 36, 5, 150),
      reach: slider('交互半径', 120, 30, 300), attract: toggle('吸引模式', false) },
  },
}
