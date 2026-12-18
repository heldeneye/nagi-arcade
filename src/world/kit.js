import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry,
  Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// All measurements in metres. Local X points right, Y up, +Z towards the customer.
// A single builder is shared between the offline lighting pass and the browser.
const dummy = new MeshBasicMaterial()
export const PI = Math.PI, H = PI * .5, TAU = PI * 2
export const v3 = (x,y,z) => new Vector3(x,y,z)
export const style = (color, rough=.5, metal=0, extra={}) =>
  ({ color, rough, metal, ...extra })
export const oak = style(0xb59985, .42, 0, {map:'wood',kind:2})
export const walnut = {...oak,color:0x917060}
export const black = style(0x1c1716,.46)
export const rubber = style(0x191415,.66)
export const chrome = style(0xe4e2d8,.18,.94,{kind:3})
export const steel = style(0xbdb5a1,.34,.71,{kind:3})
export const bronze = style(0xbf945d,.36,.62,{kind:3})
export const iron = style(0x53453c,.42,.57,{kind:3})
export const red = style(0xb32119,.24,.03,{kind:1})
export const ivory = style(0xffebc6,.37,.02,{kind:1})
export const porcelain = style(0xeee3c9,.26)
export const enamel = color => style(color,.32,.055,{kind:1})
export const art = (map,extra={}) => style(0xffffff,.58,0,{map,...extra})
export const cell = (x,y,cols,rows,inset=.005) => [
  (x+inset)/cols,1-(y+1-inset)/rows,(1-inset*2)/cols,(1-inset*2)/rows,
]
export const paper = (i,extra={}) => art('paper',{rect:cell(i%3,Math.floor(i/3),3,3,.01),...extra})
export function random(seed) {
  return () => { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296 }
}

function place(p, obj, pos, rot) {
  if (pos) obj.position.set(...pos)
  if (rot) obj.rotation.set(...rot)
  p.add(obj)
  return obj
}
export function group(p,pos,rot) { return place(p,new Group(),pos,rot) }
export function shape(p, geo, mat, pos, rot, chart) {
  const obj = new Mesh(geo,dummy)
  obj.userData = { mat: typeof mat==='number'?style(mat):mat, chart }
  return place(p,obj,pos,rot)
}
export function box(p,mat,w,h,d,x,y,z,r=0,rot,segments=2) {
  const geo = r ? new RoundedBoxGeometry(w,h,d,segments,r) : new BoxGeometry(w,h,d)
  const chart = Math.max(w*h,h*d,w*d)>.009 ? {box:[w,h,d]} : null
  return shape(p,geo,mat,[x,y,z],rot,chart)
}
export function plane(p,mat,w,h,x,y,z,rot,density) {
  return shape(p,new PlaneGeometry(w,h),mat,[x,y,z],rot,{size:[w,h],density})
}
export function circle(p,mat,r,x,y,z,rot,n=40) {
  return shape(p,new CircleGeometry(r,n),mat,[x,y,z],rot, r>.065?{size:[r*2,r*2]}:null)
}
export function cyl(p,mat,rt,rb,len,x,y,z,rot,n=24,open=false) {
  return shape(p,new CylinderGeometry(rt,rb,len,n,len>.25?5:1,open),mat,[x,y,z],rot)
}
export function sphere(p,mat,sx,sy,sz,x,y,z,n=24) {
  const g=new SphereGeometry(1,n,Math.floor(n*.67))
  g.scale(sx,sy,sz)
  return shape(p,g,mat,[x,y,z])
}
export function ring(p,mat,r,t,x,y,z,rot,n=32,s=8) {
  return shape(p,new TorusGeometry(r,t,s,n),mat,[x,y,z],rot)
}
export function lathe(p,mat,points,x,y,z,n=36) {
  const geo = new LatheGeometry(points.map(pair=>new Vector2(...pair)),n)
  return shape(p,geo,mat,[x,y,z])
}
export function wire(p,mat,points,r=.006,n=0,radial=7,closed=false) {
  const curve = new CatmullRomCurve3(points.map(v=>v3(...v)),closed)
  return shape(p,new TubeGeometry(curve,n||points.length*4,r,radial,closed),mat)
}
export function rod(p,mat,a,b,r,n=12) {
  const d=v3(...b).sub(v3(...a)), mid=v3(...a).add(v3(...b)).multiplyScalar(.5)
  const m=cyl(p,mat,r,r,d.length(),...mid.toArray(),null,n)
  m.quaternion.setFromUnitVectors(v3(0,1,0),d.normalize())
  return m
}
export function screw(p,x,y,z,r=.005,mat=steel,rot=0) {
  cyl(p,mat,r,r,.0023,x,y,z,[H,0,0],10)
  box(p,black,r*1.47,r*.26,.0009,x,y,z+.00115,0,[0,0,rot])
}

// Regular parameterization is also a UV chart. The order of the two axes
// determines which side receives light and which way the artwork is read.
export function grid(nx,ny,fn,flip=false) {
  const positions=[], uvs=[], idx=[]
  for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
    const u=i/nx,v=j/ny, a=i+j*(nx+1), b=a+nx+1
    positions.push(...fn(u,v,i,j))
    uvs.push(u,v)
    if(i<nx && j<ny) {
      if(flip) idx.push(a,b,a+1,b,b+1,a+1)
      else idx.push(a,a+1,b,b,a+1,b+1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new Float32BufferAttribute(uvs,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// Sweep a rounded rectangle around the perimeter of a screen or a coin door.
// The profile goes from the outer edge to the inner edge, counterclockwise.
export function roundedLoop(w,h,r,k,n) {
  const corner=Math.floor(k/(n+1))%4, a=corner*H+(k%(n+1))/n*H
  return [
    (corner===0||corner===3?1:-1)*(w*.5-r)+Math.cos(a)*r,
    (corner<2?1:-1)*(h*.5-r)+Math.sin(a)*r,
  ]
}
export function trim(p,mat,profile,x,y,z,n=7) {
  const seg=(n+1)*4
  const geo=grid(seg,profile.length-1,(u,v,i,j)=>{
    const [w,h,r,d]=profile[j]
    return [...roundedLoop(w,h,r,i,n),d]
  })
  return shape(p,geo,mat,[x,y,z])
}

export function roundedCard(p,mat,w,h,r,x,y,z,rot) {
  const rec = grid(12,20,(u,v)=>{
    const y=(v-.5)*h, k=Math.max(0,Math.abs(y)-h*.5+r)
    return [(u-.5)*(w-2*r+2*Math.sqrt(Math.max(0,r*r-k*k))),y,0]
  })
  return shape(p,rec,mat,[x,y,z],rot,{size:[w,h]})
}
export function dynamic(g,name) {
  g.userData.motion=name
  return g
}
export function moveToWorld(g,local) { return g.localToWorld(v3(...local)).toArray() }
export function rectLight(list, p, center, axisU, axisV, energy, falloff=.01) {
  const c=moveToWorld(p,center)
  const delta = axis=>moveToWorld(p,axis.map((v,i)=>v+center[i])).map((v,i)=>v-c[i])
  list.push({c,u:delta(axisU),v:delta(axisV),energy,falloff})
}
