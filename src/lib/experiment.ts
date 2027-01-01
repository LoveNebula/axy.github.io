import { labs, type LabField } from '../data/labs.ts'

type Lab = keyof typeof labs
type Value = string | number | boolean
export type Settings = Record<string,Value>
type Presets = {
  [K in Lab]: { name:string; hint:string; values: Partial<Record<keyof typeof labs[K]['fields'],Value>> }[]
}
export const presets: Presets = {
  graph: [
    {name:'局部结构',hint:'放大枢纽并查看相邻节点，注意不同集群间的弱连接。',values:{count:1000,charge:32,gap:4,distance:35}},
    {name:'大图压力',hint:'比较关闭连线前后的帧间隔，观察布局收敛后的变化。',values:{count:8000,charge:10,gap:0,showLinks:false}},
  ],
  hexgrid: [
    {name:'最少步数',hint:'无视地形差异，每走一格代价为 1。',values:{costMode:'uniform',showCoords:true}},
    {name:'地形预算',hint:'预算为 7，观察林地和山地附近的可达边界。',values:{costMode:'terrain',budgetMode:true,radius:7}},
  ],
  wargame: [
    {name:'小队复盘',hint:'从第 0 步开始逐步推进，点选单位查看行动路径。',values:{running:false,squad:3,speed:1}},
    {name:'快速交战',hint:'六人编制，攻击倍率 150%。重开可复现同一局。',values:{speed:6,power:150}},
  ],
  sse: [
    {name:'顺畅分发',hint:'消除慢端影响，比较三端已应用的切片编号。',values:{slowC:false,batch:1,rateA:9}},
    {name:'背压测试',hint:'一次推送 4 片，观察慢端触发的暂停、恢复和重传。',values:{jitter:true,batch:4,highWater:4,rateA:3}},
  ],
  gis: [
    {name:'地块复核',hint:'从未解除的预警定位地块，观察进度柱。',values:{buildings:true,warningFilter:'open'}},
    {name:'纹理对照',hint:'隐藏标注并提高对比度，开启自动扫查比较前后影像。',values:{labels:false,contrast:140,brightness:110}},
  ],
  field: [
    {name:'地形细读',hint:'用 10 米等高距观察山脊，选择单级高程查看线长。',values:{interval:10,density:1,lineWidth:1.5}},
    {name:'植物路线',hint:'沿植物路线第一天的站点漫游，查看高程起伏。',values:{mode:'roam',subject:'P',speed:30}},
    {name:'样带剖面',hint:'在地图上选两点，按 20 米间隔对比沿途的地表特征。',values:{mode:'profile'}},
  ],
  canvas: [
    {name:'风场流线',hint:'Simplex 噪声驱动的连续流场，粒子拖尾形成优雅流线。',values:{flow:'wind',amount:2400,velocity:80,trail:true,noiseScale:0.004,timeScale:0.4,trailFade:0.06,lineWidth:1.2,colorScheme:'aurora'}},
    {name:'涡旋星轨',hint:'移动指针，引导粒子围绕光标旋转。',values:{flow:'vortex',amount:2600,velocity:75,reach:190,trail:true,colorScheme:'ocean'}},
    {name:'波浪推进',hint:'水平推进 + 正弦垂直振荡，模拟海浪运动。',values:{flow:'wave',amount:2000,velocity:100,trail:true,noiseScale:0.002,timeScale:0.5,trailFade:0.05,lineWidth:1.5,colorScheme:'ocean'}},
    {name:'霓虹夜空',hint:'高饱和度霓虹配色，星空模式下的粒子漂移。',values:{flow:'drift',amount:1500,velocity:40,trail:true,trailFade:0.04,lineWidth:0.8,colorScheme:'neon'}},
  ],
  terrain: [
    {name:'雪山',hint:'高振幅 + 高八度，观察积雪覆盖的山脊线。',values:{autoRotate:true}},
    {name:'线框',hint:'以线框模式展示地形网格结构。',values:{wireframe:true}},
  ],
  'reaction-diffusion': [
    {name:'豹纹',hint:'经典 Turing 斑图，观察斑点的自组织形成。',values:{feed:0.0367,kill:0.0649,colorMap:'viridis'}},
    {name:'迷宫',hint:'线条状的迷宫图案，探索 feed/kill 的微小变化。',values:{feed:0.029,kill:0.057,colorMap:'plasma'}},
    {name:'珊瑚',hint:'分支状的珊瑚结构，尝试用笔刷添加扰动。',values:{feed:0.0545,kill:0.062,colorMap:'ocean'}},
  ],
  'cellular-automata': [
    {name:'Conway 生命游戏',hint:'最著名的元胞自动机，观察滑翔机、振荡子等经典图案。',values:{birthRule:'B3',surviveRule:'S23',density:0.3}},
    {name:'Diamoeba 珊瑚',hint:'B35678/S5678 规则，生成珊瑚状的有机结构。',values:{birthRule:'B35678',surviveRule:'S5678',density:0.4,colorMode:'age'}},
    {name:'迷宫生成',hint:'B3/S12345 规则，自动生成迷宫图案。',values:{birthRule:'B3',surviveRule:'S12345',density:0.35,colorMode:'mono'}},
  ],
  lsystem: [
    {name:'分形树',hint:'经典的分形树结构，调节分支角度和迭代次数。',values:{iterations:5,angle:25,lengthDecay:0.7,animate:true}},
    {name:'科赫雪花',hint:'90 度分支角度，生成科赫雪花曲线。',values:{iterations:4,angle:90,colorMode:'mono'}},
    {name:'龙曲线',hint:'复杂的自相似曲线，观察迭代次数的影响。',values:{iterations:10,angle:90,colorMode:'gradient'}},
  ],
  sorting: [
    {name:'随机数据竞速',hint:'6 种算法在随机数据上的表现，观察快排的优势。',values:{dataSize:50,distribution:'random',animationSpeed:10}},
    {name:'近乎有序数据',hint:'快排退化为 O(n²)，插入排序表现优异。',values:{dataSize:50,distribution:'nearly',animationSpeed:10}},
    {name:'大量重复数据',hint:'观察算法在重复元素上的稳定性。',values:{dataSize:50,distribution:'duplicates',animationSpeed:10}},
  ],
  voronoi: [
    {name:'随机分布',hint:'100 个随机点的 Voronoi 图，观察区域划分。',values:{pointCount:100,colorMode:'random'}},
    {name:'Lloyd 松弛',hint:'点击松弛迭代，观察点分布趋于均匀的过程。',values:{pointCount:100,colorMode:'gradient'}},
    {name:'稀疏点集',hint:'少量点的 Voronoi 图，清晰观察每个单元。',values:{pointCount:30,colorMode:'gradient',showEdges:true}},
  ],
  fluid: [
    {name:'低粘度',hint:'接近理想流体，观察涡旋的自由演化。',values:{viscosity:0.001,vorticity:30,dyeDissipation:0.98}},
    {name:'高粘度',hint:'粘稠液体，涡旋快速衰减。',values:{viscosity:0.008,vorticity:10,dyeDissipation:0.95}},
    {name:'强涡度',hint:'增强涡度约束，产生更细腻的涡旋结构。',values:{viscosity:0.001,vorticity:45,pressureIterations:30}},
  ],
  genetic: [
    {name:'函数优化',hint:'求 sin(x)*cos(2x) 的最大值，观察种群向最优解聚集。',values:{populationSize:100,mutationRate:0.01,crossoverRate:0.8}},
    {name:'字符串匹配',hint:'进化出 HELLO WORLD，观察匹配字符数的增长。',values:{populationSize:200,mutationRate:0.02,tournamentSize:5}},
    {name:'TSP 路径',hint:'旅行商问题，观察路径长度的逐步优化。',values:{populationSize:150,mutationRate:0.015,eliteCount:5}},
  ],
  raymarching: [
    {name:'球体组合',hint:'平滑最小值融合的球体，观察 SDF 的布尔运算。',values:{maxSteps:64,smoothness:0.3,reflections:1}},
    {name:'分形',hint:'Mandelbulb 分形，调节步进次数平衡质量和性能。',values:{maxSteps:128,maxDist:50,fogDensity:0.03}},
    {name:'无限空间',hint:'周期性的无限球体阵列，观察空间重复。',values:{maxSteps:64,fogDensity:0.05,autoRotate:true}},
  ],
  'audio-synth': [
    {name:'Pad 音色',hint:'柔和的正弦波 Pad，长 Attack 和 Release，大量混响。',values:{waveform:'sine',attack:0.5,release:1.0,reverbMix:0.5}},
    {name:'Pluck 音色',hint:'短促的三角波 Pluck，快速衰减，适合旋律。',values:{waveform:'triangle',attack:0.01,decay:0.3,sustain:0.2,reverbMix:0.2}},
    {name:'Bass 音色',hint:'锯齿波 Bass，低通滤波器截止频率低，适合低音线。',values:{waveform:'sawtooth',filterFreq:500,attack:0.01,sustain:0.6}},
  ],
  'webgpu-particles': [
    {name:'涡旋场',hint:'10 万粒子围绕中心旋转，观察 GPU 并行计算性能。',values:{particleCount:100000,fieldMode:'vortex',gravity:0.5}},
    {name:'引力场',hint:'粒子向中心聚集，观察引力模拟。',values:{particleCount:100000,fieldMode:'attract',gravity:0.8}},
    {name:'百万粒子',hint:'挑战极限，100 万粒子的实时模拟。',values:{particleCount:1000000,fieldMode:'vortex',gravity:0.3,damping:0.995}},
  ],
}

export function defaults(id:Lab):Settings {
  return Object.fromEntries(Object.entries(labs[id].fields).map(([k,f])=>[k,f.initial]))
}

// Shared URLs, saved comparisons and JSON imports use the same whitelist.
export function validate(id:Lab, raw:unknown):Settings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('参数格式不符')
  const values = defaults(id)
  for (const [k,v] of Object.entries(raw)) {
    if (!Object.hasOwn(values,k)) throw Error('未知参数')
    const field:LabField = labs[id].fields[k]
    if (typeof v !== typeof field.initial || (field.options && !Object.hasOwn(field.options,v))) throw Error('选项无效')
    if (field.min != null && (!Number.isFinite(v) || v < field.min || v > field.max ||
        !Number.isInteger((v-field.min)/field.step))) throw Error('参数越界')
    values[k] = v
  }
  return values
}
