import * as T from 'three'
import { MercatorCoordinate, type Map, type CustomLayerInterface } from './maplibre'
import type { fieldGrid } from './field'

// The terrain uses local metres. Keep the large Mercator translation out of
// vertex buffers to preserve sub-pixel precision when zooming into a sample.
export function fieldMesh(map:Map,g:ReturnType<typeof fieldGrid>,canvas:HTMLCanvasElement){
  const {w,h}=g
  const center=g.at((w-1)/2,(h-1)/2)
  const origin=MercatorCoordinate.fromLngLat([center.lon,center.lat])
  const unit=origin.meterInMercatorCoordinateUnits()
  const model=new T.Matrix4().makeTranslation(origin.x,origin.y,0).scale(new T.Vector3(unit,-unit,unit))
  const geometry=new T.BufferGeometry()
  const vertices=[],uv=[],indices=[]
  let low=Infinity,high=-Infinity
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const {lon,lat}=g.at(x,y)
    const p=MercatorCoordinate.fromLngLat([lon,lat])
    const z=g.z(x,y)
    if(Number.isFinite(z)){low=Math.min(low,z);high=Math.max(high,z)}
    vertices.push((p.x-origin.x)/unit,(origin.y-p.y)/unit,z)
    uv.push(x/(w-1),1-y/(h-1))
    if(x&&y){
      const i=y*w+x
      for(const tri of [[i-w-1,i-1,i-w],[i-w,i-1,i]]){
        if(tri.every(k=>Number.isFinite(vertices[k*3+2])))indices.push(...tri)
      }
    }
  }
  if(!indices.length)throw Error('DEM 缺少有效三角面')
  const datum=(low+high)/2
  for(let i=2;i<vertices.length;i+=3)vertices[i]=Number.isFinite(vertices[i])?vertices[i]-datum:0
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  const material=new T.MeshStandardMaterial({map:texture,roughness:1,side:T.DoubleSide})
  const mesh=new T.Mesh(geometry,material)
  // Close the perimeter down to a common base, leaving gaps at missing samples.
  // Shared edges cancel. This follows the actual DEM outline, including NoData cutouts.
  const edges=new Set<number>()
  const size=w*h
  for(let i=0;i<indices.length;i+=3){
    for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3]
      if(!edges.delete(b*size+a))edges.add(a*size+b)
    }
  }
  const walls=[],colors=[]
  for(const edge of edges){
    const a=Math.floor(edge/size),b=edge%size
    for(const [i,top] of [[a,1],[b,1],[b,0],[b,0],[a,0],[a,1]]){
      walls.push(vertices[i*3],vertices[i*3+1],top?vertices[i*3+2]:low-datum-40)
      colors.push(...(top?[.038,.16,.17]:[.003,.016,.033]))
    }
  }
  const sides=new T.BufferGeometry()
  sides.setAttribute('position',new T.Float32BufferAttribute(walls,3))
  sides.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const rock=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const skirt=new T.Mesh(sides,rock)
  mesh.add(skirt)
  const scene=new T.Scene(),camera=new T.Camera()
  const sun=new T.DirectionalLight(0xfff3db,2.35)
  sun.position.set(-4,4,5)
  scene.add(mesh,sun,new T.HemisphereLight(0xe6f6ff,0xb2c6de,1.75))
  const ray=new T.Raycaster()
  let renderer:T.WebGLRenderer,ready=false
  const layer:CustomLayerInterface={
    id:'field-dem',type:'custom',renderingMode:'3d',
    onAdd(_,gl){
      renderer=new T.WebGLRenderer({canvas:map.getCanvas(),context:gl})
      renderer.autoClear=false
    },
    render(_,args){
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(model)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      renderer.resetState()
      renderer.render(scene,camera)
      ready=true
    },
    onRemove(){
      ready=false
      sides.dispose()
      rock.dispose()
      geometry.dispose()
      texture.dispose()
      material.dispose()
      renderer.dispose()
    }
  }
  map.addLayer(layer)
  return {
    low,high,
    update(){texture.needsUpdate=true;map.triggerRepaint()},
    scale(value:number){skirt.visible=value>=1;mesh.scale.z=value;map.triggerRepaint()},
    pick(x:number,y:number){
      if(!ready)return null
      const el=map.getContainer()
      const point=(z:number)=>new T.Vector3(2*x/el.clientWidth-1,1-2*y/el.clientHeight,z)
        .applyMatrix4(camera.projectionMatrixInverse)
      const start=point(-1)
      ray.set(start,point(.99).sub(start).normalize())
      const hit=ray.intersectObject(mesh,false)[0]
      return hit?.uv?{x:hit.uv.x*(w-1),y:(1-hit.uv.y)*(h-1)}:null
    }
  }
}
