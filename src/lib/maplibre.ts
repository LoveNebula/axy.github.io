import { setWorkerUrl, type Map } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

// Bundle the module worker with its shared imports under the configured Pages base.
setWorkerUrl(workerUrl)
export * from 'maplibre-gl'

export function addReset(map:Map,reset:()=>void){
  const group=document.createElement('div')
  group.className='maplibregl-ctrl maplibregl-ctrl-group'
  const button=document.createElement('button')
  button.type='button'
  button.title='恢复全图'
  button.setAttribute('aria-label',button.title)
  button.style.cssText='color:#173047;font-size:20px'
  button.textContent='◎'
  button.onclick=reset
  group.append(button)
  map.addControl({onAdd:()=>group,onRemove:()=>group.remove()},'top-left')
}
