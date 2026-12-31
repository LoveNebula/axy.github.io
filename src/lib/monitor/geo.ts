// 迁移自前台 shared/map/geo.ts，输入为 WGS84 经纬度。
export interface GeoJsonPolygon {
  type: 'Polygon' | 'MultiPolygon'
  coordinates: number[][][] | number[][][][]
}

/** 解析地块 geometry 字符串（接口下发的是 GeoJSON 文本，解析失败返回 null） */
export function parseGeometry(raw: string | null | undefined): GeoJsonPolygon | null {
  if (!raw)
    return null
  try {
    const geo = JSON.parse(raw) as GeoJsonPolygon
    return geo?.coordinates ? geo : null
  }
  catch {
    return null
  }
}

/** 取多边形的环集合（兼容 Polygon / MultiPolygon） */
export function polygonRings(geometry: GeoJsonPolygon | null | undefined): number[][][] {
  if (!geometry?.coordinates)
    return []
  if (geometry.type === 'Polygon')
    return geometry.coordinates as number[][][]
  if (geometry.type === 'MultiPolygon')
    return (geometry.coordinates as number[][][][]).flat()
  return []
}

/** 经纬度外接框（度） */
export interface Bounds {
  west: number
  south: number
  east: number
  north: number
}

/** 计算几何外接框（无有效坐标时返回 null） */
export function geometryBounds(geometry: GeoJsonPolygon | null | undefined): Bounds | null {
  const rings = polygonRings(geometry)
  if (!rings.length)
    return null
  let west = Number.POSITIVE_INFINITY
  let south = Number.POSITIVE_INFINITY
  let east = Number.NEGATIVE_INFINITY
  let north = Number.NEGATIVE_INFINITY
  rings.forEach((ring) => {
    ring.forEach(([lng, lat]) => {
      west = Math.min(west, lng)
      south = Math.min(south, lat)
      east = Math.max(east, lng)
      north = Math.max(north, lat)
    })
  })
  if (!Number.isFinite(west))
    return null
  return { west, south, east, north }
}

/** 多个几何的合并外接框（用于「飞向当前项目全部地块」） */
export function mergeBounds(list: Array<Bounds | null>): Bounds | null {
  const valid = list.filter((b): b is Bounds => !!b)
  if (!valid.length)
    return null
  return valid.reduce((acc, b) => ({
    west: Math.min(acc.west, b.west),
    south: Math.min(acc.south, b.south),
    east: Math.max(acc.east, b.east),
    north: Math.max(acc.north, b.north),
  }))
}
