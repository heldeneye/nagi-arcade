import {words} from './pixels.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const horizon=115

export class Racer {
  constructor(sfx){
    this.sfx=sfx
    this.car=0;this.speed=0;this.distance=0;this.steering=0
    this.traffic=[];this.next=1.12;this.score=0;this.passed=0;this.lives=3
    this.hurt=0;this.offroad=0;this.stamp=0
  }
  update(dt,input) {
    const target=input.y>0?.39:(input.action||input.y<0?1.47:1)
    this.speed+=(target-this.speed)*(1-Math.exp(-dt*1.87))
    this.distance+=this.speed*dt
    this.steering+=(input.x-this.steering)*(1-Math.exp(-dt*12))
    this.car=clamp(this.car+dt*(this.steering*1.91-Math.sin(this.distance*.496)*.141*this.speed),-.96,.96)
    if(Math.abs(this.car)>.842){
      this.speed=Math.max(.28,this.speed-dt*1.18)
      this.offroad+=dt
      if(this.offroad>.77&&!this.hurt){this.crash();this.car*=.75}
    }else this.offroad=0
    this.next-=dt*this.speed
    if(this.next<=0){
      const lane=this.distance<2?0:Math.floor(Math.random()*3)-1
      this.traffic.push({lane:lane*.59,z:1,kind:Math.random()>.5?1:2,hit:false})
      this.next=Math.max(.68,1.61-this.distance*.016)+Math.random()*.54
    }
    this.hurt=Math.max(0,this.hurt-dt)
    this.stamp=Math.max(0,this.stamp-dt)
    for(const o of this.traffic){
      o.z-=dt*Math.max(.158,this.speed*.411)
      if(o.z<.103&&o.z>-.05&&Math.abs(o.lane-this.car)<.312&&!o.hit&&!this.hurt){
        o.hit=true;this.crash()
      }
      if(o.z<-.06&&!o.hit){o.hit=true;this.passed++;this.stamp=.48;this.sfx('take')}
    }
    this.traffic=this.traffic.filter(o=>o.z>-.139)
    this.score=Math.floor(this.distance*12)+this.passed*80
  }
  crash(){
    this.lives--;this.speed=.24;this.hurt=1.58;this.offroad=0
    this.sfx('hit')
  }
  draw(c,art,t,demo) {
    const d=demo?t*.574+3.25:this.distance
    const car=demo?Math.sin(d*1.21)*.109:this.car
    const bend=Math.sin(d*.496)*56+Math.sin(d*.77+1.6)*21
    const center=a=>160+bend*(1-a)**2-car*82*a
    const half=a=>5+a*186
    art.background(c,0,-bend*.152,169)
    // Inverse-depth road. Each strip uses the corresponding slice of the
    // asphalt atlas, with lane markers and the verge attached in world space.
    const stamp=(x,y,w,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),y,Math.ceil(w),1)}
    const tile=art.track,size=tile.width*.5
    c.fillStyle='#976391'
    for(let y=horizon;y<240;y++){
      const a=(y-horizon)/125,mid=center(a),w=half(a)
      const p=1/(a+.064)+d*3.35
      const band=Math.floor(p*2)%2,dash=Math.floor(p*1.1)%2
      if(mid-w<320&&mid-w>0) {
        const verge=Math.ceil(mid-w)
        c.drawImage(tile,2,Math.floor((y*1.35+d*47)%177)+2,size-6,1,verge-230,y,232,1)
        stamp(mid-w*1.25,y,w*.25,band?'#796267':'#70475f')
      }
      if(y>=166&&mid+w<320)c.drawImage(tile,size+2,(y-166)*2+47,size-5,1,0,y,320,1)
      stamp(mid-w*1.06,y,w*2.12,band?'#ca4557':'#ffded5')
      const strip=size+4+Math.floor(178-(p*28)%178)
      c.drawImage(tile,2,strip,size-4,1,Math.round(mid-w),y,Math.ceil(w*2),1)
      stamp(mid-w,y,w*2,band?'#784d9371':'#725aa766')
      for(const s of [-1,1]){
        stamp(mid+s*w*.947,y,w*.021,'#ffeeca')
        if(dash)stamp(mid+s*w*.315,y,w*.02,'#fff8e8')
      }
    }
    // Space the upright details by distance instead of by screen pixels.
    for(let j=13;j>=0;j--){
      const a=1/((j+1-(d*.92%1))*1.22+.78)
      const y=horizon+125*a,x=center(a),w=half(a)
      art.sprite(c,3,x-w*1.545,y-69*a,83*a+2,154*a+2)
    }
    for(let j=18;j>=0;j--){
      const a=1/((j+1-(d*5.86%1))*.566+.83)
      const y=horizon+125*a,x=center(a),w=half(a)
      for(const s of [-1,1]){
        c.fillStyle='#3f3664'
        c.fillRect(Math.round(x+s*w*1.154),Math.round(y-26*a),Math.ceil(4*a),Math.ceil(26*a))
        c.fillStyle='#ffeeb9'
        c.fillRect(Math.round(x+s*w*1.154),Math.round(y-26*a),Math.ceil(2*a),Math.ceil(23*a))
      }
    }
    for(const s of [-1,1])for(let j=0;j<104;j++){
      const a=j/103
      c.fillStyle='#beaacc'
      const y=Math.floor(horizon+a*101)
      const x=Math.round(center(a)+s*half(a)*1.15)
      c.fillRect(x,y+1,3,1+a*5)
      c.fillStyle='#ffe8c7'
      c.fillRect(x,y,3,1+a*2)
    }
    for(let j=this.traffic.length-1;j>=0;j--){
      const o=this.traffic[j],a=.717/(1+o.z*5.02)-o.z*.092
      if(a<0||a>1.7)continue
      art.sprite(c,o.kind,center(a)+half(a)*o.lane,horizon+100*a,65*a,45*a)
    }
    const px=center(.72)+half(.72)*car
    if(!this.hurt||Math.floor(this.hurt*12)%2===0){
      c.fillStyle='#281633';c.fillRect(Math.round(px-26),201,54,4)
      art.sprite(c,0,px,184,55,40)
    }
    if(!demo){
      if(this.offroad)words(c,'!',160,91,3,'#ffb3a4','center')
      if(this.stamp)words(c,'+80',px,126+Math.floor(30*this.stamp),2,'#fff18a','center')
      words(c,Math.round(this.speed*138)+' KM/H',160,213,1,'#fff6b1','center')
    }
  }
}
