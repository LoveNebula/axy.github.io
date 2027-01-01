import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { hexToPixel, hexCorners, hexKey } from './hex'
import { palette } from './theme'

export const BASE_SIZE = 10
export function position(h, flat = false) {
  const { x, y } = hexToPixel(h, BASE_SIZE, flat)
  return L.latLng(-y, x)
}

export function gridBounds(cols, rows, flat) {
  const w = flat ? 1.5 * (cols - 1) : Math.sqrt(3) * (cols - .5)
  const h = flat ? Math.sqrt(3) * (rows - .5) : 1.5 * (rows - 1)
  return L.latLngBounds([10,-10],[-h * BASE_SIZE - 10, w * BASE_SIZE + 10])
}

// Iterate only offset rows/columns intersecting this tile, including edge hexes.
export function terrainLayer(cells, cols, rows, flat, labels, counted?: () => void) {
  const bounds = gridBounds(cols, rows, flat)
  const layer = L.gridLayer({ bounds, noWrap: true, keepBuffer: 1, updateWhenIdle: false })
  layer.createTile = ({ x, y, z }) => {
    const tile = document.createElement('canvas')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    tile.width = tile.height = Math.round(256 * dpr)
    const ctx = tile.getContext('2d')
    ctx.scale(tile.width / 256, tile.height / 256)
    const size = BASE_SIZE * 2 ** z
    const dx = size * (flat ? 1.5 : Math.sqrt(3))
    const dy = size * (flat ? Math.sqrt(3) : 1.5)
    const left = x * 256, top = y * 256
    const pal = palette()
    const paths = Array.from({length: 4}, () => new Path2D())
    const corners = hexCorners({x:0,y:0}, size * .96, flat)
    const text: [string, number, number][] = []
    for (let col = Math.max(0, Math.floor(left / dx) - 1); col < cols && col * dx <= left + 256 + size; col++) {
      for (let row = Math.max(0, Math.floor(top / dy) - 1); row < rows && row * dy <= top + 256 + size; row++) {
        const q = flat ? col : col - (row >> 1)
        const r = flat ? row - (col >> 1) : row
        const cell = cells.get(hexKey(q, r))
        if (!cell) continue
        const p = hexToPixel(cell, size, flat)
        const cx = p.x - left, cy = p.y - top
        const path = paths[cell.terrain]
        path.moveTo(cx + corners[0].x, cy + corners[0].y)
        for (let k=1; k<6; k++) path.lineTo(cx + corners[k].x, cy + corners[k].y)
        path.closePath()
        if (labels() && size >= 20) text.push([q + ',' + r, cx, cy])
      }
    }
    paths.forEach((path, i) => {
      ctx.fillStyle = pal.terrain[i]
      ctx.fill(path)
    })
    ctx.fillStyle = pal.dim
    ctx.font = '10px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const args of text) ctx.fillText(...args)
    counted?.()
    return tile
  }
  return layer
}
