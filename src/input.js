import {bindPointers} from './touch.js'
import {legends} from './games/index.js'
import {machines} from './world/layout.js'
import {clamp} from './walk.js'

const $=id=>document.getElementById(id)
const actions=['Gas','Jump','Dash']
const controlKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'Space','KeyE','Enter','Escape','KeyH','KeyF','KeyM','KeyP'])
export function preference(name,value) {
  try{
    if(value===undefined)return localStorage.getItem('nagi.'+name)
    localStorage.setItem('nagi.'+name,value?'yes':'no')
  }catch{/* Storage can be blocked for local files or private browsing. */}
}
function kbd(key){
  const tag=document.createElement('kbd')
  tag.textContent=key
  return tag
}

export function bindControls(walker,sound,games) {
  const canvas=$('view'),hud=$('hud'),play=$('play'),guide=$('guide'),bar=$('gamebar')
  const fit=$('fit'),action=$('action'),instructions=$('instructions')
  const settings=$('settings'),menu=$('settings-panel'),pause=$('pause')
  const down=new Set(),ignored=new Set()
  let current=-1,target=-1,moved=false,actionHeld=false,tap=false
  let paused=false
  const pointers=bindPointers(walker,()=>!paused&&current<0,dismiss)
  function dismiss(){
    if(!moved){moved=true;hud.classList.add('hide-hint')}
  }
  function panel(open,help=false) {
    menu.hidden=!open
    $('settings-button').setAttribute('aria-expanded',String(open))
    instructions.hidden=!help
    $('help').setAttribute('aria-expanded',String(help))
    if(open){dismiss();release()}
  }
  function togglePause(){
    panel(false)
    release()
    paused=!paused
    if(paused)sound.suspend()
    else sound.unlock()
    const label=paused?'Resume':'Pause'
    pause.title=label+' (P)'
    pause.setAttribute('aria-label',label)
    pause.classList.toggle('paused',paused)
    $('room').classList.toggle('paused',paused)
    $('paused').hidden=!paused
    canvas.focus({preventScroll:true})
  }
  function release(){
    down.clear();ignored.clear()
    actionHeld=tap=false
    pointers.clear()
    walker.stop()
  }
  function select(i,canFit) {
    if(fit.hidden===canFit)fit.hidden=!canFit
    if(target===i)return
    target=i
    if(i!==-1){
      dismiss()
      play.setAttribute('aria-label','Play '+machines[i].name)
      $('message').textContent='Press E to play '+machines[i].name
    }else $('message').textContent=''
    play.hidden=i<0||current!==-1
  }
  function enter(){
    if(paused||target===-1||current!==-1)return
    current=target
    sound.unlock()
    panel(false)
    for(const key of down)ignored.add(key)
    down.clear()
    walker.stop()
    actionHeld=tap=false
    pointers.clear()
    walker.zoom.freeze()
    pointers.sync()
    games[current].reset(true)
    const [key,a,key2,b]=legends[current]
    guide.replaceChildren(kbd(key),a,kbd(key2),b)
    $('message').textContent='Now playing '+machines[current].name
    action.textContent=actions[current]
    hud.classList.add('playing');$('room').classList.add('playing')
    play.hidden=true;bar.hidden=false;action.hidden=false
    canvas.focus({preventScroll:true})
  }
  function leave(){
    if(current===-1)return
    games[current].reset(false)
    release()
    current=-1
    bar.hidden=true;action.hidden=true;play.hidden=target<0
    hud.classList.remove('playing');$('room').classList.remove('playing')
    $('message').textContent='Back in the arcade'
    sound.effect('press')
    canvas.focus({preventScroll:true})
  }
  function toggleSound(){
    sound.toggle(paused);preference('sound',sound.enabled)
    $('sound').checked=sound.enabled
  }
  async function fullscreen() {
    if(!document.fullscreenEnabled)return
    try{
      if(!document.fullscreenElement)await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    }catch{$('message').textContent='Full screen is unavailable in this browser.'}
  }
  $('sound').checked=sound.enabled
  $('bob').checked=!walker.reduced
  $('bob').addEventListener('change',e=>{
    walker.reduced=!e.target.checked;preference('bob',!walker.reduced)
  })
  $('settings-button').onclick=()=>{
    panel(menu.hidden)
    if(menu.hidden)canvas.focus({preventScroll:true})
  }
  const closeOutside=e=>{
    if(!menu.hidden&&!settings.contains(e.target))panel(false)
  }
  document.addEventListener('pointerdown',closeOutside)
  document.addEventListener('focusin',closeOutside)
  $('help').onclick=()=>panel(true,instructions.hidden)
  $('sound').onchange=toggleSound
  pause.onclick=togglePause
  $('fullscreen').hidden=!document.fullscreenEnabled
  $('fullscreen').onclick=()=>{panel(false);fullscreen();canvas.focus({preventScroll:true})}
  document.addEventListener('fullscreenchange',()=>{
    $('fullscreen').setAttribute('aria-pressed',String(!!document.fullscreenElement))
    $('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen'
  })
  play.onclick=enter
  $('leave').onclick=leave
  window.addEventListener('keydown',e=>{
    const key=e.code
    if(e.ctrlKey||e.metaKey||e.altKey||!controlKeys.has(key))return
    if((key==='Space'||key==='Enter')&&e.target.matches('button,input,a'))return
    e.preventDefault()
    if(ignored.has(key)||e.repeat)return
    if(key==='KeyM'){toggleSound();return}
    if(key==='KeyF'){fullscreen();return}
    if(key==='KeyH'){panel(instructions.hidden,instructions.hidden);return}
    if(key==='Escape'&&!menu.hidden){panel(false);canvas.focus({preventScroll:true});return}
    // Space is reserved for the cabinet action and retry during a game.
    if(key==='KeyP'||(key==='Space'&&current<0)||(key==='Escape'&&paused)){togglePause();return}
    if(paused)return
    sound.unlock()
    if(key==='Escape'){leave();return}
    if(!menu.hidden){panel(false);canvas.focus({preventScroll:true})}
    if(current===-1&&(key==='KeyE'||key==='Enter')){enter();return}
    if(current>=0&&(key==='Space'||key==='Enter'||(current===1&&(key==='KeyW'||key==='ArrowUp')))){
      tap=true;sound.effect('press')
    }
    if(key==='KeyE')return
    dismiss()
    down.add(key)
  })
  window.addEventListener('keyup',e=>{down.delete(e.code);ignored.delete(e.code)})
  $('room').addEventListener('pointerdown',()=>{if(!paused)sound.unlock()},{capture:true})
  action.onpointerdown=e=>{
    action.setPointerCapture(e.pointerId);actionHeld=true;tap=true
    sound.effect('press')
  }
  action.onlostpointercapture=()=>{actionHeld=false}
  function read() {
    const axis=(neg,pos)=>(down.has(pos)?1:0)-(down.has(neg)?1:0)
    const dx=axis('ArrowLeft','ArrowRight'),dy=axis('ArrowUp','ArrowDown')
    return {
      x:clamp(pointers.axes.x+axis('KeyA','KeyD')+(current>=0?dx:0),-1,1),
      y:clamp(pointers.axes.y+axis('KeyW','KeyS')+(current>=0?dy:0),-1,1),
      lookX:dx,lookY:-dy,action:down.has('Space')||down.has('Enter')||actionHeld,tap,
    }
  }
  let over=false
  return {
    read,select,release,
    get active(){return current},
    get paused(){return paused},
    frameEnded(){
      tap=false
      if(current>=0&&(games[current].mode==='over')!==over) {
        over=!over
        if(over){
          action.textContent='Retry'
          guide.replaceChildren(kbd('Space'),'Retry')
        }else{
          const [key,a,key2,b]=legends[current]
          action.textContent=actions[current]
          guide.replaceChildren(kbd(key),a,kbd(key2),b)
        }
      }
    }
  }
}
