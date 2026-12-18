import { loadArt } from './graphics/mesh.js'
import { createRenderer } from './graphics/render.js'
import { buildGames } from './games/index.js'
import { Sound } from './audio.js'
import { Walker } from './walk.js'
import { bindControls, preference } from './input.js'

function errorMessage(text) {
  const loading=document.getElementById('loading')
  loading.hidden=false
  loading.classList.remove('fade')
  loading.textContent=text
}

async function boot(){
  const canvas=document.getElementById('view')
  const loading=document.getElementById('loading')
  const art=await loadArt()
  const sound=new Sound(preference('sound')!=='no')
  const games=buildGames(art,sound.effect)
  const scene=createRenderer(canvas,art,games)
  const {camera}=scene
  const bob=preference('bob')
  const walker=new Walker(bob===null?matchMedia('(prefers-reduced-motion: reduce)').matches:bob==='no')
  const input=bindControls(walker,sound,games)
  let previous=0,t=0,discardNext=true,lost=false,away=false
  let windowTime=0,count=0,cooldown=.85
  const adaptive=dt=>{
    if(cooldown>0){cooldown-=dt;return}
    windowTime+=dt;count++
    if(windowTime<1.1)return
    const avg=windowTime/count
    if(avg>.01975&&scene.scale>.62){
      scene.setScale(Math.max(.62,scene.scale-.12));cooldown=2
    }else if(avg<.01735&&scene.scale<1&&input.active<0){
      scene.setScale(Math.min(1,scene.scale+.06));cooldown=6
    }
    windowTime=count=0
  }
  function tick(ms){
    requestAnimationFrame(tick)
    if(document.hidden||lost||(away&&input.active>=0))return
    if(input.paused){
      // A resize or context restoration invalidates the frozen frame.
      if(discardNext)scene.draw(t,input.active,input.read())
      discardNext=false
      previous=ms
      return
    }
    const dt=discardNext?0:Math.min(.067,Math.max(0,(ms-previous)/1000))
    discardNext=false;previous=ms;t+=dt
    const active=input.active,controls=input.read()
    const steps=Math.max(1,Math.ceil(dt*100)),stepTime=dt/steps
    if(active<0){
      for(let j=0;j<steps;j++)walker.update(stepTime,controls,()=>sound.step())
      walker.apply(camera)
      const target=walker.target(camera.aspect,camera)
      const canFit=target<0&&camera.zoom>1&&walker.target(camera.aspect,camera,true)>=0
      input.select(target,canFit)
    }else{
      // Do not write to the camera while playing. No zoom, recentering or
      // alternate scene. Only this cabinet's canvas and control deck change.
      for(let j=0;j<steps;j++){
        games[active].update(stepTime,controls)
        controls.tap=false
      }
    }
    for(const game of games)game.draw(t)
    sound.update(walker,active>=0&&games[active].mode==='play'?active:-1)
    scene.draw(t,active,controls)
    input.frameEnded()
    adaptive(dt)
  }
  new ResizeObserver(()=>{
    scene.resize();discardNext=true
  }).observe(canvas)
  function suspend(){
    input.release()
    discardNext=true
    sound.suspend()
  }
  function resume(){
    discardNext=true
    if(sound.ctx&&!input.paused&&!document.hidden&&!away&&!lost)sound.unlock()
  }
  window.addEventListener('blur',()=>{
    away=true
    suspend()
  })
  window.addEventListener('focus',()=>{
    away=false
    resume()
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)suspend()
    else resume()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;sound.suspend()
    errorMessage('Restoring the display…')
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    scene.probe();lost=false;loading.hidden=true
    resume()
  })
  if(import.meta.env.DEV)window.debug={camera,scene,walker,input,games,sound}
  tick(0)
  discardNext=true
  document.getElementById('hud').hidden=false
  document.getElementById('controls').hidden=false
  loading.classList.add('fade')
  setTimeout(()=>{loading.hidden=true},420)
  canvas.dataset.ready='true'
}
boot().catch(e=>{
  console.error(e)
  errorMessage('Unable to open the arcade. Use a browser with WebGL 2 and hardware acceleration enabled.')
})
