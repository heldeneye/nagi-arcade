import {
  Matrix4, PerspectiveCamera, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import {room} from '../world/layout.js'

// The reflected scene is needed only where the real glass (or floor)
// projects onto its texture. Clip the pane before dividing by W, including
// when the eye is halfway across a pane. Reuse the vertices across frames.
const scratch=()=>Array.from({length:12},()=>new Vector4())
const a=scratch(),b=scratch(),crop=new Matrix4()
const rect=(p,q,r,s)=>[p,q,r,s].map(v=>new Vector4(...v,1))
const floor=rect([room.left,0,0],[room.left,0,room.back],[room.right,0,room.back],[room.right,0,0])
function visibleRegion(target,eye,projection,corners,pad) {
  let src=a,dst=b,n=4
  for(let j=0;j<4;j++)src[j].copy(corners[j]).applyMatrix4(projection)
  for(let i=0;i<6;i++){
    const axis=i>>1,sign=i%2?-1:1
    let previous=src[n-1],d0=previous.w+sign*previous.getComponent(axis),size=0
    for(let j=0;j<n;j++){
      const p=src[j],d=p.w+sign*p.getComponent(axis)
      if((d>=0)!==(d0>=0))dst[size++].lerpVectors(previous,p,d0/(d0-d))
      if(d>=0)dst[size++].copy(p)
      d0=d;previous=p
    }
    if(size<3)return false
    const swap=src;src=dst;dst=swap;n=size
  }
  const {width,height}=target
  let x0=width,y0=height,x1=0,y1=0
  for(let j=0;j<n;j++){
    const p=src[j],x=(p.x/p.w+1)*width*.5,y=(p.y/p.w+1)*height*.5
    x0=Math.min(x0,x);x1=Math.max(x1,x)
    y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  x0=Math.max(0,Math.floor(x0)-pad);x1=Math.min(width,Math.ceil(x1)+pad)
  y0=Math.max(0,Math.floor(y0)-pad);y1=Math.min(height,Math.ceil(y1)+pad)
  const w=x1-x0,h=y1-y0
  target.viewport.set(x0,y0,w,h)
  target.scissor.copy(target.viewport)
  target.scissorTest=true
  // Cropping both viewport and frustum also culls off-pane geometry. The
  // unmodified full projection stays in the sampling shader's uniform.
  crop.makeScale(width/w,height/h,1).setPosition((width-x0-x1)/w,(height-y0-y1)/h,0)
  eye.projectionMatrix.premultiply(crop)
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  return true
}
export function floorRegion(target,eye,matrix) {
  // Include a border for perturbed normals and the roughness mip chain.
  return visibleRegion(target,eye,matrix,floor,20+Math.ceil(Math.max(target.width,target.height)*.055))
}

// The shopfront turns a corner. Render each visible pane from its own
// reflected viewpoint so that a reflected lantern tracks the player's head.
export function glazing(renderer,camera,type,lowPower){
  const eye=new PerspectiveCamera(),toward=new Vector3()
  const panes=[
    {normal:new Vector3(0,0,1),position:0,
     rect:rect([room.left,.96,0],[-1.54,.96,0],[-1.54,2.53,0],[room.left,2.53,0])},
    {normal:new Vector3(1,0,0),position:room.left,
     rect:rect([room.left,.96,0],[room.left,.96,room.back],[room.left,2.53,room.back],[room.left,2.53,0])},
  ]
  for(const pane of panes){
    pane.map=new WebGLRenderTarget(1,1,{type})
    pane.matrix=new Matrix4()
  }
  const uniforms={
    frontGlass:{value:panes[0].map.texture},sideGlass:{value:panes[1].map.texture},
    frontProject:{value:panes[0].matrix},sideProject:{value:panes[1].matrix},
    liveGlass:{value:false},
  }
  const resize=(w,h)=>{
    const scale=lowPower?.236:.411
    for(const pane of panes)pane.map.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
  }
  function draw(material,drawRoom) {
    material.visible=false
    for(const {normal,position,rect,map,matrix} of panes){
      eye.projectionMatrix.copy(camera.projectionMatrix)
      eye.position.copy(camera.position).reflect(normal).addScaledVector(normal,2*position)
      eye.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
      camera.getWorldDirection(toward).reflect(normal).add(eye.position)
      eye.lookAt(toward)
      eye.updateMatrixWorld()
      matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
      if(!visibleRegion(map,eye,matrix,rect,4))continue
      renderer.setRenderTarget(map)
      drawRoom(eye)
    }
    material.visible=true
    uniforms.liveGlass.value=true
  }
  return {uniforms,draw,resize}
}
