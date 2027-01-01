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
    {name:'涡旋星轨',hint:'移动指针，引导粒子围绕光标旋转。',values:{flow:'vortex',amount:2600,velocity:75,reach:190,trail:true}},
    {name:'风场',hint:'观察粒子穿过周期变化的速度场形成流线。',values:{flow:'wind',amount:1800,velocity:95,trail:true}},
  ],
  terrain: [
    {name:'艾格峰',hint:'瑞士阿尔卑斯山经典视角，观察山脊与冰川侵蚀地貌。',values:{autoRotate:true,exaggeration:1.5}},
    {name:'线框模式',hint:'以线框展示地形网格结构，观察瓦片拼接方式。',values:{wireframe:true,exaggeration:2}},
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
