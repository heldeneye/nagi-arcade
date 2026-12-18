import { Float32BufferAttribute } from 'three'

// UV layout for the irradiance atlas. Rectangles store continuously sampled
// surfaces. Small parts use one texel per vertex (negative first coordinate).
// Sorting by height and retaining construction order makes the pack identical
// in Node and browsers regardless of the engine's floating point trig routines.
export function layoutLightmap(world,scale=1) {
  const width=Math.round(3072*scale/64)*64
  const charts=[], points=[]
  let nPoints=0
  world.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry,{chart,mat}=o.userData
    const count=geo.attributes.position.count
    const attr=new Float32BufferAttribute(new Float32Array(count*2),2)
    geo.setAttribute('lightUV',attr)
    const add=(a,b,first,len,density)=>{
      const res=scale*(density||95)
      charts.push({attr,src:geo.attributes.uv,first,len,
        w:Math.max(2,Math.round(a*res))+4,h:Math.max(2,Math.round(b*res))+4})
    }
    if (chart?.box) {
      const [x,y,z]=chart.box
      for(let j=0;j<6;j++){
        const [w,h]=j<2?[z,y]:j<4?[x,z]:[x,y]
        add(w,h,j*count/6,count/6,mat.density||((Math.min(w,h)<.09)?67:90))
      }
    } else if (chart) {
      const [w,h]=chart.size
      add(w,h,0,count,chart.density||mat.density||116)
    } else {
      points.push(attr);nPoints+=count
    }
  })
  charts.sort((a,b)=>b.h-a.h||b.w-a.w)
  let y=0
  const shelves=[]
  for(const item of charts) {
    if(item.w>width) throw Error('Surface too wide for lightmap')
    let shelf=shelves.find(s=>s.used+item.w<=width)
    if(!shelf){
      shelf={y,used:0}
      shelves.push(shelf);y+=item.h
    }
    item.x=shelf.used;item.y=shelf.y;shelf.used+=item.w
  }
  const height=Math.ceil((y+Math.ceil(nPoints/width))/16)*16
  for(const {x,y,w,h,attr,src,first,len} of charts) {
    for(let i=first;i<first+len;i++)
      attr.setXY(i,(x+2.5+src.getX(i)*(w-5))/width,(y+2.5+src.getY(i)*(h-5))/height)
  }
  let serial=0
  for(const attr of points) for(let i=0;i<attr.count;i++,serial++){
    attr.setXY(i,-((serial%width)+.5)/width,(y+Math.floor(serial/width)+.5)/height)
  }
  return {width,height,split:y}
}
