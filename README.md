# 爱星云 · Vue 3 + TypeScript 交互式技术作品集

[![GitHub Pages 部署状态](https://github.com/LoveNebula/axy.github.io/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/LoveNebula/axy.github.io/actions/workflows/deploy.yml)

[在线作品集](https://lovenebula.github.io/axy.github.io/) · [技术实验室](https://lovenebula.github.io/axy.github.io/#/lab) · [遥感智监](https://lovenebula.github.io/axy.github.io/#/lab/gis) · [部署记录](https://github.com/LoveNebula/axy.github.io/actions/workflows/deploy.yml)

用 Vue 3、TypeScript、Quasar 和 Pinia 构建的交互式作品集。首页按案例、技术和项目阶段组织内容，实验室提供七个可以直接修改参数的场景。每个场景都有独立链接，刷新页面后可以继续访问同一实验。

首页从实习基地的 [DEM](public/field/dem1.tif) 构建 WebGL 2 地形。拖动山体旋转视角，移动滑块高亮指定海拔，点右上角进入等高线分析。WebGL 2 或数据不可用时展示案例关系图。按 Ctrl / ⌘ + K 搜索案例或技术名称。主题切换支持 View Transitions，尊重系统的减少动态效果设置。

## 项目来源与致谢

本站展示的所有项目、实践经历、技术实验和研究主题均源自 **CoderFly**。感谢 **CoderFly**，让这些实践成为爱星云整理案例、制作交互演示和继续研究的基础。

## 七个实验

| 实验 | 可以尝试的操作 | 实现重点 |
| --- | --- | --- |
| [关系图谱](https://lovenebula.github.io/axy.github.io/#/lab/graph) | 定位枢纽或输入编号，沿邻居跳转，比较 1000 和 8000 个节点 | D3 力导向布局、Web Worker、四叉树拾取、Canvas 批量绘制 |
| [千万级矢量瓦片](https://lovenebula.github.io/axy.github.io/#/lab/vector) | 切换全区和原始点，运行 12 秒固定路线压测 | MapLibre、Worker、MVT、千万级模拟点 |
| [六边形网格](https://lovenebula.github.io/axy.github.io/#/lab/hexgrid) | 编辑障碍并撤销、重做，对照最少步数和地形代价 | MapLibre 地形瓦片、透明交互层、A* 寻路、分桶 Dijkstra 可达范围 |
| [兵棋推演](https://lovenebula.github.io/axy.github.io/#/lab/wargame) | 暂停后单步推演，重开复现同一场对局 | 固定随机种子、OffscreenCanvas 地形缓存和动态覆盖层 |
| [SSE 回放](https://lovenebula.github.io/axy.github.io/#/lab/sse) | 从事件分布跳到上一次或下一次行动，观察慢端背压 | [真实 SSE、本地三端流控、关键帧校验和 MapLibre 航迹](docs/Replay-Lab.md) |
| [Web GIS](https://lovenebula.github.io/axy.github.io/#/lab/gis) | 自动扫查前后两期影像，手动拖动卷帘，定位预警地块 | MapLibre GL、WGS84、二三维切换、影像卷帘 |
| [野外实习](https://lovenebula.github.io/axy.github.io/#/lab/field) | 按高程筛选等高线并统计线长，漫游路线和绘制样带 | 11 层 GeoTIFF、MapLibre + Three.js 地形沙盘与射线拾取、Cesium 实景漫游、Canvas 十层剖面、PNG 与 CSV 导出 |
| [Canvas 粒子](https://lovenebula.github.io/axy.github.io/#/lab/canvas) | 比较涡旋与风场，切换拖尾并保存 PNG | 帧间隔补偿、批量路径、指针交互 |

### 怎样使用实验室

1. 从首页或案例详情进入七个实验。手机顶部一行显示七个入口，右上角可调参数。
2. 选择 [15 组预设](src/lib/experiment.ts) 中的一组，点“暂存”，修改参数后展开差异列表。点“交换”交替查看两组配置。暂存只在当前工作台内有效。
3. 在“性能”面板记录基准并观察变化。帧率、帧间隔 P95 和超过 50 ms 的帧数按约一秒的窗口统计，反映浏览器页面刷新情况。图谱另外显示绘制耗时。
4. 点“分享参数”生成可复现设置的链接，也可以导出 JSON。输入值按实验、字段、选项、范围和步长校验。选区、运行进度和本地文件不会写入配置。可在“日志”“原理”和“源码”中核对实现。

### 站内音乐

在首页或实验室顶部点击音符。默认曲目为用 Sound 生成的三首原创器乐曲 [子午线](public/audio/meridian.mp3)、[山脊晨光](public/audio/summit.mp3) 和 [微澜](public/audio/ripple.mp3)。各曲统一调整了音量，《微澜》末尾加入四秒淡出。音频随站点部署，开始播放时才请求对应的 MP3。波形由每首歌的 72 段均方根音量生成，保存在 [曲目清单](src/lib/soundtrack.ts)。

[播放器](src/components/MusicPlayer.vue) 在页面切换时持续播放，支持列表循环、单曲循环、随机播放和系统媒体按键（视浏览器支持而定）。选“本地音乐”可以一次导入多个文件，文件只在浏览器中使用。切回“站内原创”会释放本地文件引用。

### 野外实习的数据边界

[实习路线漫游](https://lovenebula.github.io/axy.github.io/#/lab/field?tool=roam)使用原项目 Analysis_FlowLine 中的 sip、vip 和 mvp 数据。土壤和植物各三天，共 37 个观察点，另有实习基地。路线按原始线段顺序拼接，短小断点以直线连接。按轨迹点三维距离估算里程，站点按最近轨迹点排序，播放速度用于演示。地图上的青色表示已走路段，金色表示剩余路段。点选站点或拖动高程图定位，动态漫游跟随行进位置。路线文件位于 public/field/routes，部署时可公开访问。使用本地预览运行 node qa/roam.mjs 验证。

默认进入等高线分析。点击「开始绘制」后在地图上选取矩形的两个对角点，或点击「全区」。等高线基于本地 DEM 三角网逐边插值并拼接，矩形边界对齐到像元中心。线宽、等高距、标签密度与颜色可调，重叠标签自动隐藏。可按单个海拔筛选线条，统计平面近似长度。GeoJSON 仅导出当前筛选结果，包含经纬度、DEM 高程与线长。三维视图使用屏幕投影叠加，外部实景与 DEM 的分辨率不同，贴合程度会有差异。

案例取自 szls_sw 野外实习数字孪生平台。实验使用 public/field 下的 11 份原项目栅格，部署时这些文件可公开访问。DEM 像元间距约为东西 26 米、南北 35 米。样带高程使用双线性插值，增加采样点数只改善曲线采样密度。沿线坡角由相邻采样点计算。植被与土壤按坐标就近取值，分类代码保留原值。默认沿 WGS84 椭球测地线按不超过 20 米的间隔采样，关闭该选项后可以固定点数。综合剖面沿用原项目 Analysis_Profile_Canvas 的十层渲染、土地利用图标和地质纹理，植被层为 2020 最大 NDVI ×100。专题色带使用视觉夸张，不能按纵轴读作真实地层厚度。

三维视图的在线图层（天地图影像、注记、基地影像、基地地形和倾斜模型）地址已内置在 `src/lib/fieldLayers.ts`，来自原项目 `LayerConfig.js`，均为公网地址，无需本地 1188 端口中转，GitHub Pages 部署后同样可用。图层管理可独立切换这些图层，模型按需加载，基地影像可调透明度。天地图需公网可达。在线图层不可用（如公网跨域、瓦片服务不可达）时自动回退本地 DEM，起伏放大两倍。点击「地图剖面联看」可在宽屏中同时查看地图、综合剖面与定量曲线。

### 遥感智监的数据边界

四期工程影像对应 **2024-03-17、2025-08-11、2026-01-12、2026-12-29**。初始视角根据四期共同覆盖范围和屏幕比例计算，默认比较首末两期。点击日期查看单期，点击“卷帘”恢复双期对照。

项目名称、地块红线、工程进度和预警为模拟数据，不能据此判断实际施工情况。复核结果只保存在当前页面，可通过“项目报告”导出。内置影像随站点公开，导入的本地影像仅在浏览器内解码。

## 关键实现

| 模块 | 源码 | 作用 |
| --- | --- | --- |
| 首页联动 | [link.ts](src/stores/link.ts) | 统一管理搜索、案例焦点、技术筛选、阶段和背景 |
| 三维地形 | [ReliefPreview.vue](src/components/ReliefPreview.vue) · [relief.ts](src/lib/relief.ts) | 从 GeoTIFF 构建三角网，在着色器中绘制并高亮等高线 |
| 实验工作台 | [LabPage.vue](src/pages/LabPage.vue) · [labs.ts](src/data/labs.ts) | 加载演示、生成调参面板、采样性能和读写配置 |
| 场景复现 | [experiment.ts](src/lib/experiment.ts) | 用同一套字段规则校验预设、分享链接和导入文件 |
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
node qa/studio.mjs   # 验证预设、参数交换、分享链接与各实验交互
node qa/mobile.mjs   # 检查 320 和 390 像素宽度下的页面布局
node qa/music.mjs    # 验证三首站内曲目、跨页面播放、本地导入与异常文件
node qa/hex-bench.mjs # 比较固定棋盘完整重绘和复用地形的绘制耗时
npm run icons        # 从 favicon.svg 重新生成 PNG 与 ICO 站点图标
```

## 目录结构

```
src/
  data/            案例 / 技术 / 阶段 的单一数据源
    cases.ts       7 个案例：兵棋推演、六边形引擎、RelationGraph、SSE 回放、遥感智监、野外实习、本站
    techs.ts       30 项技术，按 5 个领域分组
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

## GitHub Pages 部署

推送到 `main` 后，[发布工作流](.github/workflows/deploy.yml) 在 Node.js 22 环境中安装锁定依赖，运行类型检查、六角网格和回放测试，再构建 `dist/spa`。上传前会检查项目子路径、三维运行库、实习基地 DEM、六条路线数据和三首站内配乐。

本仓库已选择 GitHub Actions 作为 Pages 发布源。需要手动重新部署时，在[部署记录](https://github.com/LoveNebula/axy.github.io/actions/workflows/deploy.yml)选择 Run workflow，分支选 `main`。

发布后在部署记录中核对提交号，再运行以下检查。两条命令均使用本机 Chrome，可用 `CHROME_PATH` 指定浏览器路径。

```bash
node qa/live.mjs     # 检查线上首页、七个实验入口和遥感智监
node qa/music.mjs https://lovenebula.github.io/axy.github.io/  # 检查线上音频和跨页面续播
```

## 仓库语言统计

[TypeScript 配置](tsconfig.json) 继承 Quasar 生成的配置。应用模块、路由、Pinia、Worker 和 [Quasar 配置](quasar.config.ts) 使用 TypeScript。Vue 组件使用 `lang="ts"`，类型检查覆盖组件脚本及模板。当前未启用全量严格模式。Node 工具和测试保留 MJS。野外实习的 GeoTIFF 和路线 JSON 作为数据资源排除。

千万级矢量瓦片版本的源码统计如下。Vue 单文件组件整体计入 Vue，其中的 TypeScript 脚本不会再重复计入 TypeScript。独立脚本和样式按文件类型统计。

| 语言 | 源码字节数 | 占比 |
| --- | ---: | ---: |
| Vue | 511,773 | 69.38% |
| TypeScript | 148,459 | 20.13% |
| JavaScript | 65,876 | 8.93% |
| SCSS | 6,291 | 0.85% |
| HTML | 5,256 | 0.71% |

表中数值按字节计算并分别四舍五入。[语言识别规则](.gitattributes) 将配乐和实习数据标记为资源，排除构建产物和第三方 Cesium 运行库。默认分支的最新数据见 [GitHub Languages](https://api.github.com/repos/LoveNebula/axy.github.io/languages)。

## 已知边界

- 路由使用 hash 模式（`/#/case/xxx`），换取 GitHub Pages 上零配置的深链可访问；若要 history 模式需额外 404 回退。
- GitHub Pages 使用站内录制数据模拟分发与流控。本地预览可连接真实 SSE 事件流，详见[回放实验验证手册](docs/Replay-Lab.md)。
- 关系图的布局由 Worker 计算，收敛后停止仿真。拖动和缩放视口不会重启力导向计算。
- 遥感智监案例依据真实项目代码整理，线上演示使用独立的模拟项目与预警数据，不请求内部接口，也不包含原项目环境配置。

## 遥感智监地图

工作台入口为 `#/lab/gis`。安装依赖时，`scripts/cesium.mjs` 将官方 CesiumJS 浏览器构建及许可复制到忽略提交的 `public/cesium/`。若禁用安装脚本，请手动执行 `node scripts/cesium.mjs`。升级版本后重新生成资源。

MapLibre GL 同步两张地图的相机并裁剪上层视口。默认叠加 ArcGIS World Imagery，关闭在线影像后使用随包的 Natural Earth 底图。项目、边界、时序和预警均为演示数据，不代表地图对应地点的实际状况。浏览器不支持 WebGL 时提供二维示意图。

本地影像对比需要两幅有重叠区域的北向 EPSG:4326、8 位 RGB 三波段 GeoTIFF，单幅上限 80 MB、4096 × 4096 像素。对比期间关闭在线底图，文件在浏览器内解码。导出报告只包含模拟项目与复核数据。

内置影像存放在 `public/construction/`。
