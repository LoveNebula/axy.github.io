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
