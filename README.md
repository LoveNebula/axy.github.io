# 爱星云 · Vue 3 + TypeScript 交互式技术作品集

[在线作品集](https://lovenebula.github.io/axy.github.io/) · [技术实验室](https://lovenebula.github.io/axy.github.io/#/lab) · [遥感智监](https://lovenebula.github.io/axy.github.io/#/lab/gis) · [部署记录](https://github.com/LoveNebula/axy.github.io/actions/workflows/deploy.yml)

用 Vue 3、TypeScript、Quasar 和 Pinia 构建的交互式作品集。首页按案例、技术和项目阶段组织内容，实验室提供七个可以直接修改参数的场景。每个场景都有独立链接，刷新页面后可以继续访问同一实验。

## 项目来源与致谢

本站展示的所有项目、实践经历、技术实验和研究主题均源自 **CoderFly**。感谢 **CoderFly**，让这些实践成为爱星云整理案例、制作交互演示和继续研究的基础。

## 七个实验

| 实验 | 可以尝试的操作 | 实现重点 |
| --- | --- | --- |
| [关系图谱](https://lovenebula.github.io/axy.github.io/#/lab/graph) | 从 500 调到 8000 个节点，改变斥力、碰撞间距，放大后框选 | D3 力导向布局、Web Worker、四叉树拾取、Canvas 批量绘制 |
| [六边形网格](https://lovenebula.github.io/axy.github.io/#/lab/hexgrid) | 点选起终点、编辑障碍，对照等代价和地形代价 | Leaflet 地形瓦片、透明交互层、A* 寻路、分桶 Dijkstra 可达范围 |
| [兵棋推演](https://lovenebula.github.io/axy.github.io/#/lab/wargame) | 暂停推演查看单位路径，改变编制和攻击倍率 | 规则与渲染分离、事件记录、共享回放数据 |
| [SSE 回放](https://lovenebula.github.io/axy.github.io/#/lab/sse) | 降低客户端处理速度，观察暂停、恢复和同步锚点 | [真实 SSE、本地三端流控、关键帧校验和 Leaflet 航迹](docs/Replay-Lab.md) |
| [Web GIS](https://lovenebula.github.io/axy.github.io/#/lab/gis) | 对照四期 GeoTIFF、拾取地块、测距、复核预警 | CesiumJS、WGS84、二三维切换、影像卷帘 |
| [野外实习](https://lovenebula.github.io/axy.github.io/#/lab/field) | 实习路线漫游、等高线提取、综合样带分析 | 11 层 GeoTIFF、Cesium 三维绘线、Canvas 十层剖面、PNG 与 CSV 导出 |
| [Canvas 粒子](https://lovenebula.github.io/axy.github.io/#/lab/canvas) | 改变粒子数量和交互半径，切换吸引模式 | 帧间隔补偿、批量路径、指针交互 |

### 怎样使用实验室

1. 在顶部选择实验，用右上角的参数按钮打开控制面板。手机上可以横向滑动实验标签。
2. 在底部“性能”面板记录基准，再修改参数。曲线采集页面刷新率，图谱下方单独显示绘制耗时。
3. 打开“日志”查看参数变化，在“原理”和“源码”里对照实现。源码按需加载。
4. 导出 JSON 保存当前实验的面板参数。导入时会校验实验类型、数值范围和步长。选区、运行进度和本地文件不会写入配置。

### 野外实习的数据边界

[实习路线漫游](http://localhost:9101/axy.github.io/#/lab/field?tool=roam)使用原项目 Analysis_FlowLine 中的 sip、vip 和 mvp 数据。土壤和植物各三天，共 37 个观察点，另有实习基地。路线按原始线段顺序拼接，短小断点以直线连接。按轨迹点三维距离估算里程，站点按最近轨迹点排序，播放速度用于演示。地图上的青色表示已走路段，金色表示剩余路段。点选站点或拖动高程图定位，动态漫游跟随行进位置。路线文件位于 public/field/routes，部署时可公开访问。使用本地预览运行 node qa/roam.mjs 验证。

默认进入等高线分析。点击「开始绘制」后在地图上选取矩形的两个对角点，或点击「全区」。等高线基于本地 DEM 三角网逐边插值并拼接，矩形边界对齐到像元中心。线宽、等高距、标签密度与颜色可调，重叠标签自动隐藏。GeoJSON 导出保留经纬度与 DEM 高程。三维视图使用屏幕投影叠加，外部实景与 DEM 的分辨率不同，贴合程度会有差异。

案例取自 szls_sw 野外实习数字孪生平台。实验使用 public/field 下的 11 份原项目栅格，部署时这些文件可公开访问。DEM 像元间距约为东西 26 米、南北 35 米。样带高程使用双线性插值，增加采样点数只改善曲线采样密度。沿线坡角由相邻采样点计算。植被与土壤按坐标就近取值，分类代码保留原值。默认沿 WGS84 椭球测地线按不超过 20 米的间隔采样，关闭该选项后可以固定点数。综合剖面沿用原项目 Analysis_Profile_Canvas 的十层渲染、土地利用图标和地质纹理，植被层为 2020 最大 NDVI ×100。专题色带使用视觉夸张，不能按纵轴读作真实地层厚度。

三维视图的在线图层（天地图影像、注记、基地影像、基地地形和倾斜模型）地址已内置在 `src/lib/fieldLayers.ts`，来自原项目 `LayerConfig.js`，均为公网地址，无需本地 1188 端口中转，GitHub Pages 部署后同样可用。图层管理可独立切换这些图层，模型按需加载，基地影像可调透明度。天地图需公网可达。在线图层不可用（如公网跨域、瓦片服务不可达）时自动回退本地 DEM，起伏放大两倍。点击「地图剖面联看」可在宽屏中同时查看地图、综合剖面与定量曲线。

### 遥感智监的数据边界

四期工程影像对应 **2024-03-17、2025-08-11、2026-01-12、2026-12-29**。初始视角根据四期共同覆盖范围和屏幕比例计算，默认比较首末两期。点击日期查看单期，点击“卷帘”恢复双期对照。

项目名称、地块红线、工程进度和预警为模拟数据，不能据此判断实际施工情况。复核结果只保存在当前页面，可通过“项目报告”导出。内置影像随站点公开，导入的本地影像仅在浏览器内解码。

## 关键实现

| 模块 | 源码 | 作用 |
| --- | --- | --- |
| 首页联动 | [link.ts](src/stores/link.ts) | 统一管理搜索、案例焦点、技术筛选、阶段和背景 |
| 实验工作台 | [LabPage.vue](src/pages/LabPage.vue) · [labs.ts](src/data/labs.ts) | 加载演示、生成调参面板、采样性能和读写配置 |
| 图谱布局 | [graph.worker.ts](src/lib/graph.worker.ts) | 后台计算节点位置，用可转移缓冲区回传坐标 |
| 渲染调度 | [useCanvas.ts](src/lib/useCanvas.ts) | 处理设备像素比、尺寸变化、连续动画与按需重绘 |
| 空间算法 | [hex.ts](src/lib/hex.ts) · [hexRender.ts](src/lib/hexRender.ts) | 让网格绘制、点击拾取和路径搜索使用相同的坐标约定 |
| 地图与影像 | [MonitorGlobe.vue](src/components/MonitorGlobe.vue) · [影像工具](src/lib/monitor/) | 管理地球实例、双期影像、视角、测距和资源释放 |

## 技术底座


| 层 | 选型 | 版本 |
| --- | --- | --- |
| 语言 | TypeScript + vue-tsc | 5.9 / 3.x |
| 视图 | Vue 3（`<script setup lang="ts">`） | 3.5.x |
| 构建 | Vite（经 `@quasar/app-vite` 驱动） | 8.4.x |
| 状态 | Pinia | 4.x |
| 路由 | Vue Router（hash 模式，适配 Pages 子路径） | 5.x |
| UI / 工具链 | Quasar 2 + `@quasar/app-vite` 3 | 2.37 / 3.11 |
| 可视化 | d3-force / d3-hierarchy / d3-quadtree / d3-zoom + Canvas 2D | 3.x |
| 样式 | Sass 1.x（`quasar.variables.scss` + CSS 自定义属性令牌） | 1.109 |

依赖对齐要点（升级时请保持）：

- `vite` 既是直接 devDependency，也由 `@quasar/app-vite` 依赖，二者必须落在同一版本（当前 `8.4.6`，`npm ls vite` 应全部 `deduped`）。
- `sass` 必须是 1.x（Vite 8 的 peer 范围 `^1.70.0`；2.x 会导致 `ERESOLVE`）。
- Pinia 实例入口是 `src/stores/index.ts`（复数）——放到 `src/store/` 不会被安装，页面会白屏并报 `getActivePinia()`。
- `quasar.config.ts` 中 `build.publicPath = '/axy.github.io/'`、`build.vueRouterMode = 'hash'`。

## 常用命令

建议使用 Node.js 22.18+ 的 22.x 或 Node.js 24，配合 npm 10+。在项目根目录执行以下命令。

```bash
npm ci               # 根据锁文件安装依赖并准备 Cesium 和 Quasar 资源
npm run dev          # 启动开发服务
npm start            # 等同于 npm run dev，默认 http://localhost:9100/axy.github.io/
npm run typecheck    # 检查 TypeScript 和 Vue 模板
npm run build        # 生产构建 → dist/spa
npm run preview      # 在真实子路径 http://localhost:9101/axy.github.io/ 下预览构建产物
npm run verify       # 联动回归断言（需先启动 dev/preview；浏览器路径可用 CHROME_PATH 覆盖）
node qa/verify.mjs http://localhost:9101/axy.github.io/  # 在预览服务上执行回归测试
npm run icons        # 从 favicon.svg 重新生成 PNG 与 ICO 站点图标
```

## 目录结构

```
src/
  data/            案例 / 技术 / 阶段 的单一数据源
    cases.ts       7 个案例：兵棋推演、六边形引擎、RelationGraph、SSE 回放、遥感智监、野外实习、本站
    techs.ts       26 项技术，按 5 个领域分组
    phases.ts      框架升级三阶段
  stores/
    index.ts       Pinia 入口
    link.ts        全局联动状态（选中/悬停案例、悬停/筛选技术、阶段、搜索、主题、实时帧率）
  lib/
    hex.ts         六边形坐标（axial/offset/cube）、邻接、环、范围、A*
    hexRender.ts   共享绘制 + fitGrid / eventToHex（绘制与拾取共用同一套几何）
    battle.ts      无头战斗规则：推演沙盘与 SSE 回放共用
    theme.ts       从 CSS 令牌取色，画布随主题重绘
    useCanvas.ts   DPR 适配、rAF、FPS 统计
  demos/           案例及独立粒子实验（Canvas / D3 / CesiumJS）
  components/      Hero、KPI、案例探索器、技术树、技术矩阵、关系图、时间轴
  pages/           IndexPage / CasePage / LabPage / ErrorNotFound
  layouts/         MainLayout（顶栏搜索、主题切换、页脚）
scripts/preview.mjs  零依赖静态服务器，把 dist/spa 挂在 /axy.github.io/ 下
scripts/generate-icons.mjs  从 SVG 源文件生成 favicon.ico 与各尺寸 PNG
qa/                  基于 puppeteer-core 的联动回归与截图脚本（verify / shot / diag / live 线上冒烟）
```

## 联动一览

| 联动 | 触发 | 响应 |
| --- | --- | --- |
| 案例 ↔ 详情 ↔ 演示 | 左侧选中案例 | 中间详情、下方演示切换 |
| 案例 ↔ 技术 | 悬停技术芯片 | 无关案例变暗；点击则过滤案例列表并同步矩阵高亮 |
| 技术树 ↔ 矩阵 ↔ 案例 | 悬停 / 点击技术节点 | 同一份 `hoverTech / filterTech` 状态驱动三处 |
| 案例 ↔ 关系图 | 点击图节点 | 选中案例；悬停节点显示共享技术数 |
| 案例 ↔ 时间轴 | 点击升级阶段 | 仅高亮该阶段涉及的案例，顶栏显示联动计数 |
| 全局搜索 | 顶栏输入 | 过滤案例列表 |
| 演示 ↔ KPI | Canvas 演示运行 | 帧率与实时指标回写 Pinia |
| 主题 ↔ 画布 | 明暗切换 | CSS 令牌变化 → 所有画布重绘 |
| 演示内部 | 推演 / 回放 / 遥感智监一张图 | 沙盘选单位看路径；遥感智监项目、地块、预警与多期影像双向联动 |

## 部署

仓库已带 `.github/workflows/deploy.yml`：push 到 `main` 后自动 `npm ci && npm run typecheck && npm run build`，并把 `dist/spa` 发布到 GitHub Pages。

首次启用需在仓库 **Settings → Pages → Build and deployment** 把 Source 设为 **GitHub Actions**（本仓库已切换为 Actions）。

发布后可在部署记录中核对提交和工作流结果，使用 `node qa/live.mjs` 检查线上页面。

## 仓库语言统计

[TypeScript 配置](tsconfig.json) 继承 Quasar 生成的配置。应用模块、路由、Pinia、Worker 和 [Quasar 配置](quasar.config.ts) 使用 TypeScript。Vue 组件使用 `lang="ts"`，类型检查覆盖组件脚本及模板。当前未启用全量严格模式。Node 工具和测试保留 MJS。野外实习的 GeoTIFF 和路线 JSON 作为数据资源排除。

GitHub Languages 根据默认分支中的源码统计语言。Vue 单文件组件归入 Vue，独立的脚本和样式按文件类型识别。构建产物和第三方 Cesium 运行库不参与统计。可查看 [识别规则](.gitattributes) 和 [GitHub 返回的字节数](https://api.github.com/repos/LoveNebula/axy.github.io/languages)。

## 已知边界

- 路由使用 hash 模式（`/#/case/xxx`），换取 GitHub Pages 上零配置的深链可访问；若要 history 模式需额外 404 回退。
- 推演与回放用页内定时器模拟 SSE 与流控，不依赖后端；真要接入服务端时替换 `SseReplayDemo` 里的 `advance()` 数据源即可。
- 关系图在 5000 节点时布局收敛后停止仿真，只在交互时重绘；拖动/缩放不会重启力导向。
- 遥感智监案例依据真实项目代码整理，线上演示使用独立的模拟项目与预警数据，不请求内部接口，也不包含原项目环境配置。

## 遥感智监地图

工作台入口为 `#/lab/gis`。安装依赖时，`scripts/cesium.mjs` 将官方 CesiumJS 浏览器构建及许可复制到忽略提交的 `public/cesium/`。若禁用安装脚本，请手动执行 `node scripts/cesium.mjs`。升级版本后重新生成资源。

默认请求 ArcGIS World Imagery，加载失败回退至随包的 Natural Earth 底图。项目、边界、时序和预警均为演示数据，不代表地图对应地点的实际状况。浏览器不支持 WebGL 时提供二维示意图。

本地影像对比需要两幅有重叠区域的北向 EPSG:4326、8 位 RGB 三波段 GeoTIFF，单幅上限 80 MB、4096 × 4096 像素。对比期间关闭在线底图，文件在浏览器内解码。导出报告只包含模拟项目与复核数据。

内置影像存放在 `public/construction/`。
