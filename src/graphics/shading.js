// Textures are decoded to linear light by the GPU. Irradiance uses an
// independent square-root encoding so bright highlights survive the bake.
export const vertex=/* glsl */`
attribute vec2 lightUV;
attribute vec2 unitUV;
attribute vec3 tint;
attribute vec4 props;
uniform sampler2D illumination;
varying vec3 P,N,albedo,irr;
varying vec2 st,atlas,unit;
varying vec4 params;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  P=wp.xyz;
  N=normalize(mat3(modelMatrix)*normal);
  params=props;
  albedo=tint;
  st=uv;
  unit=unitUV;
  atlas=lightUV;
  irr=vec3(0.);
  if(lightUV.x<0.){
    vec3 t=texture2D(illumination,abs(lightUV)).rgb;
    irr=6.*t*t;
  }
  gl_Position=projectionMatrix*viewMatrix*wp;
}
`

const rain=/* glsl */`
vec3 drops(vec2 p,float t,float slide) {
  vec2 id=floor(p);
  vec2 h=vec2(hash(id),hash(id+31.9));
  vec2 q=fract(p)-.16-h*.68;
  float v=t*(.04+h.x*.076)+h.y*12.;
  float runner=step(.84,h.y)*slide;
  float shift=fract(v);
  float tail=0.;
  if(runner>.1){
    q.y=fract(p.y)-.92+.86*shift*shift;
    q.x+=sin(p.y*20.+h.y)*.009;
    tail=(1.-smoothstep(.007,.026,abs(q.x)))*smoothstep(.015,.13,q.y)*(1.-smoothstep(.15,.49,q.y));
    q.y*=.52;
  }
  float r=.016+.106*pow(h.x,2.);
  float d=length(q);
  float a=(1.-smoothstep(r*.64,r,d))*(.54+.46*sin(6.28*(v+.5*h.x)));
  return vec3(a*q/r+tail*vec2(.12,0.),a+.31*tail);
}
vec3 harbor(vec3 viewer, vec3 n, vec3 refl) {
  vec2 pane=vec2(dot(P,vec3(n.z,0.,-n.x)),P.y);
  vec3 d=drops(pane*vec2(9.,6.),time,1.)+drops(pane*vec2(29.,25.)+13.4,time*.5,0.)*.68;
  float theta=atan(-viewer.x,viewer.z);
  // Let each pane use the full width of its own view. The old angular
  // crossfade doubled up distant roofs, especially near the fan.
  float e=viewer.y*.83;
  float y=.499-sign(e)*(min(abs(e),.311)+.184*(1.-exp(-max(0.,abs(e)-.311)/.184)));
  float wake=sin(311.*y+time*1.51+theta*13.)*.00027+sin(721.*y-time*1.144)*.00016;
  vec2 sway=vec2(wake,.00027*cos(y*238.+time*1.92+theta*48.))*(1.-smoothstep(.382,.49,y));
  vec2 coord=vec2(.543+theta*.28,y)+sway-d.xy*.066;
  vec3 sky=textureLod(baseMap,coord,.08).rgb;
  #ifdef WINDOW
    if(n.x>.5) {
      vec2 leftUV=vec2(.03+.299*(3.141593+theta),y)+sway-d.xy*.066;
      sky=textureLod(west,leftUV,.071).rgb;
    }
  #endif
  float streak=hash(vec2(floor(pane.x*190.),3.));
  float path=pane.x*190.+.29*sin(pane.y*6.9+streak*18.)+.098*sin(pane.y*21.2);
  float rainLine=step(.968,streak)*(.5+.5*sin(pane.y*26.+time*4.+40.*streak));
  float bead=hash(floor(pane*151.));
  float fleck=step(.854,bead)*(1.-smoothstep(.029,.235,length(fract(pane*151.)-bead*.77)));
  float streakY=pane.y*1.462+time*.041+streak*12.;
  float runner=smoothstep(.23,.81,fract(streakY))*(1.-smoothstep(.81,.965,fract(streakY)));
  float trail=step(.948,streak)*(1.-smoothstep(.025,.274,abs(fract(path)-.5)))*runner;
  float v=clamp(dot(viewer,n),.0,1.);
  float f=.084+.45*pow(1.-v,4.);
  return sky*vec3(.942,1.662,2.474)+.014*vec3(.26,.51,.96)+refl*f+
         max(0.,d.y)*.91 + rainLine*.014 + fleck*.231 + trail*.114;
}
`

export const fragment=/* glsl */`
precision highp float;
uniform sampler2D baseMap;
uniform sampler2D scratches;
uniform sampler2D illumination;
uniform samplerCube probe;
uniform sampler2D reflection;
#ifdef WINDOW
uniform sampler2D frontGlass,sideGlass,west;
uniform mat4 frontProject,sideProject;
uniform bool liveGlass;
#endif
uniform mat4 reflector;
uniform vec3 probePos;
uniform bool capture;
uniform float time;
uniform vec3 screens[3];
varying vec3 P,N,albedo,irr;
varying vec2 st,atlas,unit;
varying vec4 params;

float hash(vec2 a) {
  vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
vec3 bump(vec3 p,vec3 n,float h){
  vec3 x=dFdx(p),y=dFdy(p);
  vec3 r1=cross(y,n),r2=cross(n,x);
  float det=dot(x,r1);
  return normalize(max(abs(det),1.e-11)*n-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));
}
// Locally project the reflection vector onto a box instead of assuming
// the reflected room is at infinity.
vec3 environment(vec3 p,vec3 r,float rough) {
  if(capture)return vec3(0.);
  vec3 extent=mix(vec3(-3.47,0.,.01),vec3(3.01,2.82,4.63),step(vec3(0.),r));
  vec3 t=(extent-p)/(r+vec3(1.e-6));
  float dist=max(.001,min(min(t.x,t.y),t.z));
  vec3 v=p+r*dist-probePos;
  return textureLod(probe,v,clamp(rough*8.4-.36,0.,6.)).rgb;
}
// Lighting from small bright sources is much sharper than the filtered
// environment. Integrate their solid angles against the specular lobe.
float highlight(vec3 delta,vec3 ray,float radius,float a2){
  float invD=inversesqrt(dot(delta,delta)+.0001);
  float angle=dot(delta,ray)*invD;
  float omega=radius*invD;
  float b=omega*omega+a2;
  float fall=b/(b+max(0.,2.-2.*angle));
  return fall*fall*omega*omega/b;
}
float stripLight(vec3 delta,vec3 ray,float halfSpan,float radius,float a2) {
  float t=dot(ray.yz,delta.yz)/max(.001,dot(ray.yz,ray.yz));
  delta.x+=clamp(t*ray.x-delta.x,-halfSpan,halfSpan);
  return highlight(delta,ray,radius,a2);
}
vec3 lamps(vec3 pos,vec3 ray,float rough){
  float a=rough*rough;
  float a2=a*a*.54;
  vec3 warm=vec3(1.,.48,.214);
  vec3 tube=vec3(1.,.811,.67);
  float side=highlight(vec3(.376,2.389,.757)-pos,ray,.144,a2)
            +highlight(vec3(-1.26,2.255,1.66)-pos,ray,.148,a2)
            +highlight(vec3(1.672,2.36,.829)-pos,ray,.144,a2);
  vec3 light=side*vec3(16.,4.32,1.27);
  light+=warm*(highlight(vec3(1.012,2.337,.796)-pos,ray,.127,a2)*27.
       +highlight(vec3(-2.652,2.267,.725)-pos,ray,.163,a2)*17.
       +highlight(vec3(1.354,2.282,3.65)-pos,ray,.183,a2)*27.
       +highlight(vec3(-2.411,2.3,3.834)-pos,ray,.211,a2)*14.
       +highlight(vec3(1.84,2.259,3.64)-pos,ray,.158,a2)*16.
       +highlight(vec3(-2.501,1.255,.305)-pos,ray,.115,a2)*25.);
  light+=tube*(stripLight(vec3(-.746,2.526,2.224)-pos,ray,.717,.049,a2)*48.
       +stripLight(vec3(1.782,2.526,2.544)-pos,ray,.578,.052,a2)*31.);
  return light;
}
vec3 tubeBounce(vec3 p,vec3 n){
  int i=clamp(int(floor((p.x+1.491)/.912)),0,2);
  vec3 delta=vec3(-1.035+.9125*float(i),1.224,.719)-p;
  delta.x+=clamp(-delta.x,-.248,.248);
  float down=clamp(-delta.y,-.19,.19);
  delta.y+=down;
  delta.z-=down*.242;
  float d2=dot(delta,delta);
  return screens[i]*min(1.,.014/(.001+d2))*max(.0,dot(n,delta)*inversesqrt(d2+.0001))*.71;
}
// Small rubber feet occupy only a couple of lightmap samples. Reconstruct
// their contact shadows analytically down to the exact foot radius.
float stoolShadow(vec2 floorPos,vec2 centre,float angle){
  vec2 d=floorPos-centre;
  float c=cos(angle),s=sin(angle);
  vec2 q=abs(mat2(c,s,-s,c)*d);
  float dist=length(vec2(max(q.x,q.y)-.19,min(q.x,q.y)));
  float foot=1.-.72*exp(-max(dist-.013,0.)*65.)-.139*exp(-max(dist-.014,0.)*16.);
  return foot*(1.-.198*exp(-dot(d,d)*12.9));
}
${rain}

void main(){
  int k=int(params.z+.5);
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  vec3 view=normalize(cameraPosition-P);
  float rough=params.x,metal=params.y,emit=params.w;
  vec3 lighting=irr;
  if(atlas.x>=0.){
    vec3 t=texture2D(illumination,atlas).rgb;
    lighting=t*t*6.;
  }
  vec3 base=albedo;
  #ifdef HAS_BASE
    vec4 raw=texture2D(baseMap,st);
    if(k==11&&raw.a<.46)discard;
    base*=raw.rgb;
  #endif
  #ifdef WINDOW
    vec3 reflected=environment(P,reflect(-view,n),.21);
    if(liveGlass&&!capture){
      if(n.z>.5){
        vec4 p=frontProject*vec4(P,1.);
        reflected=texture2D(frontGlass,p.xy/p.w*.5+.5).rgb;
      }else{
        vec4 p=sideProject*vec4(P,1.);
        reflected=texture2D(sideGlass,p.xy/p.w*.5+.5).rgb;
      }
    }
    gl_FragColor=vec4(harbor(view,n,reflected),gl_FragCoord.w);
    return;
  #endif
  vec2 grainUV=vec2(P.x+P.z*.822,P.y+P.z*.567-P.x*.23);
  vec3 sc=texture2D(scratches,grainUV*1.32).rgb;
  float grain=sc.g-.842;
  float luma=dot(base,vec3(.26,.64,.1));
  float relief=.00012*grain;
  if(k!=7&&P.z<1.32&&P.y>.65&&P.y<1.62&&P.x>-1.511&&P.x<1.299){
    lighting+=tubeBounce(P,n);
  }
  // Grime and chips are concentrated on the edges most often touched.
  if(k==1||k==13||k==3){
    float edge=k==13?1.:0.;
    float w=texture2D(scratches,grainUV*.571+vec2(.221,.443)).b;
    float loss=(1.-smoothstep(.34,.537+edge*.196,w))*.934;
    float dust=(1.-smoothstep(.31,.642,sc.b))*.59;
    base*=clamp(.98+grain*.92,.43,1.1);
    vec3 worn=mix(vec3(.042,.032,.024),vec3(.163,.075,.027),smoothstep(.017,.085,luma+metal*.06));
    base=mix(base,worn*(.24+sc.g),loss*.8+dust*.23);
    relief+=.00056*grain-.00053*loss;
    rough=clamp(rough+loss*.319+dust*.17-grain*.35,.11,.89);
    if(k==3)relief*=metal>.88?.038:.088;
    if(k==13){
      float scuff=texture2D(scratches,grainUV*4.321).b;
      float chip=1.-smoothstep(.435,.742,scuff);
      base=mix(base,vec3(.146,.064,.028),chip*.936);
      relief-=chip*.00074;
      rough=clamp(rough-.081+chip*.32,.145,.789);
    }
  }
  if(k==2||k==8){relief+=luma*(k==2?.00155:.00081);rough+=grain*.19;}
  if(k==4){base*=.986+grain*.268;relief*=.43;}
  if(k==5){relief+=.000622*luma+.00035*grain;rough+=grain*.32;}
  if(k==11){
    base*=.86+unit.y*.35+grain*.44;
    vec3 L=P-vec3(-2.501,1.255,.305);
    lighting+=vec3(.348,.489,.274)+vec3(.365,.164,.039)/(.04+dot(L,L));
    relief+=luma*.00113;
  }
  if(k==14){
    float rib=sin(P.x*749.);
    base*=.918+.082*rib;
    relief+=.00055*rib;
  }
  if(k==16) {
    float pleat=cos(unit.x*125.663706);
    float edge=min(unit.y,1.-unit.y);
    float weave=.977+.023*cos(unit.x*2538.);
    base*=weave*(.847-.136*pleat+grain*.52);
    emit*=.26+.89*sin(3.14159*unit.y);
    emit*=.54+.46*smoothstep(.009,.024,edge);
    lighting=vec3(.14,.094,.048);
  }
  if(k==10){
    vec2 joint=abs(fract(st*8.)-.5);
    float grout=smoothstep(.467,.502,max(joint.x,joint.y));
    relief+=luma*.00087-grout*.00106+grain*.00113;
    rough=clamp(.226+grain*.76+.15*grout+hash(floor(st*8.))*.117,.14,.61);
    base*=.94+grain*.54;
    lighting*=stoolShadow(P.xz,vec2(-1.007,1.387),.81)*
      stoolShadow(P.xz,vec2(-.148,1.334),.47)*
      stoolShadow(P.xz,vec2(.845,1.342),.92);
  }
  if(k==6){
    vec2 q=abs(2.*unit-1.);
    emit*=1.172-.318*q.x*q.x-.37*pow(q.y,3.);
    lighting*=.046;
    base=mix(base,vec3(.89,.54,.246),.016);
  }
  if(k==12){
    float rib=abs(fract(unit.y*32.)-.5);
    float shade=1.024-.657*(1.-smoothstep(.028,.173,rib));
    shade*=.926+.074*sin(6.283*unit.y*32.);
    shade-=.19*pow(abs(cos(unit.x*12.566)),264.);
    float v=1.-abs(unit.y*2.-1.);
    base*=shade*(.81+grain*.879);
    base+=vec3(.03,.018,.004)*pow(v,1.96);
    emit*=.2+v*.94;
    lighting=vec3(.01);
  }
  if(k==7){
    // Black level, scanlines, aperture grille and an edge falloff on glass.
    vec2 px=st*vec2(320.,240.);
    float scan=1.-smoothstep(.36,.98,fwidth(px.y));
    float rgb=1.-smoothstep(.21,.72,fwidth(px.x));
    vec2 q=st*2.-1.;
    vec3 phosphor=1.+.178*rgb*cos(6.28318*px.x+vec3(0.,2.094,4.189));
    float edge=smoothstep(.914,1.013,max(abs(q.x),abs(q.y)));
    base*=phosphor*(1.+scan*.291*sin(6.28318*px.y))*(1.02-.256*dot(q*q,q*q))*(1.-.68*edge);
    base+=vec3(.006,.009,.014)+grain*.008;
    lighting=vec3(.01);
    emit*=1.+.005*sin(time*48.+px.y*.141);
    relief=.000021*grain;
  }
  n=bump(P,n,relief);
  vec3 r=reflect(-view,n);
  float nv=clamp(dot(n,view),0.,1.);
  vec3 spec=environment(P,r,rough);
  if(k==15){
    float dust=1.-smoothstep(.51,.823,sc.b);
    gl_FragColor=vec4(spec+vec3(dust*.328),.115+.472*pow(1.-nv,4.));
    return;
  }
  float amount=clamp(dot(lighting,vec3(.52,.83,.4))+.18,.16,1.14);
  if(k==7||k==6||k==4)amount=.836;
  if(k==10&&!capture){
    vec4 coord=reflector*vec4(P,1.);
    vec2 projected=coord.xy/coord.w*.5+.5;
    projected+=clamp(n.xz*.145,vec2(-.054),vec2(.054));
    spec=textureLod(reflection,projected,clamp(rough*8.7-1.44,0.,4.3)).rgb;
    amount=2.333;
    vec3 lowerLight=vec3(2.208,.462,1.386)-P;
    spec+=vec3(2.94,1.494,.557)*stripLight(lowerLight.zyx,r.zyx,.207,.076,.013);
    vec3 sill=vec3(2.212,.263,1.386)-P;
    spec+=vec3(5.74,3.14,.985)*stripLight(sill.zyx,r.zyx,.294,.075,.022);
  }
  if(k==3&&metal>.88){
    // Highly polished steel retains the deep darks between bright highlights.
    spec*=.222+smoothstep(.093,.61,max(max(spec.r,spec.g),spec.b))*1.13;
    amount=1.21;
    spec+=vec3(.324,.597,1.21)*highlight(vec3(-3.24,1.54,1.91)-P,r,.451,.009);
    // Long reflection of the narrow lamp in the drinks display.
    vec3 light=vec3(2.21,1.403,1.416)-P;
    light.y+=clamp(dot(light.xz,r.xz)*r.y/max(.001,dot(r.xz,r.xz))-light.y,-.411,.403);
    spec+=vec3(1.58,1.15,.893)*highlight(light,r,.126,.0068);
  }
  if(rough<.58&&k!=7&&k!=6){
    spec+=lamps(P,r,rough)*(1.-smoothstep(.38,.58,rough));
  }
  if(k==5||k==13)amount=max(amount,1.24);
  vec3 f0=mix(vec3(k==10?.061:k==7?.047:.039),base,metal);
  vec3 fresnel=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  vec3 diffuse=base*lighting*(1.-metal*.895);
  vec3 color=diffuse+base*emit+spec*fresnel*amount;
  gl_FragColor=vec4(max(vec3(.0001),color),gl_FragCoord.w);
}
`
