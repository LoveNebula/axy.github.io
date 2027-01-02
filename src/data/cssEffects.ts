// CSS 样式馆效果清单：分类、元信息与核心代码（用于「查看代码」弹窗）。
export interface CssEffect {
  id: string
  name: string
  cat: string
  desc: string
  tags: string[]
  code: string
  modern?: boolean // 标记较新的特性
}

export const cssCategories = [
  { id: 'layout', name: '布局', icon: 'grid_view', color: '#5b8cff' },
  { id: 'motion', name: '动画', icon: 'animation', color: '#f472b6' },
  { id: 'visual', name: '视觉', icon: 'auto_awesome', color: '#8b5cf6' },
  { id: 'text', name: '文本', icon: 'text_fields', color: '#22d3ee' },
  { id: 'interact', name: '交互', icon: 'touch_app', color: '#f59e0b' },
  { id: 'modern', name: '前沿', icon: 'rocket_launch', color: '#16a34a' },
]

export const cssEffects: CssEffect[] = [
  // ── 布局 ─────────────────────────────────────────
  {
    id: 'flex-center', name: 'Flex 完美居中', cat: 'layout',
    desc: '三行代码实现水平垂直居中，最经典的布局问题。',
    tags: ['flexbox', '经典'],
    code: `.parent {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n\n/* Grid 只需两行 */\n.parent {\n  display: grid;\n  place-items: center;\n}`,
  },
  {
    id: 'grid-auto', name: '自适应卡片网格', cat: 'layout',
    desc: 'auto-fit + minmax 让卡片数量随宽度自动增减，无需媒体查询。',
    tags: ['grid', 'auto-fit'],
    code: `.grid {\n  display: grid;\n  grid-template-columns:\n    repeat(auto-fit, minmax(140px, 1fr));\n  gap: 12px;\n}`,
  },
  {
    id: 'aspect-ratio', name: '等比媒体盒', cat: 'layout',
    desc: 'aspect-ratio 锁定宽高比，替代 padding-top Hack。',
    tags: ['aspect-ratio'],
    code: `.media {\n  aspect-ratio: 16 / 9;\n  /* 替代 padding-top: 56.25% */\n}`,
  },
  {
    id: 'scroll-snap', name: '滚动吸附轮播', cat: 'layout',
    desc: 'scroll-snap 让滚动停止时自动对齐卡片，零 JS 轮播。',
    tags: ['scroll-snap'],
    code: `.track {\n  display: flex;\n  overflow-x: auto;\n  scroll-snap-type: x mandatory;\n}\n.slide {\n  scroll-snap-align: center;\n  flex: 0 0 80%;\n}`,
  },
  {
    id: 'sticky', name: '粘性分组标题', cat: 'layout',
    desc: 'position: sticky 让标题在分组内吸顶，滚动后自动让位。',
    tags: ['sticky', '经典'],
    code: `.group-title {\n  position: sticky;\n  top: 0;\n  background: var(--card);\n  z-index: 1;\n}`,
  },
  // ── 动画 ─────────────────────────────────────────
  {
    id: 'float', name: '悬浮呼吸', cat: 'motion',
    desc: 'translateY 正弦式浮动 + 阴影同步缩放，transform 走合成层。',
    tags: ['@keyframes', 'transform'],
    code: `@keyframes float {\n  50% { transform: translateY(-14px); }\n}\n.card {\n  animation: float 3s ease-in-out infinite;\n}`,
  },
  {
    id: 'spinner', name: '加载旋转环', cat: 'motion',
    desc: '单边彩色边框 + rotate，最小成本的 Loading。',
    tags: ['@keyframes', '经典'],
    code: `.spinner {\n  border: 4px solid #ffffff22;\n  border-top-color: #5b8cff;\n  border-radius: 50%;\n  animation: spin .8s linear infinite;\n}\n@keyframes spin { to { rotate: 1turn; } }`,
  },
  {
    id: 'typing', name: '打字机效果', cat: 'motion',
    desc: 'steps() 逐字展开宽度，光标用边框闪烁模拟。',
    tags: ['steps()', '经典'],
    code: `.typing {\n  width: 0;\n  overflow: hidden;\n  white-space: nowrap;\n  border-right: 2px solid;\n  animation:\n    type 3s steps(12) forwards,\n    caret .8s step-end infinite;\n}\n@keyframes type { to { width: 12ch; } }`,
  },
  {
    id: 'marquee', name: '无缝跑马灯', cat: 'motion',
    desc: '复制一份内容平移 -50%，首尾相接无缝循环。',
    tags: ['transform', '经典'],
    code: `.track {\n  display: flex;\n  animation: scroll 12s linear infinite;\n}\n@keyframes scroll {\n  to { transform: translateX(-50%); }\n}`,
  },
  {
    id: 'shimmer', name: '骨架屏扫光', cat: 'motion',
    desc: '渐变背景位移动画，内容加载前的占位反馈。',
    tags: ['background', '渐变'],
    code: `.skeleton {\n  background: linear-gradient(90deg,\n    #ffffff08 25%, #ffffff18 50%, #ffffff08 75%);\n  background-size: 200% 100%;\n  animation: shimmer 1.6s infinite;\n}\n@keyframes shimmer {\n  to { background-position: -200% 0; }\n}`,
  },
  // ── 视觉 ─────────────────────────────────────────
  {
    id: 'glass', name: '玻璃拟态卡片', cat: 'visual',
    desc: 'backdrop-filter 模糊背景，透出后方彩色光斑。',
    tags: ['backdrop-filter'],
    code: `.glass {\n  background: #ffffff14;\n  backdrop-filter: blur(14px) saturate(1.4);\n  border: 1px solid #ffffff30;\n  border-radius: 16px;\n}`,
  },
  {
    id: 'gradient-text', name: '渐变文字', cat: 'visual',
    desc: 'background-clip: text 把渐变裁剪进文字轮廓。',
    tags: ['background-clip'],
    code: `.title {\n  background: linear-gradient(90deg, #5b8cff, #f472b6);\n  -webkit-background-clip: text;\n  background-clip: text;\n  color: transparent;\n}`,
  },
  {
    id: 'neon', name: '霓虹发光字', cat: 'visual',
    desc: '多层 text-shadow 叠加出霓虹灯管的辉光层次。',
    tags: ['text-shadow', '经典'],
    code: `.neon {\n  color: #fff;\n  text-shadow:\n    0 0 6px #22d3ee,\n    0 0 18px #22d3ee,\n    0 0 42px #0ea5e9;\n}`,
  },
  {
    id: 'flip-card', name: '3D 翻转卡片', cat: 'visual',
    desc: 'hover 时 rotateY(180deg)，正反面各用 backface-visibility 隐藏。',
    tags: ['3D', 'backface'],
    code: `.inner {\n  transform-style: preserve-3d;\n  transition: transform .6s;\n}\n.card:hover .inner { transform: rotateY(180deg); }\n.back {\n  transform: rotateY(180deg);\n  backface-visibility: hidden;\n}`,
  },
  {
    id: 'gradient-border', name: '流动渐变描边', cat: 'visual',
    desc: '双层 background 裁剪出描边区域，渐变持续旋转。',
    tags: ['渐变', 'mask'],
    code: `.box {\n  border: 2px solid transparent;\n  background:\n    linear-gradient(#0d1736, #0d1736) padding-box,\n    conic-gradient(#5b8cff, #f472b6, #22d3ee, #5b8cff) border-box;\n}`,
  },
  {
    id: 'blob', name: '液态融合球', cat: 'visual',
    desc: 'blur + contrast 滤镜组合制造粘连融合的液态效果。',
    tags: ['filter', '经典技巧'],
    code: `.stage {\n  filter: blur(8px) contrast(20);\n  background: #0d1736;\n}\n.ball {\n  background: #5b8cff;\n  border-radius: 50%;\n  animation: merge 4s ease-in-out infinite alternate;\n}`,
  },
  // ── 文本 ─────────────────────────────────────────
  {
    id: 'balance', name: '标题均衡换行', cat: 'text',
    desc: 'text-wrap: balance 让多行标题每行长度接近，告别孤行。',
    tags: ['text-wrap'], modern: true,
    code: `h2 {\n  text-wrap: balance;\n}\n/* pretty 则优化段落孤词 */\np { text-wrap: pretty; }`,
  },
  {
    id: 'drop-cap', name: '首字下沉', cat: 'text',
    desc: '::first-letter 放大首字并浮动，报纸排版经典效果。',
    tags: ['::first-letter', '经典'],
    code: `p::first-letter {\n  font-size: 3em;\n  float: left;\n  line-height: .85;\n  padding-right: 6px;\n  color: #5b8cff;\n}`,
  },
  {
    id: 'vertical', name: '竖排诗意文字', cat: 'text',
    desc: 'writing-mode 让文字纵向排列，适合中式排版。',
    tags: ['writing-mode'],
    code: `.poem {\n  writing-mode: vertical-rl;\n  letter-spacing: .4em;\n}`,
  },
  {
    id: 'stroke', name: '镂空描边字', cat: 'text',
    desc: '-webkit-text-stroke 描边 + 透明填充，制作镂空标题。',
    tags: ['text-stroke'],
    code: `.outline {\n  color: transparent;\n  -webkit-text-stroke: 1.5px #22d3ee;\n}`,
  },
  {
    id: 'line-clamp', name: '多行文本省略', cat: 'text',
    desc: 'line-clamp 在指定行数后截断并显示省略号。',
    tags: ['line-clamp'],
    code: `.clamp {\n  display: -webkit-box;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 3;\n  overflow: hidden;\n}`,
  },
  // ── 交互 ─────────────────────────────────────────
  {
    id: 'has-parent', name: ':has() 父级联动', cat: 'interact',
    desc: '悬停子项，父容器与兄弟项同时响应，过去必须写 JS。',
    tags: [':has()'], modern: true,
    code: `.list:has(.item:hover) {\n  background: #5b8cff14;\n}\n.list:has(.item:hover) .item:not(:hover) {\n  opacity: .5;\n}`,
  },
  {
    id: 'accordion', name: '原生手风琴', cat: 'interact',
    desc: 'details/summary 零 JS 展开收起，name 属性实现互斥。',
    tags: ['details', '零 JS'],
    code: `<details name="faq">\n  <summary>问题一</summary>\n  <p>答案内容</p>\n</details>\n/* name 相同则同组互斥展开 */`,
  },
  {
    id: 'tooltip', name: '纯 CSS 提示气泡', cat: 'interact',
    desc: '::after 读取 data-* 属性内容，hover 时淡入。',
    tags: ['attr()', '::after'],
    code: `[data-tip] { position: relative; }\n[data-tip]::after {\n  content: attr(data-tip);\n  position: absolute;\n  opacity: 0;\n  transition: opacity .2s;\n}\n[data-tip]:hover::after { opacity: 1; }`,
  },
  {
    id: 'switch', name: '拟物开关', cat: 'interact',
    desc: 'checkbox + :checked + 兄弟选择器，纯 CSS 状态切换。',
    tags: [':checked', '零 JS'],
    code: `.track { transition: background .25s; }\n.knob { transition: translate .25s; }\ninput:checked + .track {\n  background: #16a34a;\n}\ninput:checked + .track .knob {\n  translate: 24px 0;\n}`,
  },
  {
    id: 'rating', name: '星级评分', cat: 'interact',
    desc: 'direction: rtl 反转星星顺序，hover 点亮之前所有星。',
    tags: ['hover', '经典技巧'],
    code: `.stars { direction: rtl; }\n.star:hover,\n.star:hover ~ .star {\n  color: #facc15;\n}`,
  },
  // ── 前沿 ─────────────────────────────────────────
  {
    id: 'color-mix', name: 'color-mix 混色', cat: 'modern',
    desc: '两种颜色按比例混合，主题派生色不再需要预处理器。',
    tags: ['color-mix'], modern: true,
    code: `.chip {\n  background: color-mix(in srgb,\n    var(--brand) 12%, transparent);\n  border-color: color-mix(in oklab,\n    #5b8cff, #f472b6);\n}`,
  },
  {
    id: 'property', name: '@property 渐变动画', cat: 'modern',
    desc: '注册自定义属性为可动画类型，渐变角度终于能平滑过渡。',
    tags: ['@property'], modern: true,
    code: `@property --angle {\n  syntax: "<angle>";\n  initial-value: 0deg;\n  inherits: false;\n}\n.disc {\n  background: conic-gradient(\n    from var(--angle), #5b8cff, #f472b6, #5b8cff);\n  animation: rotate 4s linear infinite;\n}\n@keyframes rotate { to { --angle: 360deg; } }`,
  },
  {
    id: 'scroll-progress', name: '滚动驱动进度条', cat: 'modern',
    desc: 'animation-timeline: scroll() 让动画跟随滚动位置，在合成器线程运行。',
    tags: ['scroll()'], modern: true,
    code: `.progress {\n  transform-origin: left;\n  animation: grow linear both;\n  animation-timeline: scroll(nearest);\n}\n@keyframes grow {\n  from { transform: scaleX(0); }\n  to { transform: scaleX(1); }\n}`,
  },
  {
    id: 'nesting', name: '原生 CSS 嵌套', cat: 'modern',
    desc: '选择器直接嵌套书写，& 引用父级，语法向 Sass 看齐。',
    tags: ['nesting'], modern: true,
    code: `.card {\n  padding: 16px;\n  &:hover { translate: 0 -2px; }\n  .title { font-weight: 700; }\n  @media (width < 480px) {\n    padding: 8px;\n  }\n}`,
  },
  {
    id: 'oklch', name: 'OKLCH 感知色彩', cat: 'modern',
    desc: '按人眼感知均匀调整明度/彩度/色相，生成更自然的色阶。',
    tags: ['oklch'], modern: true,
    code: `.swatch-1 { background: oklch(70% .18 250); }\n.swatch-2 { background: oklch(80% .18 250); }\n/* 相同彩度下改明度，\n   视觉亮度变化更均匀 */`,
  },
  {
    id: 'user-valid', name: ':user-valid 表单校验', cat: 'modern',
    desc: '用户交互后才显示校验样式，避免页面一打开就满屏报错。',
    tags: [':user-valid'], modern: true,
    code: `input:user-invalid {\n  border-color: #f87171;\n}\ninput:user-valid {\n  border-color: #16a34a;\n}`,
  },
]
