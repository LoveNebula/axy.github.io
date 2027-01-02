// 六边形地图绘制（纯函数）：被「六边形引擎」「推演沙盘」「SSE 回放」三个演示共用
import { hexCorners, hexToPixel, pixelToHex } from './hex'
import { alpha } from './theme'

export function drawHex(ctx, x, y, size, flat) {
  const pts = hexCorners({ x, y }, size * 0.96, flat)
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
}

/** 根据网格实际包围盒计算 size 与原点，使网格居中铺满画布 */
export function fitGrid(w, h, cells, flat, pad = 14) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const c of cells.values()) {
    const p = hexToPixel(c, 1, flat)
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y)
  }
  const ext = flat ? { x: 1, y: Math.sqrt(3) / 2 } : { x: Math.sqrt(3) / 2, y: 1 }
  const size = Math.max(4, Math.min((w - pad * 2) / (maxX - minX + ext.x * 2), (h - pad * 2) / (maxY - minY + ext.y * 2)))
  return { size, ox: w / 2 - (size * (minX + maxX)) / 2, oy: h / 2 - (size * (minY + maxY)) / 2 }
}

/** 鼠标事件 → 六边形（与 drawMap 使用同一套 size / 原点，保证拾取一致） */
export function eventToHex(e, canvas, view, flat) {
  const rect = canvas.getBoundingClientRect()
  return pixelToHex(e.clientX - rect.left - view.ox, e.clientY - rect.top - view.oy, view.size, flat)
}

/**
 * @param cells  Map(key → cell) 来自 buildGrid
 * @param opts   { size, flat, ox, oy, pal, hover, path[], range[], units[], showCoords }
 */
export function drawMap(ctx, w, h, cells, opts) {
  const { size = 18, flat = false, ox = 0, oy = 0, pal, hover = null, path = [], range = [], units = [], showCoords = false } = opts
  if (opts.base) ctx.drawImage(opts.base, 0, 0, w, h)
  else if (opts.overlay) ctx.clearRect(0, 0, w, h)
  else {
    ctx.fillStyle = pal.bg
    ctx.fillRect(0, 0, w, h)
  }

  // 格子
  if (!opts.overlay && !opts.base) for (const cell of cells.values()) {
    const p = hexToPixel(cell, size, flat)
    const x = p.x + ox, y = p.y + oy
    if (x < -size * 2 || y < -size * 2 || x > w + size * 2 || y > h + size * 2) continue
    drawHex(ctx, x, y, size, flat)
    ctx.fillStyle = cell.blocked ? pal.faint : pal.terrain[cell.terrain]
    ctx.fill()
    ctx.strokeStyle = alpha(pal.bg, 0.9)
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // 范围
  if (range.length) {
    for (const r of range) {
      const cell = cells.get(`${r.q},${r.r}`)
      if (!cell) continue
      const p = hexToPixel(cell, size, flat)
      drawHex(ctx, p.x + ox, p.y + oy, size, flat)
      ctx.fillStyle = alpha(pal.blue, 0.18)
      ctx.fill()
    }
  }

  // 路径
  if (path.length > 1) {
    ctx.beginPath()
    path.forEach((hh, i) => {
      const p = hexToPixel(hh, size, flat)
      if (i === 0) ctx.moveTo(p.x + ox, p.y + oy)
      else ctx.lineTo(p.x + ox, p.y + oy)
    })
    ctx.strokeStyle = pal.path
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.strokeStyle = alpha('#000000', 0.25)
    ctx.lineWidth = 1
    ctx.stroke()
  }

  // 单位
  for (const u of units) {
    if (u.hp <= 0) continue
    const p = hexToPixel(u, size, flat)
    const x = p.x + ox, y = p.y + oy
    const isSel = opts.selectedUnit === u.id
    ctx.beginPath()
    ctx.arc(x, y, size * 0.5, 0, Math.PI * 2)
    ctx.fillStyle = u.side === 'red' ? pal.red : pal.blue
    ctx.fill()
    ctx.lineWidth = isSel ? 3 : 1.5
    ctx.strokeStyle = isSel ? pal.path : alpha('#ffffff', 0.85)
    ctx.stroke()
    // 兵种符号：步兵 ×、装甲 ▭、炮兵 ●
    ctx.fillStyle = '#ffffff'
    ctx.font = `${Math.round(size * 0.55)}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(u.type === 'infantry' ? '×' : u.type === 'armor' ? '▬' : '●', x, y + 1)
    // 血条
    const bw = size * 1.1
    ctx.fillStyle = alpha('#000000', 0.55)
    ctx.fillRect(x - bw / 2, y - size * 0.95, bw, 3)
    ctx.fillStyle = u.hp / u.maxHp > 0.5 ? '#22d3ee' : u.hp / u.maxHp > 0.25 ? '#f59e0b' : '#f472b6'
    ctx.fillRect(x - bw / 2, y - size * 0.95, bw * Math.max(0, u.hp / u.maxHp), 3)
    if (u.highlight) {
      ctx.beginPath()
      ctx.arc(x, y, size * 0.78, 0, Math.PI * 2)
      ctx.strokeStyle = pal.path
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }

  // 悬停格
  if (hover) {
    const p = hexToPixel(hover, size, flat)
    drawHex(ctx, p.x + ox, p.y + oy, size, flat)
    ctx.fillStyle = alpha(pal.accent, 0.25)
    ctx.fill()
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = 2
    ctx.stroke()
    if (showCoords) {
      ctx.fillStyle = pal.text
      ctx.font = '10px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${hover.q},${hover.r}`, p.x + ox, p.y + oy + size * 0.6)
    }
  }

  // 坐标标签（缩放足够时才显示，LOD）
  if (showCoords && !opts.overlay) {
    ctx.fillStyle = alpha(pal.faint, 0.8)
    ctx.font = '9px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const cell of cells.values()) {
      const p = hexToPixel(cell, size, flat)
      ctx.fillText(`${cell.q},${cell.r}`, p.x + ox, p.y + oy)
    }
  }
}
// One cache per fixed battle board. The editable MapLibre board has its own tile cache.
export function fixedBoard(cells: import('./hex').HexGrid) {
  let key = ''
  let base: HTMLCanvasElement | OffscreenCanvas
  let view: ReturnType<typeof fitGrid>
  return (ctx:CanvasRenderingContext2D, w:number, h:number, pal:ReturnType<typeof import('./theme').palette>) => {
    const { width, height } = ctx.canvas
    const next = [w,h,width,height,pal.bg].join('/')
    if (key !== next) {
      view = fitGrid(w,h,cells,false)
      base = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width,height)
      base.width = width
      base.height = height
      const surface = base.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
      surface.scale(width/w,height/h)
      drawMap(surface,w,h,cells,{...view,pal})
      key = next
    }
    return {...view,base,pal}
  }
}
