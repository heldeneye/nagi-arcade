import {
  group,box,plane,ring,cyl,wire,lathe,circle,shape,grid,random,cell,style,
  art,black,steel,bronze,iron,red,paper,oak,walnut,ivory,
  PI,H,dynamic,rectLight,
} from './kit.js'
import { room,lamps } from './layout.js'
import { buildArcade } from './cabinets.js'
import { furnishings } from './props.js'
import { Group } from 'three'

const plaster=art('plaster',{rough:.87,kind:8,bounce:0xdac4a2})
const tea={...oak,color:0xbaa091}
const darkWood={...oak,color:0x6b5348}
const height=room.height
function board(p,mat,w,h,d,x,y,z,axis=0) {
  return box(p,{...mat,rect:[(x*4.7)%1,(y*8.2+x*3)%1,w/.87,h/1.15],
    turn:axis,density:65},w,h,d,x,y,z,w<.2?.003:0)
}

function wall(p,width,above=true) {
  const rand=random(28761)
  const count=Math.round(width/.134),w=width/count
  // Narrow actual plank joints catch grazing window light.
  box(p,black,width,.961,.032,0,.48,-.013)
  for(let j=0;j<count;j++){
    const x=(j-(count-1)*.5)*w
    board(p,[tea,walnut,oak,oak][Math.floor(rand()*4)],w-.001,.925,.033,x,.462,.021+rand()*.004)
  }
  for(const [h,y,d] of [[.122,.061,.068],[.053,.951,.083],[.028,.912,.059],[.019,.986,.062],[.012,.145,.05]])
    board(p,h>.05?walnut:oak,width,h,d,0,y,d*.5,1)
  if (above) plane(p,{...plaster,rect:[.23,.008,width/1.75,1.05]},width,height-.917,0,(height+.917)/2,0)
  board(p,walnut,width,.112,.092,0,height-.055,.046,1)
  board(p,oak,width,.033,.063,0,height-.128,.032,1)
}
function frame(p,i,x,y,w,h,a=0,mat=art('posters',{rect:cell(i%3,Math.floor(i/3),3,2,.009)})) {
  const f=group(p,[x,y,.014],[0,0,a])
  box(f,walnut,w,h,.028,0,0,0)
  plane(f,{...mat,kind:4,rough:.24,bounce:0xb99167},w-.049,h-.049,0,0,.0146)
  for (const j of [-1,1]) {
    board(f,tea,.034,h,.035,j*(w-.034)*.5,0,.023)
    board(f,walnut,w-.062,.034,.035,0,j*(h-.034)*.5,.023,1)
    box(f,bronze,.006,h-.068,.004,j*(w*.5-.038),0,.037)
    box(f,bronze,w-.069,.006,.004,0,j*(h*.5-.038),.037)
  }
}
function notice(p,i,x,y,w,h,a=0,z=.005,tape=false) {
  const g=group(p,[x,y,z],[0,0,a])
  // Shallow curling paper near the corners.
  shape(g,grid(10,12,(u,v)=>[(u-.5)*w,(v-.5)*h,
    .009*(1-v)**5+.003*Math.sin(11*u)*(1-v)**2]),paper(i,tape?{emission:.379}:{}),null,null,{size:[w,h]})
  for(const j of [-.43,.43]) {
    if(tape) {
      const masking=art('plaster',{color:0xdac393,emission:.342})
      plane(g,masking,.103,.028,w*j,h*.474,.0017,[0,0,-j*.86])
    }else cyl(g,iron,.004,.004,.004,w*j,h*.457,.003,[H,0,0],8)
  }
}
function clock(p,x,y) {
  const q=group(p,[x,y,.08])
  cyl(q,red,.195,.179,.1,0,0,0,[H,0,0],64)
  ring(q,{...red,color:0x8b2117},.186,.017,0,0,.047,null,64)
  ring(q,bronze,.17,.004,0,0,.058,null,64)
  circle(q,paper(2,{kind:4,rough:.19}),.171,0,0,.053,null,80)
  for(const [key,w,h,z,mat] of [['hour',.012,.099,.057,black],['minute',.008,.145,.062,black],['second',.003,.153,.067,red]]) {
    const hand=dynamic(group(q,[0,0,z]),key)
    box(hand,{...mat,noShadow:true},w,h+.021,.002,0,h/2-.011,0)
  }
  cyl(q,bronze,.011,.011,.015,0,0,.067,[H,0,0])
}
function cable(p,points,r=.005) {
  wire(p,black,points.map(([x,y],i)=>[x,y,.032+Math.cos(i)*.007]),r,points.length*5)
  for(const [x,y] of points.slice(1,-1)) box(p,iron,.019,.014,.045,x,y,.021)
}
function wallDetails(front) {
  frame(front,0,-1.026,2.056,.894,1.104,-.012)
  frame(front,1,-.079,2.082,.927,1.14,.007)
  frame(front,2,.792,2.012,.766,1.023,.013)

  frame(front,4,1.903,1.846,.784,1.126,-.026)
  frame(front,0,2.643,2.071,.473,.587,-.033,paper(6))
  notice(front,4,1.393,1.315,.184,.285,-.01)
  notice(front,5,2.643,1.448,.39,.474,.029)
  notice(front,7,1.406,1.018,.165,.175,.016,.11)
  notice(front,8,1.725,.805,.255,.166,-.017,.057)
  for(const x of [1.32,2.897,-1.528])board(front,oak,.063,1.748,.063,x,1.837,.038)
  box(front,{...ivory,color:0xc3af80},.136,.232,.095,1.419,2.047,.08,.007)
  box(front,iron,.118,.005,.085,1.419,1.998,.091)
  for(let i=0;i<3;i++) {
    cable(front,[[1.417+i*.016,2.12],[1.416+i*.01,2.376],[1.467,2.451+i*.025],[1.879,2.43+i*.027],
      [2.206,2.489+i*.024],[2.687,2.575+i*.024],[2.989,2.621+i*.022]],.0047)
  }
  cable(front,[[1.448,1.949],[1.476,1.856],[1.492,1.348],[1.494,.94],[1.471,.676],[1.224,.346]])
  cable(front,[[-1.51,2.72],[-1.48,2.37],[-1.52,2.04],[-1.479,1.576],[-1.389,1.412]])
  for(let j=0;j<2;j++)cable(front,[[1.386+j*.015,1.913],[1.392+j*.016,1.847],
    [1.362+j*.02,1.72],[1.356+j*.018,1.554],[1.296+j*.019,1.29],[1.183,1.158]],.0036)
  box(front,iron,.123,.084,.063,1.46,1.755,.046,.005)
  box(front,ivory,.084,.044,.02,1.46,1.755,.084,.005)
  for(const x of [1.441,1.479])box(front,walnut,.02,.032,.015,x,1.754,.1,.004,[.21,0,0])
}

function windowUnit(p,w,lights,n=3,low=.973) {
  const top=2.519,h=top-low,y=(top+low)/2
  plane(p,{...plaster,rect:[0,.5,w/1.75,.16]},w,height-top,0,(height+top)*.5,0)
  const panel=plane(p,art('harbor',{kind:9,emission:1.25,rough:.1,bounce:0x4c78ba}),w,h,0,y,.001)
  panel.userData.mat.window=[w,h]
  for(let i=0;i<=n;i++) {
    const x=w*(i/n-.5)
    board(p,walnut,i===0||i===n?.09:.044,h+.081,.1,x,y,.048)
    board(p,oak,.022,h+.071,.024,x,y,.1)
    if (i!==0&&i!==n){
      box(p,bronze,.025,.089,.006,x,low+.212,.117,.002)
      box(p,iron,.066,.018,.022,x+.017,low+.214,.129,.005)
    }
  }
  for(const v of [low,top-.292,top])board(p,walnut,w,v===top-.292?.046:.078,.12,0,v,.054,1)
  board(p,tea,w+.054,.043,.194,0,low-.036,.08,1)
  rectLight(lights,p,[0,y,.033],[w*.48,0,0],[0,h*.47,0],[w*.153,w*.282,w*.567],.34)
}

function lantern(p,lights,[x,y,z,r,white]) {
  const g=group(p,[x,y,z])
  const shade=art('fiber',{rect:cell(white?1:0,0,2,1,.012),
    kind:12,emission:white?2.78:3.59,noShadow:true,rough:.8})
  const lat=[]
  for(let k=0;k<=64;k++) {
    const a=(k/64-.5)*2.34
    lat.push([r*Math.cos(a)**.73*(k%2?.988:1.007),r*1.18*Math.sin(a)])
  }
  lathe(g,shade,lat,0,0,0,40)
  for (const d of [-1,1]) {
    cyl(g,black,r*.51,r*.51,r*.231,0,d*r*1.138,0,null,36)
    ring(g,bronze,r*.51,.003,0,d*r*1.24,0,[H,0,0])
    ring(g,iron,r*.56,.0031,0,d*r*1.065,0,[H,0,0])
  }
  const len=height-y-r*1.248
  cyl(g,black,.005,.005,len,0,r*1.248+len*.5,0,null,10)
  cyl(g,iron,.044,.044,.025,0,height-y-.01,0)
  cyl(g,style(white?0xffddb0:0xfc5d22,.8,0,{emission:.95,noShadow:true}),r*.345,r*.345,.004,0,-r*1.254,0)
  // Negative radius denotes a spherical light.
  rectLight(lights,g,[0,0,0],[0,0,0],[0,0,0],white?[.588,.353,.192]:[.439,.146,.063],-r*.91)
}

function tubeLight(p,lights,x,y,z,w) {
  const g=group(p,[x,y,z])
  for(const j of [-1,1]) {
    cyl(g,steel,.004,.004,height-y,w*.406*j,(height-y)/2,0)
    box(g,ivory,.038,.094,.18,w*.48*j,-.02,0,.008)
  }
  box(g,ivory,w,.044,.202,0,.021,0,.012)
  for(const j of [-1,1])
    cyl(g,style(0xfff1cc,.7,0,{emission:3.2,noShadow:true}),.019,.019,w*.947,0,-.032,.043*j,[0,0,H],20)
  rectLight(lights,g,[0,-.064,0],[w*.475,0,0],[0,0,.084],[.949,.716,.517],.16)
}

export function createWorld() {
  const world=new Group(), lights=[]
  const {left:l,right:r,back:d}=room
  const w=r-l,cx=(l+r)*.5
  plane(world,art('floor',{kind:10,rough:.32,bounce:0xb88567,rect:[.01,.008,w/2.33,d/2.33]}),
    w,d,cx,0,d*.5,[-H,0,0],168)
  plane(world,{...plaster,color:0xddc8b4,rect:[0,0,w/1.8,d/1.8]},w,d,cx,height,d*.5,[H,0,0],64)
  for(const z of [.15,1.66,3.072,4.531])board(world,walnut,w,.113,.096,cx,height-.054,z,1)
  for(const x of [-2.94,-1.521,.1,1.45,2.91])box(world,darkWood,.067,.039,d,x,height-.015,d*.5)
  const front=group(world), fw=r+1.545
  wall(group(front,[r-fw*.5,0,0]),fw)
  wallDetails(front)
  const corner=group(front,[(l-1.545)*.5,0,0])
  wall(corner,-1.545-l,false)
  windowUnit(corner,-1.545-l,lights,2)
  const left=group(world,[l,0,d*.5],[0,H,0])
  wall(left,d,false)
  windowUnit(left,d,lights,5)
  const right=group(world,[r,0,d*.5],[0,-H,0])
  wall(right,d)
  clock(right,-1.778,2.063)
  notice(right,0,-1.77,1.504,.506,.609,-.016)
  cable(right,[[-2.307,2.634],[-2.169,2.573],[-1.641,2.537],[-1.274,2.554],[-.969,2.613],[-.736,2.632]])
  cable(right,[[-2.303,2.591],[-2.123,2.504],[-2.117,2.235],[-2.108,1.584],[-2.092,.895]])
  frame(right,0,-1.129,2.168,.477,.514,.012,paper(1))
  for(const [x,y] of [[-1.98,1.19],[-1.59,1.18],[-1.788,1.826]])cyl(right,bronze,.008,.008,.01,x,y,.016,[H,0,0],10)
  box(right,ivory,.124,.129,.043,-2.124,1.312,.033,.012)
  box(right,bronze,.077,.074,.018,-2.124,1.312,.057,.006)
  cyl(right,iron,.025,.025,.024,-2.124,1.31,.074,[H,0,0])
  wire(right,black,[[-2.124,1.31,.09],[-2.116,1.272,.113],[-2.06,.891,.139],[-1.917,.698,.164],[-1.408,.672,.163]],.006)
  const back=group(world,[cx,0,d],[0,PI,0])
  wall(back,w)
  for (const x of [l+.05,r-.05]) for(const z of [.05,d-.05]) board(world,walnut,.125,height,.125,x,height*.5,z)
  for (const lamp of lamps)lantern(world,lights,lamp)
  tubeLight(world,lights,-.746,2.563,2.224,1.51)
  tubeLight(world,lights,1.782,2.561,2.544,1.18)
  // Warm pools from the small bulbs just inside the front and side windows.
  rectLight(lights,world,[-2.501,1.255,.305],[0,0,0],[0,0,0],[.216,.104,.027],-.105)
  buildArcade(world,lights)
  furnishings({world,front,left,right,back,lights,frame,notice,board})
  world.updateMatrixWorld(true)
  return {world,lights}
}
