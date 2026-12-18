import {clamp} from './walk.js'

const $=id=>document.getElementById(id)

// Capture each control separately so a thumb can stay on the stick while
// the other hand pans, changes magnification or presses an arcade button.
function drag(element,move,release){
  let pointer=null,bounds
  const reset=()=>{
    if(pointer===null)return
    if(element.hasPointerCapture(pointer))element.releasePointerCapture(pointer)
    pointer=null
    element.classList.remove('live')
    release?.()
  }
  element.addEventListener('pointerdown',e=>{
    if(pointer!==null||e.button!==0)return
    pointer=e.pointerId
    element.setPointerCapture(pointer)
    bounds=element.getBoundingClientRect()
    element.classList.add('live')
    move(e,bounds)
  })
  element.addEventListener('pointermove',e=>{
    if(e.pointerId===pointer)move(e,bounds)
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    element.addEventListener(type,e=>{if(e.pointerId===pointer)reset()})
  }
  return reset
}

export function bindPointers(walker,canLook,dismiss){
  const canvas=$('view'),stick=$('stick'),track=$('slider'),zoom=walker.zoom
  const coarse=matchMedia('(pointer: coarse)')
  const force=new URLSearchParams(location.search).get('controls')==='touch'
  const axes={x:0,y:0}
  const fingers=new Map()
  const resetStick=drag(stick,(e,box)=>{
    dismiss()
    const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2
    const length=Math.hypot(x,y),radius=box.width*.35
    const scale=Math.min(1,radius/Math.max(1,length))
    stick.style.setProperty('--x',x*scale+'px')
    stick.style.setProperty('--y',y*scale+'px')
    const power=clamp((length-5)/(radius-5),0,1)/Math.max(1,length)
    axes.x=x*power
    axes.y=y*power
  },()=>{
    axes.x=axes.y=0
    stick.style.removeProperty('--x')
    stick.style.removeProperty('--y')
  })

  for(let i=0;i<=24;i++)track.append(document.createElement('i'))
  const sync=()=>{
    const percent=Math.round(zoom.ratio*1000)/10
    track.style.setProperty('--zoom',percent+'%')
    track.setAttribute('aria-valuenow',String(percent))
  }
  const setZoom=ratio=>{
    if(!canLook())return
    dismiss()
    zoom.ratio=ratio
    sync()
  }
  const resetTrack=drag(track,(e,box)=>setZoom((box.bottom-e.clientY)/box.height))
  const [closer,farther]=$('zoom').querySelectorAll('button')
  closer.onclick=()=>setZoom(zoom.ratio+.1)
  farther.onclick=()=>setZoom(zoom.ratio-.1)
  const increments={ArrowUp:.05,ArrowRight:.05,ArrowDown:-.05,ArrowLeft:-.05,Home:-1,End:1}
  track.addEventListener('keydown',e=>{
    if(!Object.hasOwn(increments,e.key))return
    e.preventDefault()
    e.stopPropagation()
    setZoom(zoom.ratio+increments[e.key])
  })
  $('fit').onclick=()=>{
    if(!canLook())return
    zoom.reset()
    sync()
    canvas.focus({preventScroll:true})
  }

  canvas.addEventListener('pointerdown',e=>{
    if(!canLook()||e.button!==0||fingers.size>=2)return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2)walker.stopSwipe()
    canvas.classList.add('dragging')
  })
  canvas.addEventListener('pointermove',e=>{
    const p=fingers.get(e.pointerId)
    if(!p||!canLook())return
    const x=e.clientX,y=e.clientY
    if(fingers.size===2){
      for(const [id,b] of fingers){
        if(id===e.pointerId)continue
        const old=Math.max(1,Math.hypot(b.x-p.x,b.y-p.y))
        const dist=Math.max(1,Math.hypot(b.x-x,b.y-y))
        zoom.pinch(dist/old)
        sync()
      }
    }else if(e.pointerType==='touch'){
      walker.swipe(x-p.x,y-p.y)
    }else walker.aim((x-p.x)*.00363,(p.y-y)*.00363)
    p.x=x;p.y=y
    dismiss()
  })
  const end=e=>{
    fingers.delete(e.pointerId)
    if(!fingers.size)canvas.classList.remove('dragging')
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,end)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  function clear(){
    resetStick()
    resetTrack()
    for(const id of fingers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    fingers.clear()
    canvas.classList.remove('dragging')
    walker.stopSwipe()
  }
  const showControls=()=>{
    clear()
    const enabled=coarse.matches||force
    document.documentElement.classList.toggle('touch',enabled)
    $('touch').hidden=!enabled
  }
  window.addEventListener('resize',clear)
  coarse.addEventListener('change',showControls)
  showControls()
  sync()
  return {axes,clear,sync}
}
