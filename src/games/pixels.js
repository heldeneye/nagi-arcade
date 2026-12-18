// A tiny fixed bitmap alphabet keeps scoring crisp at the native 320x240.
const font={
  A:'0E11111F111111', B:'1E11111E11111E', C:'0F10101010100F', D:'1E11111111111E',
  E:'1F10101E10101F', F:'1F10101E101010', G:'0F10101711110F', H:'1111111F111111',
  I:'0E04040404040E', J:'0702020212120C', K:'11121418141211', L:'1010101010101F',
  M:'111B1515111111', N:'11191915131311', O:'0E11111111110E', P:'1E11111E101010',
  Q:'0E11111115120D', R:'1E11111E141211', S:'0F10100E01011E', T:'1F040404040404',
  U:'1111111111110E', V:'11111111110A04', W:'11111115151B11', X:'11110A040A1111',
  Y:'11110A04040404', Z:'1F01020408101F',
  0:'0E11131519110E',1:'040C040404040E',2:'0E11010204081F',3:'1F02040101110E',
  4:'02060A121F0202',5:'1F10101E01011E',6:'0608101E11110E',7:'1F010204080808',
  8:'0E11110E11110E',9:'0E11110F01020C','!':'04040404040004','-':'0000001F000000',
  '.':'00000000000606',':':'00040000000400','+':'0004041F040400','/':'01020204080810',
}
const glyphs={}
for(const [letter,code] of Object.entries(font)) glyphs[letter]=Array.from({length:7},(_,j)=>parseInt(code.slice(j*2,j*2+2),16))

export function words(c,text,x,y,size=1,color='#fffce5',align='left'){
  const str=String(text).toUpperCase()
  const width=(str.length*6-1)*size
  x=Math.round(x-(align==='center'?width/2:align==='right'?width:0))
  const s=Math.ceil(size*.65)
  for(const [dx,dy] of [[0,s],[-s,0],[s,0],[0,-s],[s,s],[0,0]]){
    c.fillStyle=dx||dy?'#211332':color
    for(let i=0;i<str.length;i++){
      const glyph=glyphs[str[i]]
      if(!glyph)continue
      for(let j=0;j<7;j++)for(let k=0;k<5;k++){
        if(glyph[j]&(16>>k))c.fillRect(x+(i*6+k)*size+dx,y+j*size+dy,size,size)
      }
    }
  }
}

export function loadPixels(art) {
  const source=art.sprites.image
  const bitmap=document.createElement('canvas')
  bitmap.width=source.width
  bitmap.height=source.height
  const ctx=bitmap.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(source,0,0)
  const alpha=ctx.getImageData(0,0,source.width,source.height).data
  const step=source.width/4
  const boxes=Array.from({length:16},(_,i)=>{
    const ox=(i%4)*step,oy=Math.floor(i/4)*step
    let l=step,t=step,r=0,b=0
    for(let y=1;y<step-1;y++)for(let x=1;x<step-1;x++){
      if(alpha[4*(ox+x+(oy+y)*source.width)+3]<139)continue
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
    }
    return [ox+l,oy+t,r-l+1,b-t+1]
  })
  function sprite(c,i,x,y,w,h=w,flip=false) {
    if(flip){c.save();c.translate(2*x,0);c.scale(-1,1)}
    c.drawImage(source,...boxes[i],Math.round(x-w*.5),Math.round(y-h*.5),Math.round(w),Math.round(h))
    if(flip)c.restore()
  }
  const bg=art.worlds.image
  function background(c,i,offset=0,h=240){
    const sh=bg.height/3-6,sw=bg.width
    c.drawImage(bg,0,bg.height*i/3+3,sw,sh,-20+Math.round(offset),0,360,h)
  }
  return {sprite,background,track:art.track.image}
}
