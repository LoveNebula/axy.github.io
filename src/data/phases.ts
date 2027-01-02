// 框架升级三阶段（串行推进）——时间轴与案例的联动锚点
export const phases = [
  {
    id: 'p1',
    index: 1,
    title: '技术栈文档',
    desc: '梳理现有技术栈与系统边界，输出技术栈文档。',
    status: 'done',
    cases: ['wargame'],
  },
  {
    id: 'p2',
    index: 2,
    title: 'SSE 回放框架',
    desc: '设计时间分片批量推送、双向流控与全员切片索引同步。',
    status: 'active',
    cases: ['sse-replay', 'hexgrid', 'vector'],
  },
  {
    id: 'p3',
    index: 3,
    title: '数据结构与系统集成',
    desc: '定义回放数据结构，并与推演系统及图谱可视化集成。',
    status: 'todo',
    cases: ['wargame', 'sse-replay', 'relation-graph'],
  },
]
