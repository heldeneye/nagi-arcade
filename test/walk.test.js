import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {Walker,available,barriers,eye,fieldOfView,resizeFov} from '../src/walk.js'
import {centers,crt,glassPoint,room} from '../src/world/layout.js'

function move(w,x,y,seconds,hz=120){
  for(let j=0;j<Math.round(hz*seconds);j++)w.update(1/hz,{x,y})
}
test('initial route, strafe between adjacent machines, and leave prompt zone',()=>{
  const w=new Walker()
  assert.equal(w.target(),-1)
  move(w,0,-1,2.3)
  move(w,0,0,1)
  for(let i=0;i<3;i++){
    if(i){move(w,1,0,.533);move(w,0,0,1)}
    assert.equal(w.target(),i)
    assert(Math.abs(w.x-centers[i])<.065)
  }
  move(w,0,1,.6)
  assert.equal(w.target(),-1)
})
test('a cabinet needs to be in front of the observer',()=>{
  for(const [i,x] of centers.entries()){
    assert.equal(available(x,1.52,0,-.25),i)
    assert.equal(available(x,1.52,1.55,-.25),-1)
    assert.equal(available(x,1.52,Math.PI,-.25),-1)
    assert.equal(available(x,1.52,0,1.25),-1)
    assert.equal(available(x,3,0,0),-1)
  }
})
const glass=[]
for(let j=0;j<=40;j++)for(let i=0;i<=48;i++){
  const local=new Vector3(...glassPoint(i/48,j/40))
  local.applyAxisAngle(new Vector3(1,0,0),crt.tilt)
  local.add(new Vector3(0,crt.height,crt.depth))
  glass.push(local)
}
function assertVisible(camera,index){
  const p=new Vector3()
  for(const v of glass){
    p.copy(v)
    p.x+=centers[index]
    p.project(camera)
    assert(Math.abs(p.x)<.98&&p.y<.98&&p.y>-.88&&p.z<1)
  }
}
test('walking up yields a steady prompt with all screen pixels in frame on wide and tall displays',()=>{
  for(const aspect of [.46,.8,1.33,1.78,2.16]){
    const w=new Walker(),c=new PerspectiveCamera(fieldOfView(aspect),aspect,.025,28)
    let shown=false
    for(let j=0;j<182;j++){
      w.update(1/90,{x:0,y:-1})
      w.apply(c)
      const id=w.target(aspect,c)
      if(id===0){
        if(!shown)assertVisible(c,id)
        shown=true
      }else assert.equal(shown,false,'play prompt flickered during approach')
    }
    assert(shown)
    for(const i of [0,1,2,1,0]){
      const dx=centers[i]-w.x
      if(Math.abs(dx)>.1)move(w,Math.sign(dx),0,.533)
      move(w,0,0,.8)
      w.apply(c)
      assert.equal(w.target(aspect,c),i)
      assertVisible(c,i)
    }
  }
})
test('manual aim overrides assistance, clipped glass suppresses play, rotating device preserves pose',()=>{
  const w=new Walker(),c=new PerspectiveCamera(fieldOfView(1.78),1.78,.025,28)
  Object.assign(w,{x:centers[0],z:1.564,yaw:0,pitch:-.235})
  w.aim(.13,.124)
  move(w,0,0,1.2)
  w.apply(c)
  assert.equal(w.yaw,.13)
  assert.equal(w.target(c.aspect,c),-1)
  w.aim(.025,-.133)
  w.apply(c)
  assert.equal(w.target(c.aspect,c),0)
  const pose=c.matrixWorld.clone()
  c.aspect=.46
  c.fov=resizeFov(c,0)
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
  assert(c.matrixWorld.equals(pose))
  assertVisible(c,0)
})

test('pinching changes magnification without moving the player, and fits a clipped screen',()=>{
  for(const aspect of [.46,1.33,2.4]){
    const w=new Walker(),c=new PerspectiveCamera(fieldOfView(aspect),aspect,.025,28)
    Object.assign(w,{x:centers[0],z:1.564,yaw:0,pitch:-.237})
    w.apply(c)
    assert.equal(w.target(aspect,c),0)
    const pose=c.matrixWorld.clone()
    w.zoom.pinch(5)
    move(w,0,0,.04)
    w.apply(c)
    assert(c.zoom>1&&c.zoom<2)
    move(w,0,0,1)
    w.apply(c)
    assert.equal(c.zoom,2)
    assert.equal(w.target(aspect,c),-1)
    assert.equal(w.target(aspect,c,true),0)
    w.zoom.reset()
    move(w,0,0,1)
    w.apply(c)
    assert.equal(c.zoom,1)
    assert.equal(w.target(aspect,c),0)
    assert(c.matrixWorld.equals(pose))
  }
})

test('a zoomed cabinet stays fully visible after rotation and freezes at the play input',()=>{
  const w=new Walker(),c=new PerspectiveCamera(fieldOfView(.49),.49,.025,28)
  Object.assign(w,{x:centers[1],z:1.73,yaw:.06,pitch:-.22})
  w.zoom.ratio=1
  move(w,0,0,.027)
  w.apply(c)
  assert.equal(w.target(.49,c),1)
  w.zoom.freeze()
  const zoom=c.zoom
  move(w,0,0,1)
  w.apply(c)
  assert.equal(c.zoom,zoom)
  c.aspect=2.41
  c.fov=resizeFov(c,1)
  c.updateProjectionMatrix()
  assertVisible(c,1)
})
test('camera settles exactly, stops making footsteps when blocked, bob respects preference',()=>{
  const w=new Walker(),c=new PerspectiveCamera()
  move(w,0,-1,4.1)
  let steps=0
  for(let j=0;j<250;j++)w.update(.01,{x:0,y:-1},()=>steps++)
  assert.equal(steps,0)
  move(w,0,0,1)
  assert.equal(w.weight,0)
  w.apply(c);c.updateMatrixWorld()
  const matrix=c.matrixWorld.toArray()
  move(w,0,0,1)
  w.apply(c);c.updateMatrixWorld()
  assert.deepEqual(matrix,c.matrixWorld.toArray())
  move(w,0,1,.73)
  w.apply(c)
  assert.notEqual(c.position.y,eye)
  w.reduced=true
  w.apply(c);assert.equal(c.position.y,eye)
})
test('swept motion stays inside room and outside furniture at all angles',()=>{
  const w=new Walker()
  for(let i=0;i<18000;i++){
    if(i%130===0)w.aim(i*2.395,0)
    w.update(.012,{x:Math.sin(i*.037),y:-.87})
    assert(w.x>room.left&&w.x<room.right&&w.z>0&&w.z<room.back)
    for(const [x0,x1,z0,z1] of barriers)
      assert(w.x<=x0-.231||w.x>=x1+.231||w.z<=z0-.231||w.z>=z1+.231)
  }
})
