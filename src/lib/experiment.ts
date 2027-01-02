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
  vector: [
    {name:'精细点阵',hint:'观察街区内部点位分布',values:{radius:1,opacity:1}},
    {name:'重叠压力',hint:'增大点半径对比像素填充开销',values:{radius:5,opacity:.5}}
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
  lsystem: [
    {name:'分形树',hint:'经典的分形树结构，调节分支角度和迭代次数。',values:{iterations:5,angle:25,lengthDecay:0.7,animate:true}},
    {name:'科赫雪花',hint:'90 度分支角度，生成科赫雪花曲线。',values:{iterations:4,angle:90,colorMode:'mono'}},
    {name:'龙曲线',hint:'复杂的自相似曲线，观察迭代次数的影响。',values:{iterations:10,angle:90,colorMode:'gradient'}},
  ],
  fluid: [
    {name:'低粘度',hint:'接近理想流体，观察涡旋的自由演化。',values:{viscosity:0.001,vorticity:30,dyeDissipation:0.98}},
    {name:'高粘度',hint:'粘稠液体，涡旋快速衰减。',values:{viscosity:0.008,vorticity:10,dyeDissipation:0.95}},
    {name:'强涡度',hint:'增强涡度约束，产生更细腻的涡旋结构。',values:{viscosity:0.001,vorticity:45,pressureIterations:30}},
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
  css: [
    {name:'琉璃花窗',hint:'拖动扭角改变花瓣排列，完成后复制 HTML 和 CSS。',values:{scene:'art'}},
    {name:'极光丝带',hint:'改变色相和光束数量，观察混合模式产生的亮区。',values:{scene:'art',design:'silk',hue:135,layers:21,period:9}},
    {name:'玻璃拟态',hint:'backdrop-filter 模糊背景，透过卡片看到彩色光斑。',values:{scene:'glass'}},
    {name:'滚动驱动',hint:'在轨道内滚动，观察进度条与入场动画由 CSS 驱动。',values:{scene:'scroll'}},
    {name:'容器查询',hint:'拖动滑块改变容器宽度，卡片在阈值处切换布局。',values:{scene:'container'}},
    {name:'3D 立方体',hint:'perspective + preserve-3d 构建立方体，观察六面合成。',values:{scene:'3d',spinning:true}},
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
    if (field.min != null) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < field.min || v > field.max) throw Error('参数越界')
      const steps = (v-field.min)/field.step
      // Decimal sliders can produce e.g. 4.999999999999999 for five steps.
      if (Math.abs(steps-Math.round(steps)) > 1e-9) throw Error('参数越界')
    }
    values[k] = v
  }
  return values
}
