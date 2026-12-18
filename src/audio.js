import {clamp} from './walk.js'

const notes=[
  [64,67,71,74,76,74,71,67,69,72,76,79,78,74,71,67],
  [72,76,79,84,83,79,76,74,72,0,67,69,72,71,69,67],
  [62,65,69,74,72,69,65,0,60,64,67,72,74,76,69,0],
]
const chords=[[40,36,33,38],[36,41,43,36],[38,33,34,36]]
const hz=midi=>440*2**((midi-69)/12)
const rand=(a,b)=>a+Math.random()*(b-a)
const level=.43

// Nothing is fetched or played on load. First user gesture starts a quiet
// stereo soundscape and is also used to resume suspended Web Audio contexts.
export class Sound {
  constructor(enabled=true) {
    this.enabled=enabled
    this.ctx=null;this.track=-1;this.lastStep=-1
    this.effect=this.effect.bind(this)
  }
  unlock() {
    if(!this.enabled)return
    if(!this.ctx){
      const Context=window.AudioContext||window.webkitAudioContext
      if(!Context)return
      this.ctx=new Context()
      this.out=this.ctx.createGain()
      this.out.gain.value=level
      this.out.connect(this.ctx.destination)
      const noise=this.ctx.createBuffer(2,this.ctx.sampleRate*4,this.ctx.sampleRate)
      for(let ch=0;ch<2;ch++) {
        const data=noise.getChannelData(ch)
        for(let j=0;j<data.length;j++)data[j]=rand(-1,1)
      }
      this.noise=noise
      this.rain=this.bed('bandpass',2620,.21,.045)
      this.hum=this.bed('lowpass',228,.25,.083)
      for(const frequency of [60.1,120.08,237.8]){
        const o=this.ctx.createOscillator()
        o.frequency.value=frequency
        const g=this.ctx.createGain()
        g.gain.value=frequency<80?.022:.008
        o.connect(g).connect(this.out)
        o.start()
      }
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  bed(type,hz,q,volume) {
    const src=this.ctx.createBufferSource(),filter=this.ctx.createBiquadFilter()
    const pan=this.ctx.createStereoPanner(),gain=this.ctx.createGain()
    src.buffer=this.noise;src.loop=true;src.playbackRate.value=rand(.81,1.05)
    filter.type=type;filter.frequency.value=hz;filter.Q.value=q
    gain.gain.value=volume
    src.connect(filter).connect(pan).connect(gain).connect(this.out);src.start()
    return {gain:gain.gain,pan:pan.pan}
  }
  toggle(paused=false) {
    this.enabled=!this.enabled
    if(this.enabled&&!paused)this.unlock()
    if(this.out)this.out.gain.setTargetAtTime(this.enabled?level:0,this.ctx.currentTime,.016)
    if(!paused)this.effect('press')
  }
  suspend(){
    if(this.ctx?.state==='running')this.ctx.suspend().catch(()=>{})
  }
  tone(hz,length,vol,type='triangle',delay=0,endHz=hz) {
    if(!this.enabled||!this.ctx)return
    const t=this.ctx.currentTime+delay,o=this.ctx.createOscillator(),g=this.ctx.createGain()
    o.type=type;o.frequency.setValueAtTime(hz,t)
    o.frequency.exponentialRampToValueAtTime(endHz,t+length)
    g.gain.setValueAtTime(.0001,t)
    g.gain.exponentialRampToValueAtTime(vol,t+.005)
    g.gain.exponentialRampToValueAtTime(.0001,t+length)
    o.connect(g).connect(this.out)
    o.start(t);o.stop(t+length+.008)
  }
  hit(filterHz,volume,duration,delay=0) {
    if(!this.ctx||!this.enabled)return
    const ctx=this.ctx,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain()
    const t=ctx.currentTime+delay
    source.buffer=this.noise
    filter.type='lowpass';filter.frequency.value=filterHz
    amp.gain.setValueAtTime(.0001,t)
    amp.gain.exponentialRampToValueAtTime(volume,t+.006)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    source.connect(filter).connect(amp).connect(this.out)
    source.start(t,Math.random()*2,duration)
  }
  step(){
    this.hit(rand(450,650),.29,.129)
    this.hit(rand(1200,1700),.066,.13,.042)
    this.tone(rand(105,125),.129,.083,'sine',.001,52)
  }
  effect(name) {
    switch(name){
      case 'start':
        this.hit(2000,.135,.078)
        for (const [i,x] of [988,1319,1760].entries()) this.tone(x,.25,.077,'sine',i*.07)
        break
      case 'press':this.hit(1540,.123,.076);this.tone(229,.055,.06,'sine',0,127);break
      case 'take':this.tone(987.76,.12,.064,'square');this.tone(1318.51,.175,.054,'square',.071);break
      case 'jump':this.tone(326,.187,.083,'triangle',0,970);break
      case 'hit':this.hit(840,.52,.36);this.tone(267,.36,.094,'sawtooth',0,39);break
      case 'over':
        for (const [i,x] of [523,492,392,294,196].entries()) this.tone(x,.42,.09,'triangle',i*.134)
        break
    }
  }
  update(w,active){
    if(!this.ctx||!this.enabled||this.ctx.state!=='running')return
    const time=this.ctx.currentTime
    const left=clamp((1-w.x)/4,0,1)
    const side=-Math.cos(w.yaw)
    if(!this.spatial||time-this.spatial>.115){
      this.rain.pan.setTargetAtTime(side*left*.67,time,.13)
      this.rain.gain.setTargetAtTime(.009+.031*left,time,.19)
      this.hum.gain.setTargetAtTime(.046+.033*clamp(2.5-w.z,0,1),time,.16)
      this.spatial=time
    }
    if(this.track!==active){
      this.track=active;this.beat=0;this.next=time+.27
    }
    if(active<0)return
    const period=[.139,.164,.19][active]
    if(this.next<time-.2)this.next=time+.02
    while(this.next<time+.081) {
      const n=this.beat++,bar=Math.floor(n/8)%4,d=Math.max(0,this.next-time)
      const melody=notes[active][n%16]
      if(melody>0)this.tone(hz(melody+(bar===2?5:0)),period*1.54,.035,'triangle',d)
      if(n%2===0)this.tone(hz(chords[active][bar]),period*2,.049,'triangle',d)
      if(n%4===0)this.tone(96,.124,.049,'sine',d,48)
      this.next+=period
    }
  }
}
