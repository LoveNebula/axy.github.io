// 前台 shared/map/mapViewer.ts 的视图切换，改用按需加载的 CesiumJS。
type SceneViewMode = '2d' | '3d'
const C = () => (window as any).Cesium
export function setViewMode(viewer: any, mode: SceneViewMode, duration = 0.8): boolean {
  const cesium = C()
  const scene = viewer?.scene
  if (!cesium || !scene?.morphTo2D || !scene?.morphTo3D)
    return false
  const target = mode === '2d' ? cesium.SceneMode?.SCENE2D : cesium.SceneMode?.SCENE3D
  if (target === undefined || scene.mode === target)
    return false
  const d = Number.isFinite(duration) ? duration : 0.8
  try {
    if (mode === '2d')
      scene.morphTo2D(d)
    else
      scene.morphTo3D(d)
    return true
  }
  catch (err) {
    console.warn('[mapViewer] 视图模式切换失败：', err)
    return false
  }
}
