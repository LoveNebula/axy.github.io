// 坝上实习基地在线图层配置。
// 这些地址来自原项目 szls_sw 的 public/static/AppConfig/config/LayerConfig.js，
// 全部为公网可访问地址，直接内置到本站，避免部署后依赖本地 1188 端口的 LayerConfig 中转。

// 天地图 WMTS 直连模板（XYZ 风格占位符，供 Cesium UrlTemplateImageryProvider 消费）。
// 原 LayerConfig 使用 {TileMatrix}/{TileRow}/{TileCol}，这里转换为 Cesium 的 {z}/{y}/{x}，
// {s} 由 subdomains 展开为 t0..t7。
const TDT_IMG =
  'https://t{s}.tianditu.gov.cn/img_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=img&tileMatrixSet=w&TileMatrix={z}&TileRow={y}&TileCol={x}&style=default&format=tiles&tk=cce19e137bab6d904a61a7b6cd18d402'
const TDT_CVA =
  'https://t{s}.tianditu.gov.cn/cva_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=cva&tileMatrixSet=w&TileMatrix={z}&TileRow={y}&TileCol={x}&style=default&format=tiles&tk=cce19e137bab6d904a61a7b6cd18d402'

export const FIELD_LAYER_URLS = {
  // 天地图影像（XYZ 直连）
  img: TDT_IMG,
  // 天地图注记（XYZ 直连）
  cva: TDT_CVA,
  // 坝上实习基地影像（TMS）
  site: 'https://geosx.bnu.edu.cn/3data/Image/北京师范大学实习基地影像',
  // 坝上实习基地地形（terrain tiles）
  dem: 'https://geosx.bnu.edu.cn/3data/terrain/北师大实习基地地形',
  // 坝上实习基地倾斜摄影模型（3D Tiles）
  model: 'https://geosx.bnu.edu.cn/3data/ObliquePhotographyModel/北京师范大学倾斜/tileset.json',
}
