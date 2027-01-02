import * as ml from '@/lib/maplibre'
import { hexToPixel, hexCorners, hexKey } from './hex'
import { palette } from './theme'

export const BASE_SIZE = 10
// One board pixel equals one Mercator pixel at z10.
export const BOARD_ZOOM = 10
function project(x:number,y:number) {
  const world = 512 * 2 ** BOARD_ZOOM
  return new ml.MercatorCoordinate(.5+x/world,.5+y/world).toLngLat()
}
export function position(h, flat = false) {
  const {x,y}=hexToPixel(h,BASE_SIZE,flat)
  return project(x,y)
}
export function boardMap(container:HTMLElement, replay=false) {
  const map=new ml.Map({container,style:{version:8,sources:{},layers:[]},zoom:BOARD_ZOOM,
    minZoom:6,maxZoom:replay?15:14,renderWorldCopies:false,attributionControl:false,
    doubleClickZoom:replay,scrollZoom:!replay,dragRotate:false,maxPitch:0,touchPitch:false})
  map.touchZoomRotate.disableRotation()
  map.keyboard.disableRotation()
  map.addControl(new ml.NavigationControl({showCompass:false}),'top-left')
  return map
}

export function gridBounds(cols, rows, flat) {
  const w = flat ? 1.5 * (cols - 1) : Math.sqrt(3) * (cols - .5)
  const h = flat ? Math.sqrt(3) * (rows - .5) : 1.5 * (rows - 1)
  return new ml.LngLatBounds(project(-10,h*BASE_SIZE+10),project(w*BASE_SIZE+10,-10))
}

// Iterate only offset rows/columns intersecting this tile, including edge hexes.
export function terrainLayer(cells, cols, rows, flat, labels, counted?: () => void) {
  const createTile = ({ x, y, z }) => {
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
  const cache=new Map<string,HTMLCanvasElement>()
  const canvas=document.createElement('canvas')
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  let map:ml.Map
  function draw(){
    const {clientWidth:w,clientHeight:h}=map.getContainer()
    const dpr=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr)
    const ctx=canvas.getContext('2d')
    ctx.setTransform(dpr,0,0,dpr,0,0)
    ctx.clearRect(0,0,w,h)
    const origin=map.project([0,0])
    const zoom=map.getZoom()-BOARD_ZOOM,z=Math.round(zoom),step=256*2**(zoom-z)
    const end=map.project(gridBounds(cols,rows,flat).getSouthEast())
    for(let x=Math.max(-1,Math.floor(-origin.x/step));origin.x+x*step<Math.min(w,end.x);x++){
      for(let y=Math.max(-1,Math.floor(-origin.y/step));origin.y+y*step<Math.min(h,end.y);y++){
        const key=[x,y,z,dpr].join('/')
        const tile=cache.get(key)??createTile({x,y,z})
        cache.delete(key)
        cache.set(key,tile)
        if(cache.size>96)cache.delete(cache.keys().next().value)
        const left=Math.round(origin.x+x*step),top=Math.round(origin.y+y*step)
        ctx.drawImage(tile,left,top,Math.round(origin.x+(x+1)*step)-left,Math.round(origin.y+(y+1)*step)-top)
      }
    }
  }
  return {
    addTo(target:ml.Map){
      map=target
      map.getCanvasContainer().prepend(canvas)
      map.on('move',draw)
      map.on('resize',draw)
      draw()
      return this
    },
    redraw(){cache.clear();draw()},
    remove(){map.off('move',draw);map.off('resize',draw);canvas.remove();cache.clear()}
  }
}
