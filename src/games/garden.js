// A side-scrolling runner. Jump buffering makes the next jump possible a
// fraction before landing, and letting go allows low, precise hops.
export class Garden {
  constructor(sfx) {
    this.sfx=sfx;this.lives=3;this.score=0;this.hurt=0;this.t=0
    this.x=68;this.y=185;this.vy=0;this.buffer=0
    this.scroll=0;this.next=95;this.things=[];this.chain=0;this.pattern=0
  }
  update(dt,input){
    this.t+=dt;this.hurt=Math.max(0,this.hurt-dt)
    const speed=Math.min(176,94+this.t*1.25)
    this.scroll+=speed*dt
    this.x=Math.max(32,Math.min(262,this.x+input.x*dt*119))
    this.buffer=input.tap?.13:Math.max(0,this.buffer-dt)
    if(this.buffer>0&&this.y>=185){
      this.vy=-363;this.buffer=0;this.sfx('jump')
    }
    this.vy+=dt*((input.action||input.y<0||this.vy>0)?874:1340)
    this.y+=this.vy*dt
    if(this.y>=185){this.y=185;this.vy=0}
    this.next-=dt*speed
    if(this.next<=0){
      const kind=this.pattern++%5
      if(kind===0||kind===3) {
        for(let j=0;j<3;j++)this.things.push({x:338+j*31,y:175-Math.sin(Math.PI*j/2)*34,type:7})
      } else {
        const low=kind!==2
        this.things.push({x:346,y:low?179:116,type:12})
        this.things.push({x:348,y:low?107:180,type:7})
      }
      this.next=164+Math.random()*46
    }
    for(const a of this.things){
      a.x-=speed*dt
      const dy=Math.abs(this.y-a.y),dx=Math.abs(this.x-a.x)
      if(a.type===7&&dx<23&&dy<23){
        a.hit=true;this.chain++;this.sfx('take')
      }
      if(a.type===12&&dx<22&&dy<17&&!this.hurt){
        a.hit=true;this.lives--;this.hurt=1.46;this.sfx('hit')
      }
    }
    this.things=this.things.filter(a=>a.x>-25&&!a.hit)
    this.score=this.chain*50+Math.floor(this.scroll/14)
  }
  draw(c,art,t,demo){
    art.background(c,1,-14*Math.sin(t*.153))
    for(let j=0;j<16;j++){
      const x=(j*41+Math.sin(t*.692+j)*18+18)%329,y=(j*59+t*(13+j*.62))%234
      c.fillStyle=j%2?'#fff2fa':'#ffb2cb'
      c.fillRect(Math.round(x),Math.round(y),2+j%3,2)
    }
    if(demo) {
      art.sprite(c,5,161+13*Math.sin(t*1.68),120+Math.cos(t*2)*11,98,72)
      return
    }
    for(let j=0;j<7;j++)art.sprite(c,15,j*62+20-(this.scroll%62),224,73,52)
    for(const a of this.things) {
      const bird=a.type===12
      art.sprite(c,a.type,a.x,a.y+Math.sin(t*6+a.x*.01)*2,bird?30:18,bird?24:18)
    }
    if(!this.hurt||Math.floor(this.hurt*13)%2===0) {
      const sprite=this.y<184?5:Math.floor(this.t*10)%2?4:6
      art.sprite(c,sprite,this.x,this.y,36,sprite===6?25:29)
    }
  }
}
