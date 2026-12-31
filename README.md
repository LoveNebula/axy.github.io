# axy · 作品集（Quasar + Vue 3 案例展示站）

线上地址：<https://lovenebula.github.io/axy.github.io/>

把做过的项目做成**可当场操作的案例**，而不是静态卡片墙。每个案例配一个真实运行的 Canvas / D3 / SVG 演示，并且案例、技术、时间轴、关系图、搜索之间全部联动。

## 技术底座

> 核心始终是 **Vue 3 + Vite + Pinia**；Quasar 2 只作为 UI 组件库与构建命令行叠加在 Vite 之上，不替换底座。

| 层 | 选型 | 版本 |
| --- | --- | --- |
| 视图 | Vue 3（`<script setup>`） | 3.5.x |
| 构建 | Vite（经 `@quasar/app-vite` 驱动） | 8.4.x |
| 状态 | Pinia | 4.x |
| 路由 | Vue Router（hash 模式，适配 Pages 子路径） | 5.x |
| UI / 工具链 | Quasar 2 + `@quasar/app-vite` 3 | 2.37 / 3.11 |
| 可视化 | d3-force / d3-hierarchy / d3-quadtree / d3-zoom + Canvas 2D | 3.x |
| 样式 | Sass 1.x（`quasar.variables.scss` + CSS 自定义属性令牌） | 1.109 |

依赖对齐要点（升级时请保持）：

- `vite` 既是直接 devDependency，也由 `@quasar/app-vite` 依赖，二者必须落在同一版本（当前 `8.4.6`，`npm ls vite` 应全部 `deduped`）。
- `sass` 必须是 1.x（Vite 8 的 peer 范围 `^1.70.0`；2.x 会导致 `ERESOLVE`）。
- Pinia 实例入口是 `src/stores/index.js`（复数）——放到 `src/store/` 不会被安装，页面会白屏并报 `getActivePinia()`。
- `quasar.config.js` 中 `build.publicPath = '/axy.github.io/'`、`build.vueRouterMode = 'hash'`。

## 常用命令

```bash
npm install          # 安装依赖（postinstall 会执行 quasar prepare）
npm run dev          # 开发服务器 http://localhost:9100/axy.github.io/
npm run build        # 生产构建 → dist/spa
npm run preview      # 在真实子路径 http://localhost:9101/axy.github.io/ 下预览构建产物
npm run verify       # 联动回归断言（需先启动 dev/preview；浏览器路径可用 CHROME_PATH 覆盖）
npm run icons        # 从 favicon.svg 重新生成 PNG 与 ICO 站点图标
```

## 目录结构

```
src/
  data/            案例 / 技术 / 阶段 的单一数据源
    cases.js       6 个案例：兵棋推演、六边形引擎、RelationGraph、SSE 回放、农业遥感、本站
    techs.js       26 项技术，按 5 个领域分组
    phases.js      框架升级三阶段
  stores/
    index.js       Pinia 入口
    link.js        全局联动状态（选中/悬停案例、悬停/筛选技术、阶段、搜索、主题、实时帧率）
  lib/
    hex.js         六边形坐标（axial/offset/cube）、邻接、环、范围、A*
    hexRender.js   共享绘制 + fitGrid / eventToHex（绘制与拾取共用同一套几何）
    battle.js      无头战斗规则：推演沙盘与 SSE 回放共用
    theme.js       从 CSS 令牌取色，画布随主题重绘
    useCanvas.js   DPR 适配、rAF、FPS 统计
  demos/           五个可交互演示（Canvas / D3 / SVG）
  components/      Hero、KPI、案例探索器、技术树、技术矩阵、关系图、时间轴
  pages/           IndexPage / CasePage / ErrorNotFound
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
| 演示内部 | 推演 / 回放 / 农业一张图 | 沙盘选单位看路径；农业项目、地块、预警与多期影像双向联动 |

## 部署

仓库已带 `.github/workflows/deploy.yml`：push 到 `main` 后自动 `npm ci && npm run build`，并把 `dist/spa` 发布到 GitHub Pages。

首次启用需在仓库 **Settings → Pages → Build and deployment** 把 Source 设为 **GitHub Actions**（本仓库已切换为 Actions）。

一次 push 到 `main` 后：工作流约 40–50 秒完成构建与发布（实测三次为 40s / 43s / 44s），随后线上 HTML 在几十秒内更新；若浏览器仍显示旧页面，强刷一次即可。

## 已知边界

- 路由使用 hash 模式（`/#/case/xxx`），换取 GitHub Pages 上零配置的深链可访问；若要 history 模式需额外 404 回退。
- 推演与回放用页内定时器模拟 SSE 与流控，不依赖后端；真要接入服务端时替换 `SseReplayDemo` 里的 `advance()` 数据源即可。
- 关系图在 5000 节点时布局收敛后停止仿真，只在交互时重绘；拖动/缩放不会重启力导向。
- 农业遥感案例依据真实项目代码整理，线上演示使用独立的模拟项目与预警数据，不请求内部接口，也不包含原项目环境配置。
