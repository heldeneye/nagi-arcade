// Convert original Image Gen atlas tiles to runtime WebP assets.
// Original scans are only needed to re-encode the art. The build uses assets/.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
await mkdir('assets',{recursive:true})
const file = key=>sharp('.build/source/'+key+'.png')
async function output(key,image,q=90) {
  const {width,height,size}=await image.webp({quality:q,effort:5,smartSubsample:true}).toFile('assets/'+key+'.webp')
  console.log(key,width,height,Math.ceil(size/1024)+' KiB')
}
for (const [key,q] of Object.entries({floor:90,harbor:87,posters:92,controls:92,decals:90,banners:91,paper:89,
  vending:90,shop:89,worlds:93,sprites:94,noren:86})) {
  const image=file(key)
  if(key==='worlds')image.resize(560)
  if(key==='sprites')image.resize(768)
  if(key==='noren')image.resize(1240)
  await output(key,image,q)
}
await output('labels',file('labels').extract({left:2,top:112,width:1770,height:699}).resize(1160),93)
for(const [i,key] of ['plaster','wood','paint','vinyl'].entries()){
  const img=file('surfaces').extract({left:(i%2)*627+4,top:Math.floor(i/2)*627+4,width:619,height:619})
  await output(key,img,93)
}
await output('track',file('track').resize(384),92)
await output('fiber',file('fiber').resize(1024),87)
await output('leaves',file('leaves').resize(928),89)
await output('west',file('west'),88)
