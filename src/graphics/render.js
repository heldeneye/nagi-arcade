import {
  AdditiveBlending, Color, CubeCamera, DoubleSide, FrontSide, HalfFloatType, UnsignedByteType, LinearMipmapLinearFilter,
  Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial,
  Vector2, Vector3, WebGLCubeRenderTarget, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import {vertex,fragment} from './shading.js'
import {batchWorld} from './mesh.js'
import {createWorld} from '../world/room.js'
import {glazing,floorRegion} from './glazing.js'
import {resizeFov} from '../walk.js'

const screenVertex=/* glsl */`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const blur=/* glsl */`
uniform sampler2D image;
uniform vec2 stepSize;
uniform float first;
varying vec2 v;
void main(){
  vec2 k=stepSize;
  vec3 a=texture2D(image,v).rgb*4.;
  a+=texture2D(image,v+k).rgb;
  a+=texture2D(image,v-k).rgb;
  a+=texture2D(image,v+k*vec2(-1.,1.)).rgb;
  a+=texture2D(image,v+k*vec2(1.,-1.)).rgb;
  a*=.125;
  float val=max(max(a.r,a.g),a.b);
  if(first>.5)a*=smoothstep(.52,1.43,val);
  gl_FragColor=vec4(a,1.);
}
`
// A gentle shoulder for illuminated signage, lift in the deep browns,
// small-scale film grain and mild lateral aberration near the corners.
const film=/* glsl */`
uniform sampler2D image,nearBlur,farBlur,wideBlur;
uniform float time,exposure,focus,aperture;
uniform vec2 texel;
varying vec2 v;
float grain(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.11369,.13787,.15137));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
vec3 curve(vec3 x){
  vec3 a=x*(1.75*x+.197);
  vec3 b=x*(1.861*x+.54)+.161;
  return clamp(a/b,0.,1.);
}
void main(){
  vec2 q=v-.5;
  float rr=dot(q,q);
  vec2 uv=v-q*rr*.021;
  vec2 drift=texel*q*rr*2.45;
  vec4 center=texture2D(image,uv);
  vec3 c=vec3(texture2D(image,uv+drift).r,center.g,texture2D(image,uv-drift).b);
  // The previous pass stores reciprocal view depth in alpha, so the circle of
  // confusion follows a thin lens. Bound the blur to keep signs readable.
  float lens=clamp(abs(focus-center.a)*aperture-.17,0.,1.92);
  if(lens>.09) {
    vec3 b=vec3(0.);
    vec2 rad=texel*lens;
    for(int j=0;j<4;j++){
      float a=1.5707963*float(j)+.39;
      b+=texture2D(image,uv+vec2(cos(a),sin(a))*rad).rgb;
    }
    c=mix(c,b*.25,.654);
  }
  vec3 bloom=.085*texture2D(nearBlur,uv).rgb+.091*texture2D(farBlur,uv).rgb+.118*texture2D(wideBlur,uv).rgb;
  c+=bloom*vec3(1.11,.938,.841);
  c*=exposure*(1.068-.947*rr);
  c=curve(c);
  c=mix(vec3(dot(c,vec3(.25,.65,.10))),c,.966);
  c=pow(c,vec3(.456));
  c=c*vec3(1.028,1.013,.984)+vec3(.007,.005,.003);
  c+=vec3(.021,.017,.014)*pow(1.-c,vec3(3.));
  vec2 p=gl_FragCoord.xy+mod(floor(time*23.),151.)*vec2(12.37,29.86);
  float n=grain(p)+grain(-p*1.309)-1.;
  c+=n*.032;
  gl_FragColor=vec4(c,1.);
}
`

function screenPass(fragmentShader,uniforms) {
  return new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms,vertexShader:screenVertex,fragmentShader,depthTest:false,depthWrite:false,
  }))
}
const u=value=>({value})
export function createRenderer(canvas,art,games) {
  const renderer=new WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:false})
  renderer.autoClear=true
  renderer.info.autoReset=false
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const type=hdr?HalfFloatType:UnsignedByteType
  const tex=(w,h,opt={})=>new WebGLRenderTarget(w,h,{type,...opt})
  const probeTarget=new WebGLCubeRenderTarget(384,{type,generateMipmaps:true,minFilter:LinearMipmapLinearFilter})
  const mirror=tex(512,320,{generateMipmaps:true,minFilter:LinearMipmapLinearFilter})
  const scene=new Scene(),camera=new PerspectiveCamera(46,1,.025,28)
  const small=matchMedia('(pointer:coarse)').matches
  const windows=glazing(renderer,camera,type,small)
  camera.rotation.order='YXZ'
  scene.background=new Color(0x472f28)
  const cube=new CubeCamera(.024,12,probeTarget)
  cube.position.set(-.13,1.13,1.74)
  const mirrorCam=new PerspectiveCamera()
  // A tiny, infrequent downsample estimates what each curved tube radiates
  // into the nearby moulding and deck without a GPU readback.
  const meter=document.createElement('canvas')
  meter.width=24;meter.height=6
  const photometer=meter.getContext('2d',{willReadFrequently:true})
  const glow=games.map(()=>new Vector3())
  const sample=new Vector3()
  let measured=-1
  function measureLight(time){
    if(time-measured<.1)return
    for(let i=0;i<games.length;i++)photometer.drawImage(games[i].texture.image,i*8,0,8,6)
    const pixels=photometer.getImageData(0,0,24,6).data
    for(let i=0;i<games.length;i++){
      sample.set(0,0,0)
      for(let y=0;y<6;y++)for(let x=0;x<8;x++){
        const j=(y*24+i*8+x)*4
        sample.x+=pixels[j]*pixels[j];sample.y+=pixels[j+1]*pixels[j+1];sample.z+=pixels[j+2]*pixels[j+2]
      }
      glow[i].lerp(sample.multiplyScalar(1/(48*255*255)),measured<0?1:.53)
    }
    measured=time
  }
  const uniforms={
    illumination:u(art.indirect),scratches:u(art.paint),probe:u(null),
    probePos:u(cube.position),capture:u(true),time:u(0),
    reflector:u(new Matrix4()),reflection:u(null),screens:u(glow),
  }
  const {world}=createWorld()
  const {materials,motion,cull}=batchWorld(world,scene,(map,double)=>{
    const tex=map.startsWith('game')?games[Number(map[4])].texture:art[map]
    const material=new ShaderMaterial({
      name:map||'Mouldings',vertexShader:vertex,fragmentShader:fragment,
      uniforms:{...uniforms,...(map==='harbor'?{...windows.uniforms,west:u(art.west)}:{}),baseMap:u(tex||art.paint)},
      defines:{...(tex?{HAS_BASE:1}:{}),...(map==='harbor'?{WINDOW:1}:{})},
      ...(map==='glazing'?{transparent:true,blending:AdditiveBlending,depthWrite:false}:{}),
      side:double?DoubleSide:FrontSide,
    })
    return material
  })
  const floor=materials.get('floor')
  const ortho=new OrthographicCamera(-1,1,1,-1,0,1)
  const color=tex(1,1,{samples:small?0:4})
  const bloom=[4,8,16,32].map(()=>tex(1,1,{depthBuffer:false}))
  const blurU={image:u(null),stepSize:u(new Vector2()),first:u(1)}
  const blurQuad=screenPass(blur,blurU)
  const finish={image:u(color.texture),nearBlur:u(bloom[0].texture),farBlur:u(bloom[2].texture),
    wideBlur:u(bloom[3].texture),time:uniforms.time,exposure:u(.713),texel:u(new Vector2()),
    focus:u(.312),aperture:u(small?2.57:4.54)}
  const lastQuad=screenPass(film,finish)
  let w,h,scale=1,frame=0,lastMirror=-1
  let active=-1
  let probeReady=false
  function resize(width=canvas.clientWidth,height=canvas.clientHeight) {
    w=Math.max(1,width);h=Math.max(1,height)
    const limit=small?1050000:2073600
    const pixelRatio=Math.min(devicePixelRatio,Math.sqrt(limit/(w*h)),2)*scale
    const rw=Math.max(2,Math.floor(w*pixelRatio)),rh=Math.max(2,Math.floor(h*pixelRatio))
    renderer.setSize(rw,rh,false)
    camera.aspect=w/h
    camera.fov=resizeFov(camera,active)
    camera.updateProjectionMatrix()
    color.setSize(rw,rh)
    mirror.setSize(Math.ceil(rw*.412),Math.ceil(rh*.412))
    windows.resize(rw,rh)
    bloom.forEach((target,i)=>target.setSize(Math.ceil(rw/(4<<i)),Math.ceil(rh/(4<<i))))
    finish.texel.value.set(1/rw,1/rh)
    lastMirror=-1
  }
  function probe() {
    cull()
    uniforms.capture.value=true
    uniforms.probe.value=null
    uniforms.reflection.value=null
    cube.update(renderer,scene)
    uniforms.probe.value=probeTarget.texture
    uniforms.capture.value=false
    uniforms.reflection.value=mirror.texture
    probeReady=true
  }
  function drawRoom(eye){
    cull(eye)
    renderer.render(scene,eye)
  }
  function reflect(){
    windows.uniforms.liveGlass.value=false
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix)
    mirrorCam.position.copy(camera.position)
    mirrorCam.position.y*=-1
    mirrorCam.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ')
    mirrorCam.updateMatrixWorld()
    uniforms.reflector.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
    if(floorRegion(mirror,mirrorCam,uniforms.reflector.value)){
      floor.visible=false
      uniforms.reflection.value=null
      renderer.setRenderTarget(mirror)
      drawRoom(mirrorCam)
      floor.visible=true
      uniforms.reflection.value=mirror.texture
    }
    windows.draw(materials.get('harbor'),drawRoom)
  }
  let lastClock=-1
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  function updateMotion(time,playing,controls) {
    motion.fan.rotation.z=reduce.matches?0:-time*8.21
    const seconds=Date.now()/1000
    if(Math.floor(seconds)!==lastClock){
      const d=new Date()
      lastClock=Math.floor(seconds)
      motion.second.rotation.z=-d.getSeconds()*Math.PI/30
      motion.minute.rotation.z=-(d.getMinutes()+d.getSeconds()/60)*Math.PI/30
      motion.hour.rotation.z=-(d.getHours()+d.getMinutes()/60)*Math.PI/6
    }
    for(let i=0;i<3;i++){
      const stick=motion['stick'+i],on=i===playing
      const dx=on?controls.x:0,dy=on?controls.y:0
      stick.rotation.z+=(-dx*.254-stick.rotation.z)*.33
      stick.rotation.x+=(.188+dy*.207-stick.rotation.x)*.33
      for(let j=0;j<3;j++){
        const b=motion['button'+i+j],rest=b.userData.rest
        const pushed=on&&(j===0?controls.action:j===1?dy<0:dy>0)
        b.position.y+=(rest.y-(pushed?.006:0)-b.position.y)*.44
      }
    }
  }
  let previous=new Matrix4()
  let previousZoom=1
  const dir=new Vector3()
  function autofocus(){
    camera.getWorldDirection(dir)
    const pos=camera.position
    let dist=5
    if(dir.z<-.06){
      const d=(pos.z-.739)/-dir.z
      const x=pos.x+d*dir.x, y=pos.y+d*dir.y
      if(d>0&&x>-1.54&&x<1.307&&y>.04&&y<1.931)dist=d
      else dist=pos.z/-dir.z
    }
    if(dir.z>.06)dist=Math.min(dist,(4.289-pos.z)/dir.z)
    if(dir.y<-.08)dist=Math.min(dist,pos.y/-dir.y)
    if(dir.y>.08)dist=Math.min(dist,(2.75-pos.y)/dir.y)
    if(dir.x>.08)dist=Math.min(dist,(2.99-pos.x)/dir.x)
    if(dir.x<-.08)dist=Math.min(dist,(-3.432-pos.x)/dir.x)
    const value=1/Math.max(dist,.48)
    finish.focus.value+=(value-finish.focus.value)*(frame===0?1:.114)
  }
  function draw(time,playing,controls) {
    if(active!==playing){
      active=playing
      if(active<0){
        camera.fov=resizeFov(camera,active)
        camera.updateProjectionMatrix()
        lastMirror=-1
      }
    }
    uniforms.time.value=time
    measureLight(time)
    updateMotion(time,playing,controls)
    renderer.info.reset()
    if(!probeReady)probe()
    camera.updateMatrixWorld()
    autofocus()
    if(lastMirror<0||previousZoom!==camera.zoom||!previous.equals(camera.matrixWorld)||time-lastMirror>.22){
      reflect()
      lastMirror=time
      previousZoom=camera.zoom
      previous.copy(camera.matrixWorld)
    }
    renderer.setRenderTarget(color);drawRoom(camera)
    let source=color
    for(let i=0;i<bloom.length;i++) {
      blurU.image.value=source.texture
      blurU.stepSize.value.set(1.2/source.width,1.2/source.height)
      blurU.first.value=i===0?1:0
      renderer.setRenderTarget(bloom[i]);renderer.render(blurQuad,ortho)
      source=bloom[i]
    }
    renderer.setRenderTarget(null);renderer.render(lastQuad,ortho)
    frame++
  }
  resize()
  return {camera,resize,draw,renderer,probe,finish,
    get scale(){return scale},
    setScale(value){scale=value;resize(w,h)},
  }
}
