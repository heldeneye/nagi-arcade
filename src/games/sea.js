import {words} from './pixels.js'

export class Sea {
  constructor(sfx) {
    this.sfx=sfx;this.t=0;this.next=.91;this.hurt=0;this.dash=0;this.cool=0
    this.lives=3;this.score=0;this.pearls=0;this.things=[{x:244,y:119,type:11,phase:0}]
    this.x=85;this.y=120;this.vx=0;this.vy=0;this.order=0
  }
  update(dt,input) {
    this.t+=dt
    for(const key of ['hurt','cool','dash'])this[key]=Math.max(0,this[key]-dt)
    if(input.tap&&this.cool===0){this.cool=1.55;this.dash=.51;this.sfx('jump')}
    const speed=this.dash?213:132
    this.vx+=(input.x*speed-this.vx)*(1-Math.exp(-dt*14))
    this.vy+=(input.y*speed-this.vy)*(1-Math.exp(-dt*14))
    this.x=Math.min(295,Math.max(24,this.x+dt*this.vx))
    this.y=Math.min(207,Math.max(39,this.y+dt*this.vy))
    this.next-=dt
    if(this.next<0){
      const type=[9,11,10,9,11,9,10,11][this.order++%8]
      this.things.push({x:342,y:50+Math.random()*140,type,phase:Math.random()*6})
      this.next=Math.max(.415,.946-this.t*.009)
    }
    for(const o of this.things){
      o.x-=dt*(Math.min(133,57+this.t*1.05)+(o.type===9?14:0))
      const y=o.y+Math.sin(o.phase+this.t*2)*(o.type===10?29:5)
      if((this.x-o.x)**2+(this.y-y)**2<(o.type===11?24:21)**2){
        if(o.type===11||this.dash){
          this.pearls+=o.type===11?2:1
          this.sfx('take');o.hit=true
        }else if(!this.hurt){
          this.lives--;this.hurt=1.5;this.sfx('hit');o.hit=true
        }
      }
    }
    this.things=this.things.filter(o=>!o.hit&&o.x>-23)
    this.score=Math.floor(this.t*9)+this.pearls*50
  }
  draw(c,art,t,demo) {
    art.background(c,2,Math.sin(t*.5)*9)
    for(let j=0;j<17;j++){
      const x=(j*51+18+Math.sin(j+t)*6)%315,y=239-((j*71+(j%6+5)*t)%238)
      c.strokeStyle='rgba(164,244,255,.55)'
      c.beginPath();c.arc(x,y,1+j%4,0,Math.PI*2);c.stroke()
    }
    if(demo) {
      for(let j=0;j<7;j++){
        const x=(j*112+t*(17+j*2))%410-40
        art.sprite(c,8,x,68+j*17+12*Math.sin(t*1.6+j),32+j%3*9,24+j%3*8)
      }
      return
    }
    for(const o of this.things) {
      const y=o.y+Math.sin(o.phase+this.t*2)*(o.type===10?29:5)
      art.sprite(c,o.type,o.x,y,28,26,o.type===9)
    }
    if(!this.hurt||Math.floor(this.hurt*12)%2===0) {
      if(this.dash) {
        c.strokeStyle='#ffffaa';c.lineWidth=2
        c.beginPath();c.arc(this.x,this.y,24,0,Math.PI*2);c.stroke();c.lineWidth=1
      }
      art.sprite(c,8,this.x,this.y+Math.sin(t*8)*1.3,35,29,this.vx<0)
    }
    words(c,this.cool?'...':'BOOST',160,214,1,'#ffff86','center')
  }
}
