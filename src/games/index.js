import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { loadPixels,words } from './pixels.js'
import { Racer } from './racer.js'
import { Garden } from './garden.js'
import { Sea } from './sea.js'

const types=[Racer,Garden,Sea]
export const legends=[['← →','Steer','↑ ↓','Gas / Brake'],['← →','Move','Space','Jump'],['WASD','Swim','Space','Dash']]

export function buildGames(art,sound) {
  const pixels=loadPixels(art)
  return types.map((Type,i)=>new Cabinet(Type,i,pixels,sound))
}
class Cabinet {
  constructor(Type,id,art,sound){
    this.id=id;this.Type=Type;this.art=art;this.sound=sound
    const canvas=document.createElement('canvas')
    canvas.width=320;canvas.height=240
    this.ctx=canvas.getContext('2d',{alpha:false})
    this.ctx.imageSmoothingEnabled=false
    const texture=this.texture=new CanvasTexture(canvas)
    texture.colorSpace=SRGBColorSpace
    texture.magFilter=LinearFilter
    texture.minFilter=LinearMipmapLinearFilter
    texture.anisotropy=4
    this.key='nagi.best.'+id
    try{this.best=Number(localStorage.getItem(this.key)||0)}catch{this.best=0}
    this.elapsed=0;this.last=-1
    this.reset(false)
    this.draw(0)
  }
  reset(playing=true) {
    this.mode=playing?'play':'demo'
    this.match=new this.Type(this.sound)
    this.last=-1;this.elapsed=0;this.endTime=0
    if(playing)this.sound('start')
  }
  update(dt,input) {
    if(this.mode==='over'){
      this.endTime+=dt
      if(input.tap&&this.endTime>.33)this.reset()
      return
    }
    if(this.mode!=='play')return
    this.elapsed+=dt
    this.match.update(dt,input)
    if(this.match.lives<=0){
      this.mode='over'
      this.sound('over')
      this.best=Math.max(this.best,this.match.score)
      try{localStorage.setItem(this.key,String(this.best))}catch{/* Private mode */}
    }
  }
  draw(t) {
    const demo=this.mode==='demo',c=this.ctx,m=this.match
    if(demo&&t-this.last<1/20)return
    if(this.mode==='over'&&t-this.last<.16)return
    this.last=t
    this.match.draw(c,this.art,demo?t:this.elapsed,demo)
    if(demo){
      words(c,'INSERT COIN',160,207,2,Math.sin(t*3.2)>.48?'#ffe688':'#fffdef','center')
    }else{
      words(c,String(m.score).padStart(5,'0'),25,20,2)
      for(let i=0;i<m.lives;i++)this.art.sprite(c,13,287-i*19,26,16,14)
      if(this.mode==='over'){
        c.fillStyle='#140c26b8';c.fillRect(0,0,320,240)
        words(c,'GAME OVER',160,69,4,'#ffe39f','center')
        words(c,'SCORE '+m.score,160,115,2,'#fff8ed','center')
        words(c,'BEST '+this.best,160,136,2,'#ffda95','center')
        if(Math.sin(t*7)<.52)words(c,'SPACE - RETRY',160,180,2,'#fefcf9','center')
      }
    }
    this.texture.needsUpdate=true
  }
}
