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
  'reaction-diffusion': {
    title: '反应扩散', icon: 'blur_on', caseId: 'reaction-diffusion', source: 'demos/ReactionDiffusionDemo.vue',
    tip: '选择预设图案快速开始，或用滑块微调 feed/kill 探索参数空间。打开笔刷模式在画布上绘制，观察图案的自组织涌现。',
    principle: 'Gray-Scott 模型模拟两种化学物质的反应-扩散过程。A 是反应物，B 是催化剂。feed 控制 A 的补充速率，kill 控制 B 的消耗速率。不同的 feed/kill 组合产生不同的 Turing 斑图。',
    fields: {
      running: toggle('运行', true),
      feed: slider('Feed Rate', 0.0367, 0.01, 0.09, 0.0001),
      kill: slider('Kill Rate', 0.0649, 0.03, 0.07, 0.0001),
      dA: slider('扩散系数 A', 1.0, 0.1, 2.0, 0.1),
      dB: slider('扩散系数 B', 0.5, 0.1, 1.0, 0.05),
      speed: slider('迭代速度', 8, 1, 20, 1),
      brushSize: slider('笔刷大小', 12, 5, 30, 1),
      colorMap: choice('色彩映射', 'viridis', { viridis: 'Viridis', plasma: 'Plasma', ocean: '海洋' }),
    },
  },
  'cellular-automata': {
    title: '元胞自动机', icon: 'grid_on', caseId: 'cellular-automata', source: 'demos/CellularAutomataDemo.vue',
    tip: '选择预设规则或自定义 B/S 字符串。点击画布绘制细胞，Shift+点击擦除。调节初始密度和演化速度，观察不同规则的涌现模式。',
    principle: '元胞自动机由网格、状态和规则组成。每个细胞根据邻居状态决定下一时刻的状态。B 规则决定何时出生，S 规则决定何时存活。B3/S23 是 Conway 生命游戏。',
    fields: {
      running: toggle('运行', true),
      birthRule: choice('出生规则', 'B3', { B2: 'B2', B3: 'B3', B36: 'B36', B3678: 'B3678', B35678: 'B35678', B34: 'B34', B1357: 'B1357' }),
      surviveRule: choice('存活规则', 'S23', { S: 'S', S23: 'S23', S12345: 'S12345', S45678: 'S45678', S5678: 'S5678', S125: 'S125', S34678: 'S34678', S34: 'S34', S1357: 'S1357' }),
      density: slider('初始密度', 0.3, 0.05, 0.8, 0.05),
      cellSize: slider('细胞大小', 4, 2, 10, 1),
      speed: slider('演化速度', 10, 1, 30, 1),
      colorMode: choice('着色模式', 'age', { age: '年龄', heat: '热力', mono: '单色' }),
      wrapEdges: toggle('环绕边界', true),
    },
  },
  lsystem: {
    title: 'L-System 分形', icon: 'park', caseId: 'lsystem', source: 'demos/LSystemDemo.vue',
    tip: '选择预设分形快速开始，或调节迭代次数、分支角度、长度衰减等参数。开启生长动画观察分形的构建过程。',
    principle: 'L-System 是一种字符串重写系统。公理（axiom）是初始字符串，规则（rules）定义如何替换字符。F 表示前进，+/- 表示转向，[] 表示保存/恢复状态。迭代多次后，简单的规则能生成复杂的分形结构。',
    fields: {
      iterations: slider('迭代次数', 5, 1, 10, 1),
      angle: slider('分支角度', 25, 5, 90, 1),
      lengthDecay: slider('长度衰减', 0.7, 0.5, 0.9, 0.05),
      randomness: slider('随机扰动', 0.1, 0, 0.5, 0.05),
      lineWidth: slider('线宽', 1.5, 0.5, 3, 0.1),
      colorMode: choice('着色模式', 'gradient', { gradient: '渐变', autumn: '秋色', mono: '单色' }),
      animate: toggle('生长动画', false),
    },
  },
  sorting: {
    title: '排序竞赛', icon: 'sort', caseId: 'sorting', source: 'demos/SortingDemo.vue',
    tip: '点击开始让 6 种排序算法并行竞速，观察不同算法在同一数据上的表现。尝试不同的数据分布，理解算法的时间复杂度。',
    principle: '排序算法的时间复杂度不仅取决于算法本身，还取决于数据分布。快排在随机数据上是 O(n log n)，但在近乎有序的数据上退化为 O(n²)。归并排序稳定但需要额外空间，堆排序不稳定但空间复杂度 O(1)。',
    fields: {
      dataSize: slider('数据规模', 50, 20, 100, 10),
      distribution: choice('数据分布', 'random', { random: '随机', nearly: '近乎有序', reversed: '逆序', duplicates: '大量重复' }),
      animationSpeed: slider('动画速度', 10, 1, 50, 1),
    },
  },
  voronoi: {
    title: 'Voronoi 图', icon: 'hexagon', caseId: 'voronoi', source: 'demos/VoronoiDemo.vue',
    tip: '点击画布添加点，观察 Voronoi 区域的动态调整。点击松弛迭代让点分布趋于均匀，形成美丽的蜂窝结构。',
    principle: 'Voronoi 图将平面划分为多个区域，每个区域内的点到该区域的种子点最近。Lloyd 松弛通过将每个点移动到其 Voronoi 单元的质心，迭代优化点分布，最终形成均匀的蜂窝结构。',
    fields: {
      pointCount: slider('点数', 100, 10, 300, 10),
      colorMode: choice('着色模式', 'random', { random: '随机', gradient: '渐变', area: '面积' }),
      showPoints: toggle('显示点', true),
      showEdges: toggle('显示边', true),
    },
  },
  fluid: {
    title: '流体模拟', icon: 'water', caseId: 'fluid', source: 'demos/FluidDemo.vue',
    tip: '在画布上拖动鼠标搅动液体，观察涡旋和扩散。调节粘度、涡度、压力迭代等参数，理解流体动力学的数值模拟。',
    principle: 'Navier-Stokes 方程描述流体运动。半拉格朗日平流处理对流项，Jacobi 迭代求解压力泊松方程，涡度约束增强细节。WebGL 双缓冲实现高效的 GPU 计算。',
    fields: {
      running: toggle('运行', true),
      viscosity: slider('粘度', 0.001, 0, 0.01, 0.001),
      vorticity: slider('涡度', 30, 0, 50, 1),
      pressureIterations: slider('压力迭代', 20, 5, 50, 5),
      dyeDissipation: slider('染料消散', 0.98, 0.9, 1, 0.01),
      velocityDissipation: slider('速度消散', 0.99, 0.9, 1, 0.01),
      splatRadius: slider('飞溅半径', 0.25, 0.1, 1, 0.05),
      splatForce: slider('飞溅力度', 6000, 1000, 10000, 500),
    },
  },
  genetic: {
    title: '遗传算法', icon: 'biotech', caseId: 'genetic', source: 'demos/GeneticDemo.vue',
    tip: '选择问题类型，点击运行观察种群进化。调节突变率、交叉率、选择压力，理解进化算法的参数敏感性。',
    principle: '遗传算法模拟自然选择：选择优秀个体、交叉产生后代、变异引入多样性。适应度函数定义了优化目标，种群在适应度景观上逐步进化。',
    fields: {
      running: toggle('运行', false),
      populationSize: slider('种群大小', 100, 20, 500, 20),
      mutationRate: slider('突变率', 0.01, 0.001, 0.1, 0.001),
      crossoverRate: slider('交叉率', 0.8, 0.1, 1, 0.05),
      tournamentSize: slider('锦标赛大小', 3, 2, 10, 1),
      eliteCount: slider('精英保留', 2, 0, 10, 1),
      speed: slider('进化速度', 5, 1, 20, 1),
    },
  },
  raymarching: {
    title: 'Ray Marching', icon: '3d_rotation', caseId: 'raymarching', source: 'demos/RayMarchingDemo.vue',
    tip: '拖动鼠标旋转相机，滚轮调节高度。选择不同场景，调节步进次数、光滑系数、反射等参数，理解 SDF 渲染原理。',
    principle: 'SDF（有符号距离函数）返回点到最近表面的距离。Ray Marching 沿光线步进，每步前进 SDF 值的距离，直到击中表面。法线通过梯度估计，软阴影通过二次光线步进计算。',
    fields: {
      maxSteps: slider('步进次数', 64, 16, 256, 16),
      maxDist: slider('最大距离', 100, 20, 200, 10),
      smoothness: slider('光滑系数', 0.3, 0, 1, 0.05),
      fogDensity: slider('雾效密度', 0.02, 0, 0.1, 0.005),
      reflections: slider('反射次数', 0, 0, 2, 1),
      autoRotate: toggle('自动旋转', true),
    },
  },
  'audio-synth': {
    title: '音频合成', icon: 'piano', caseId: 'audio-synth', source: 'demos/AudioSynthDemo.vue',
    tip: '点击虚拟键盘演奏音符，或选择预设音色。调节波形、ADSR 包络、滤波器、LFO、混响等参数，探索音频合成的无限可能。',
    principle: 'Web Audio API 提供音频合成链路：振荡器生成波形，ADSR 包络控制音量包络，滤波器塑造音色，LFO 添加动态调制，混响和延迟添加空间感。',
    fields: {
      waveform: choice('波形', 'sine', { sine: '正弦', square: '方波', sawtooth: '锯齿', triangle: '三角' }),
      attack: slider('Attack', 0.1, 0.01, 2, 0.01),
      decay: slider('Decay', 0.2, 0.01, 2, 0.01),
      sustain: slider('Sustain', 0.5, 0, 1, 0.05),
      release: slider('Release', 0.3, 0.01, 3, 0.01),
      filterFreq: slider('滤波频率', 1000, 100, 8000, 100),
      filterQ: slider('滤波 Q 值', 1, 0.1, 20, 0.1),
      lfoRate: slider('LFO 频率', 5, 0.1, 20, 0.1),
      lfoDepth: slider('LFO 深度', 50, 0, 500, 10),
      reverbMix: slider('混响混合', 0.3, 0, 1, 0.05),
      delayTime: slider('延迟时间', 0.3, 0.05, 1, 0.05),
      delayFeedback: slider('延迟反馈', 0.4, 0, 0.9, 0.05),
    },
  },
  'webgpu-particles': {
    title: 'WebGPU 粒子', icon: 'auto_awesome', caseId: 'webgpu-particles', source: 'demos/WebGPUParticlesDemo.vue',
    tip: 'WebGPU 计算着色器实现百万级粒子并行模拟。选择场模式（涡旋/引力/斥力），调节引力强度和阻尼。需要 Chrome 113+ 或 Edge 113+。',
    principle: 'WebGPU 的 compute pipeline 允许在 GPU 上执行通用计算。每个粒子由一个线程处理，64 个线程组成一个工作组。Storage buffer 存储粒子数据，compute shader 更新位置，render pipeline 绘制点精灵。',
    fields: {
      running: toggle('运行', true),
      particleCount: slider('粒子数量', 100000, 10000, 1000000, 10000),
      gravity: slider('引力强度', 0.5, 0, 2, 0.1),
      damping: slider('阻尼', 0.99, 0.9, 1, 0.01),
      fieldMode: choice('场模式', 'vortex', { vortex: '涡旋', attract: '引力', repel: '斥力' }),
    },
  },
}
