import { Matrix4,Vector3 } from 'three'
import { centers,crt,glassPoint,room } from './world/layout.js'

export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const mix=(x,y,a)=>x+(y-x)*a
const ease=(x)=>clamp(x,0,1)**2*(3-2*clamp(x,0,1))
const diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
export const eye=1.424
export const start={x:-2.785,z:3.116,yaw:.794,pitch:-.066}

// The same resting mark as Storm Passage, but a first-person lens keeps
// the player's eyes in the room when zooming through the window.
const home=.59
const wide=Math.log(1.55)/home,tele=Math.log(2)/(1-home)
export class RoomZoom {
  constructor(){this.current=0;this.goal=0}
  get ratio(){return home+this.goal/(this.goal<0?wide:tele)}
  set ratio(value){
    const d=clamp(value,0,1)-home
    this.goal=d*(d<0?wide:tele)
  }
  pinch(factor){this.goal=clamp(this.goal+Math.log(factor),-home*wide,(1-home)*tele)}
  reset(){this.goal=0}
  freeze(){this.goal=this.current}
  update(dt){
    this.current=mix(this.current,this.goal,1-Math.exp(-11*dt))
    if(Math.abs(this.goal-this.current)<.0001)this.current=this.goal
  }
  apply(camera){
    const zoom=Math.exp(this.current)
    if(camera.zoom===zoom)return
    camera.zoom=zoom
    camera.updateProjectionMatrix()
  }
}
export function fieldOfView(aspect) {
  // Keep a close tube and its score inside the view in portrait mode.
  const portrait=360/Math.PI*Math.atan(.47/aspect)
  return Math.min(106,Math.max(37,37.31*Math.pow(1.778/aspect,.435),portrait))
}

// The cabinet fronts leave just enough room for a standing player at each
// stool. A swept, axis-separated move lets the player slide along the row.
export const barriers=[
  [-1.495,1.254,0,1.332],     // three machines and the space above the seats
  [2.088,3.025,.794,1.854],   // drink machine
  [2.359,3.025,1.968,4.047],  // bench
  [-.029,2.605,3.758,4.65],   // snack counter
  [-3.48,-2.931,1.72,2.859],  // fan table
  [-2.765,-2.237,.019,.491], // reading lamp shelf
  [-2.22,-1.73,.23,.719],[-3.314,-2.807,3.759,4.276],
]
const body=.232
function move(w,dx,dz) {
  w.x=clamp(w.x+dx,room.left+.315,room.right-.312)
  for(const [x0,x1,z0,z1] of barriers){
    if(w.z<=z0-body||w.z>=z1+body)continue
    if(w.x>x0-body&&w.x<x1+body)w.x=dx>=0?x0-body:x1+body
  }
  w.z=clamp(w.z+dz,.356,room.back-.46)
  for(const [x0,x1,z0,z1] of barriers){
    if(w.x<=x0-body||w.x>=x1+body)continue
    if(w.z>z0-body&&w.z<z1+body)w.z=dz>=0?z0-body:z1+body
  }
}
function closest(x){
  let best=0
  for(let j=1;j<centers.length;j++)if(Math.abs(centers[j]-x)<Math.abs(centers[best]-x))best=j
  return best
}
export function available(x,z,yaw,pitch,aspect=1.78) {
  if(z>2.064||z<1.31)return -1
  const i=closest(x), dx=centers[i]-x, dz=z-crt.depth
  const error=diff(Math.atan2(dx,dz),yaw)
  const tilt=-Math.atan2(eye-crt.height,Math.hypot(dx,dz))
  if(Math.abs(dx)>.46||Math.abs(error)>clamp(.213*aspect,.178,.386)||Math.abs(pitch-tilt)>.218)return -1
  return i
}
const rim=[]
for(let j=0;j<=40;j++)for(let i=0;i<=48;i++){
  if(i&&j&&i<48&&j<40)continue
  const [x,y,z]=glassPoint(i/48,j/40)
  const c=Math.cos(crt.tilt),s=Math.sin(crt.tilt)
  rim.push(new Vector3(x,crt.height+y*c-z*s,crt.depth+y*s+z*c))
}
const project=new Matrix4(),point=new Vector3()
const marginX=.962,top=.969,bottom=.868
function inFrame(i,camera,scale=1) {
  camera.updateMatrixWorld()
  project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  for(const p of rim){
    point.copy(p)
    point.x+=centers[i]
    point.applyMatrix4(project)
    if(Math.abs(point.x)>marginX*scale||point.y>top*scale||point.y< -bottom*scale||point.z>1)return false
  }
  return true
}
// A device may rotate after starting from an oblique angle. Preserve the
// original camera pose, widening the lens only if the new viewport clips it.
export function resizeFov(camera,i) {
  const base=fieldOfView(camera.aspect)
  if(i<0)return base
  let tangent=0
  for(const p of rim){
    point.copy(p)
    point.x+=centers[i]
    point.applyMatrix4(camera.matrixWorldInverse)
    const w=Math.abs(point.x)/(camera.aspect*marginX)
    const h=point.y>0?point.y/top:-point.y/bottom
    tangent=Math.max(tangent,Math.max(w,h)/-point.z)
  }
  return Math.max(base,360/Math.PI*Math.atan(tangent*camera.zoom))
}
export class Walker {
  constructor(reduced=false){
    Object.assign(this,start)
    this.zoom=new RoomZoom()
    this.stopSwipe()
    this.reduced=reduced;this.fwd=0;this.side=0;this.manual=0
    this.travel=0;this.step=.21;this.weight=0;this.settle=0
  }
  aim(dx,dy) {
    this.yaw+=dx
    this.pitch=clamp(this.pitch+dy,-1.39,1.31)
    this.manual=.82;this.settle=0
  }
  swipe(dx,dy){
    this.panX+=dx*.0047
    this.panY-=dy*.0038
  }
  stopSwipe(){this.panX=0;this.panY=0}
  stop() {this.fwd=0;this.side=0;this.settle=0}
  update(dt,axes,onStep){
    this.zoom.update(dt)
    if(this.panX||this.panY){
      const dx=this.panX*(1-Math.exp(-19*dt)),dy=this.panY*(1-Math.exp(-18*dt))
      this.aim(dx,dy)
      this.panX-=dx;this.panY-=dy
      if(Math.abs(this.panX)+Math.abs(this.panY)<.00001)this.stopSwipe()
    }
    if(axes.lookX||axes.lookY)this.aim(axes.lookX*dt*1.65,axes.lookY*dt*1.31)
    const n=Math.max(1,Math.hypot(axes.x,axes.y))
    const s=1-Math.exp(-dt*14.2)
    this.side=mix(this.side,axes.x/n,s)
    this.fwd=mix(this.fwd,-axes.y/n,s)
    if(Math.abs(this.side)<.001)this.side=0
    if(Math.abs(this.fwd)<.001)this.fwd=0
    const x0=this.x,z0=this.z
    const sx=Math.sin(this.yaw),cz=Math.cos(this.yaw),d=dt*1.712
    move(this,(this.fwd*sx+this.side*cz)*d,(-this.fwd*cz+this.side*sx)*d)
    const travelled=Math.hypot(this.x-x0,this.z-z0)
    this.travel+=travelled
    this.step-=travelled
    if(this.step<=0){this.step+=.694;onStep?.()}
    this.weight=mix(this.weight,clamp(travelled/Math.max(.0001,d),0,1),1-Math.exp(-dt*12))
    if(travelled<.00001&&this.weight<.001)this.weight=0
    this.manual=Math.max(0,this.manual-dt)
    // On the approach only, help those walking with just a keyboard look
    // down at the glass. Manual look always takes precedence.
    this.settle=Math.max(0,this.settle-dt)
    if(this.manual<=0&&this.z<2.083&&this.z>1.3&&Math.abs(diff(this.yaw,0))<1.12) {
      const i=closest(this.x),dx=centers[i]-this.x,dz=this.z-crt.depth
      if(this.fwd>.06||Math.abs(this.side)>.14)this.settle=.48
      if(Math.abs(dx)<.56&&Math.abs(this.pitch)<.64&&this.settle>0&&this.fwd>-.08) {
        const sideways=Math.abs(this.side)>.18
        const targetYaw=sideways?0:Math.atan2(dx,dz)
        const targetPitch=-Math.atan2(eye-crt.height,Math.hypot(dx,dz))-.014
        const amount=1-Math.exp(-dt*9.3*ease((2.217-this.z)/.472))
        this.pitch=mix(this.pitch,targetPitch,amount)
        this.yaw+=diff(targetYaw,this.yaw)*amount
      }
    }
  }
  apply(camera) {
    this.zoom.apply(camera)
    const cycle=this.travel*Math.PI/.694
    const gain=this.reduced?0:this.weight
    const sway=Math.sin(cycle)*.017*gain
    const lift=(Math.sin(cycle*2-.55)*.018+Math.cos(cycle)*.0029)*gain
    camera.position.set(this.x+sway*Math.cos(this.yaw),eye+lift,this.z+sway*Math.sin(this.yaw))
    camera.rotation.set(this.pitch+gain*.003*Math.sin(cycle*2),-this.yaw,-sway*.31,'YXZ')
  }
  target(aspect,camera,normalLens=false){
    const i=available(this.x,this.z,this.yaw,this.pitch,aspect)
    if(i>=0&&this.weight>.23&&this.fwd>.1&&Math.abs(centers[i]-this.x)>.25)return -1
    return i>=0&&camera&&!inFrame(i,camera,normalLens?camera.zoom:1)?-1:i
  }
}
