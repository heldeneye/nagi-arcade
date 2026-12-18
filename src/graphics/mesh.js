import {
  Mesh, Color, BufferAttribute, BufferGeometry, Float32BufferAttribute, Matrix4, Group, Matrix3,
  Vector3, Frustum, Texture, RepeatWrapping, LinearFilter, SRGBColorSpace, MirroredRepeatWrapping,
} from 'three'
import { layoutLightmap } from '../world/atlas.js'
import { bake } from './baked.js'

const urls=import.meta.glob('../../assets/*.{webp,png}',{query:'?url',import:'default',eager:true})
export async function loadArt() {
  const art={}
  await Promise.all(Object.entries(urls).map(async ([path,url])=>{
    const name=path.split('/').pop().split('.')[0]
    const img=new Image()
    img.src=url
    await img.decode()
    const map=new Texture(img)
    map.name=name
    if(name==='indirect') {
      map.flipY=false;map.generateMipmaps=false;map.minFilter=LinearFilter
    } else {
      if(name!=='paint')map.colorSpace=SRGBColorSpace
      if(['wood','plaster','vinyl','paint'].includes(name))map.wrapS=map.wrapT=MirroredRepeatWrapping
      if(name==='floor')map.wrapS=map.wrapT=RepeatWrapping
      map.anisotropy=['floor','decals','controls','banners','labels','posters','shop','vending'].includes(name)?4:2
    }
    map.needsUpdate=true
    art[name]=map
  }))
  return art
}

// A single room-wide batch defeats culling when the camera is close to a
// cabinet. Split only the expensive materials into spatially coherent pieces.
const splitMaterials=new Set(['','wood','leaves','vinyl','fiber','glazing'])
function section(m,map) {
  if(!splitMaterials.has(map))return ''
  const {12:x,13:y,14:z}=m.matrixWorld.elements
  if(z>=3.58)return x<0?'door':'counter'
  if(x>2.06)return z<1.93?'drinks':'bench'
  if(x< -1.559)return z<1.41?'lamp':'fan'
  if(y>=1.952||z>1.621)return x<.027?'west':'east'
  const i=x<-.578?0:x<.334?1:2
  return (z>1.15?'seat':'cabinet')+i
}

// Collapse static pieces by surface and area, retaining independent transforms
// only for the clock hands, fan, joysticks and buttons.
export function batchWorld(world,scene,makeMaterial) {
  const {width,height,split}=layoutLightmap(world,bake.scale)
  if(width!==bake.width||height!==bake.height||split!==bake.split)
    throw new Error('Lightmap layout changed. Rebuild with npm run bake.')
  const batch=new Map(),motion={},materials=new Map()
  world.traverse(m=>{
    if(!m.isMesh)return
    let group=m
    while(group&&!group.userData.motion)group=group.parent
    const key=group?.userData.motion||''
    if(group&&!motion[key]){
      const g=motion[key]=new Group()
      group.matrixWorld.decompose(g.position,g.quaternion,g.scale)
      g.userData.rest=g.position.clone()
      scene.add(g)
    }
    const {map='',double=false}=m.userData.mat
    const name=map+(double?'*':'')
    const id=name+':'+(key||section(m,map))
    if(!materials.has(name))materials.set(name,makeMaterial(map,double))
    if(!batch.has(id))batch.set(id,{key,material:materials.get(name),list:[],nv:0,ni:0})
    const part=batch.get(id)
    part.list.push(m)
    part.nv+=m.geometry.attributes.position.count
    part.ni+=m.geometry.index?.count||m.geometry.attributes.position.count
  })
  const pt=new Vector3(),nrm=new Matrix3(),model=new Matrix4(),inv=new Matrix4()
  const fixed=[]
  for(const {key,list,nv,ni,material} of batch.values()){
    const g=new BufferGeometry()
    const add=(name,n)=>{
      const attr=new Float32BufferAttribute(new Float32Array(nv*n),n)
      g.setAttribute(name,attr)
      return attr
    }
    const pos=add('position',3),normal=add('normal',3),uv=add('uv',2),
      light=add('lightUV',2),tint=add('tint',3),props=add('props',4),local=add('unitUV',2)
    let vi=0,ii=0
    const indices=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
    const parent=key?motion[key]:scene
    if(key){parent.updateMatrixWorld();inv.copy(parent.matrixWorld).invert()}
    else inv.identity()
    for(const obj of list) {
      const m=obj.userData.mat,{attributes:a,index}=obj.geometry
      const col=new Color(m.color)
      const [sx,sy,sw,sh]=m.rect||[0,0,1,1]
      model.multiplyMatrices(inv,obj.matrixWorld)
      nrm.getNormalMatrix(model)
      if(index) for(let j=0;j<index.count;j++)indices[ii++]=vi+index.getX(j)
      else for(let j=0;j<a.position.count;j++)indices[ii++]=vi+j
      for(let j=0;j<a.position.count;j++,vi++){
        pt.fromBufferAttribute(a.position,j).applyMatrix4(model)
        pos.setXYZ(vi,pt.x,pt.y,pt.z)
        pt.fromBufferAttribute(a.normal,j).applyNormalMatrix(nrm)
        normal.setXYZ(vi,pt.x,pt.y,pt.z)
        const u=a.uv.getX(j),v=a.uv.getY(j)
        if(m.turn)uv.setXY(vi,sx+sh*v,sy+sw*u)
        else uv.setXY(vi,sx+sw*u,sy+sh*v)
        local.setXY(vi,u,v)
        light.setXY(vi,a.lightUV.getX(j),a.lightUV.getY(j))
        tint.setXYZ(vi,col.r,col.g,col.b)
        props.setXYZW(vi,m.rough,m.metal,m.kind||0,m.emission||0)
      }
    }
    g.setIndex(new BufferAttribute(indices,1))
    const mesh=new Mesh(g,material)
    mesh.name=material.name
    parent.add(mesh)
    if(!key){
      g.computeBoundingBox()
      mesh.frustumCulled=false
      fixed.push(mesh)
    }
  }
  // Static batches already live in world space, so a tight box test can
  // replace the oversized spheres of long shelves, floors and wall panels.
  const frustum=new Frustum(),projection=new Matrix4()
  function cull(camera) {
    if(camera){
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(projection)
    }
    for(const mesh of fixed)mesh.visible=!camera||frustum.intersectsBox(mesh.geometry.boundingBox)
  }
  return {motion,materials,cull}
}
