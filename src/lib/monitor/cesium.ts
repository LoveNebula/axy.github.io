import { geometryBounds, mergeBounds } from './geo'

let loading
export function loadCesium() {
  if (loading) return loading
  const root = new URL('cesium/', document.baseURI).href
  window.CESIUM_BASE_URL = root
  loading = new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = root + 'Widgets/widgets.css'
    document.head.append(link)
    const js = document.createElement('script')
    js.src = root + 'Cesium.js'
    js.onload = () => resolve(window.Cesium)
    js.onerror = () => { loading = null; reject(Error('CesiumJS 加载失败')) }
    document.head.append(js)
  })
  return loading
}

// 将演示图纸归一到独立的 WGS84 样区，坐标不代表实际工程。
export function sampleSite(project, bounds) {
  const {west,east,south,north} = bounds
  const cx = (west+east)/2, cy = (south+north)/2
  const position = ([x,y]) => [cx + (x-310)*(east-west)/850, cy - (y-170)*(north-south)/450]
  const plots = project.plots.map(plot => {
    const ring = plot.points.split(' ').map(pair => position(pair.split(',').map(Number)))
    ring.push(ring[0])
    const bounds = geometryBounds({ type: 'Polygon', coordinates: [ring] })
    return { ...plot, ring, bounds, center: position(plot.label) }
  })
  return { plots, bounds: mergeBounds(plots.map(p => p.bounds)) }
}

export function rectangle(C, b) {
  return C.Rectangle.fromDegrees(b.west, b.south, b.east, b.north)
}

// 改编自前台 plotComparison.ts：按期次缓存，切换时仅更新方向及透明度。
export function comparison(C, viewer) {
  const layers = new Map()
  const original = viewer.scene.splitPosition
  const urls = []
  async function add(key, image, extent, signal) {
    const blob = await new Promise<Blob>(resolve => image.toBlob(resolve))
    signal.throwIfAborted()
    const url = URL.createObjectURL(blob)
    urls.push(url)
    const provider = new C.SingleTileImageryProvider({
      url, tileWidth: image.width, tileHeight: image.height,
      rectangle: rectangle(C, extent),
    })
    const layer = viewer.imageryLayers.addImageryProvider(provider)
    layers.set(key, layer)
  }
  function show(left, right, alpha, brightness, contrast) {
    for (const [id, layer] of layers) {
      layer.alpha = id === left || id === right ? alpha : 0
      layer.brightness = brightness
      layer.contrast = contrast
      layer.splitDirection = left === right ? C.SplitDirection.NONE : id === left ? C.SplitDirection.LEFT : C.SplitDirection.RIGHT
    }
    viewer.scene.requestRender()
  }
  function clear() {
    for (const layer of layers.values()) viewer.imageryLayers.remove(layer, true)
    layers.clear()
    urls.splice(0).forEach(url => URL.revokeObjectURL(url))
    viewer.scene.splitPosition = original
  }
  return { add, show, clear }
}
