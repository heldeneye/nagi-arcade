import {test} from 'node:test'
import assert from 'node:assert/strict'
import {access} from 'node:fs/promises'
import sharp from 'sharp'
import {Matrix4,PerspectiveCamera,Vector3,WebGLRenderTarget} from 'three'
import {createWorld} from '../src/world/room.js'
import {layoutLightmap} from '../src/world/atlas.js'
import {bake} from '../src/graphics/baked.js'
import {floorRegion} from '../src/graphics/glazing.js'
import {centers,room} from '../src/world/layout.js'
import {fieldOfView} from '../src/walk.js'

test('baked lightmap, geometry, materials and monitor positions stay in sync',async()=>{
  const {world,lights}=createWorld()
  const {scale,width,height,split}=bake
  assert.deepEqual(layoutLightmap(world,scale),{width,height,split})
  const png=await sharp('assets/indirect.png').metadata()
  assert.deepEqual([png.width,png.height],[width,height])
  const maps=new Set()
  world.traverse(o=>{
    if(!o.isMesh)return
    const {position,normal,uv,lightUV}=o.geometry.attributes
    for(const attr of [position,normal,uv,lightUV]){
      assert.equal(attr.count,position.count)
      assert(attr.array.every(Number.isFinite))
    }
    assert(lightUV.array.every(x=>Math.abs(x)<1))
    const {map}=o.userData.mat
    if(map&&!/^game[0-2]$/.test(map)&&map!=='glazing')maps.add(map)
  })
  for(const name of maps)await access('assets/'+name+'.webp')
  for(const [i,x] of centers.entries()){
    const glass=world.getObjectByName('screen-'+i)
    assert.equal(glass.userData.mat.map,'game'+i)
    assert.equal(glass.matrixWorld.elements[12],x)
  }
  for(const {c,u,v,energy} of lights){
    assert([...c,...u,...v,...energy].every(Number.isFinite))
    assert(energy.every(x=>x>0))
  }
})

test('cropping reflection passes leaves visible floor samples at their original texels',()=>{
  const target=new WebGLRenderTarget(704,396)
  const view=new PerspectiveCamera(37,1,.025,28)
  const matrix=new Matrix4(),p=new Vector3(),v=new Vector3()
  let samples=0,skipped=0
  for(const aspect of [.46,1.33,1.778,2.165]){
    view.aspect=aspect
    view.fov=fieldOfView(aspect)
    for(let j=0;j<96;j++){
      view.position.set(2.61*Math.sin(j*.237),-1.424,2.32+1.68*Math.cos(j*.135))
      view.rotation.set(Math.sin(j*.37),j*.51,.008,'YXZ')
      view.updateProjectionMatrix()
      view.updateMatrixWorld()
      matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
      const visible=floorRegion(target,view,matrix)
      if(!visible)skipped++
      const {x,y,z:w,w:h}=target.viewport
      for(let xi=0;xi<=14;xi++)for(let zi=0;zi<=12;zi++){
        p.set(room.left+(room.right-room.left)*xi/14,0,room.back*zi/12)
        v.copy(p).applyMatrix4(matrix)
        if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=1)continue
        assert(visible)
        p.project(view)
        assert(Math.max(Math.abs(p.x),Math.abs(p.y))<1.000001)
        assert(Math.abs(x+w*(1+p.x)*.5-target.width*(1+v.x)*.5)<.00001)
        assert(Math.abs(y+h*(1+p.y)*.5-target.height*(1+v.y)*.5)<.00001)
        samples++
      }
    }
  }
  assert(samples>1000&&skipped>20)
})
