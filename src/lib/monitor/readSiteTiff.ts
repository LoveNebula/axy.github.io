import { fromArrayBuffer } from 'geotiff'

/**
 * 解码结果：canvas 位图 + 释放钩子。
 *
 * decode 带缓存（见下方 decoded 单例）：同一 URL 只做一次「readRGB + 逐像素拷贝」，
 * 之后的调用直接复用同一份 canvas，避免卷帘切走再切回、或时间轴反复点击时重复全图解码。
 * release 幂等：重复调用无副作用。
 */
interface DecodedImage {
  image: HTMLCanvasElement
  release(): void
}

export async function readSiteTiff(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('工程 GeoTIFF 加载失败')
  const file = await fromArrayBuffer(await response.arrayBuffer())
  const raster = await file.getImage()
  if (raster.getWidth() > 4096 || raster.getHeight() > 4096)
    throw new Error('请使用宽高不超过 4096 像素的影像')
  const keys = raster.getGeoKeys()
  const [rx, ry] = raster.getResolution()
  const tags = raster.getFileDirectory()
  if (keys?.GeographicTypeGeoKey !== 4326 || keys.GTModelTypeGeoKey !== 2
    || tags.ModelTransformation || !(rx > 0 && ry < 0))
    throw new Error('工程影像需使用正北向 WGS84 经纬度坐标')
  if (tags.PhotometricInterpretation !== 2 || raster.getSamplesPerPixel() !== 3
    || !tags.BitsPerSample.every((n: number) => n === 8))
    throw new Error('工程影像需使用 8 位 RGB 三波段')
  const [west, south, east, north] = raster.getBoundingBox()
  const extent = { west, south, east, north }

  // 解码缓存：key 用 URL，同一份 GeoTIFF 只解码一次。
  // 挂在这里而非模块级的原因是：缓存生命周期跟着「这一份 readSiteTiff 的调用方」走，
  // 便于未来接口返回的 tif 与本地 assets tif 走同一条链路时按 url 自然复用。
  let cached: DecodedImage | null = null

  async function decode(): Promise<DecodedImage> {
    if (cached)
      return cached
    signal.throwIfAborted()
    const rgb = await raster.readRGB({ interleave: true, signal })
    signal.throwIfAborted()
    if (!(rgb instanceof Uint8Array)) throw new Error('工程影像像素格式不支持')
    const image = document.createElement('canvas')
    image.width = raster.getWidth()
    image.height = raster.getHeight()
    const ctx = image.getContext('2d')!
    const pixels = ctx.createImageData(image.width, image.height)
    for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
      pixels.data[j] = rgb[i]
      pixels.data[j + 1] = rgb[i + 1]
      pixels.data[j + 2] = rgb[i + 2]
      pixels.data[j + 3] = 255
    }
    ctx.putImageData(pixels, 0, 0)
    let released = false
    const result: DecodedImage = {
      image,
      release() {
        if (released) return
        released = true
        image.width = image.height = 0
        cached = null
      },
    }
    cached = result
    return result
  }
  return { extent, decode }
}
