import {
  group,box,plane,ring,cyl,wire,lathe,screw,circle,shape,grid,random,cell,style,sphere,dynamic,
  art,black,steel,chrome,bronze,iron,red,paper,oak,walnut,ivory,enamel,rubber,porcelain,
  PI,H,TAU,rectLight,rod,roundedCard,trim,
} from './kit.js'

function soda(right,lights) {
  const p=group(right,[-1.01,.061,.419],[0,.189,0])
  const w=.813,h=1.786
  box(p,black,w-.05,.075,.658,0,-.018,0,.011)
  box(p,enamel(0xb71e12),w,h,.692,0,h/2,0,.029,undefined,3)
  const f=group(p,[0,h/2,.348])
  roundedCard(f,art('vending',{rough:.31,kind:4,bounce:0xa9361c}),w,h,.02,0,0,0)
  const glass=art('vending',{rect:[.085,.53,.829,.432],rough:.32,kind:4,emission:.777,bounce:0xcebda2})
  roundedCard(f,glass,w*.829,h*.432,.019,0,h*.246,.009)
  trim(f,steel,[[.722,.811,.044,0],[.705,.794,.041,.058],[.698,.791,.041,.064],
    [.684,.785,.04,.066],[.679,.774,.03,.064],[.673,.771,.03,.056],[.671,.768,.03,.005]],0,h*.246,0)
  // Map the original label prints onto the convex silhouettes. Each tier
  // sits behind a raised metal lip and an independent reflective glass pane.
  for(let j=0;j<3;j++) {
    const [top,end]=[[156,297],[381,582],[664,839]][j]
    const at=(a,b,c,d)=>[(a/846),1-d/1860,(c-a)/846,(d-b)/1860]
    const sy=px=>h*(.5-px/1860)
    const paneY=(sy(top)+sy(end))*.5
    for(let k=0;k<7;k++){
      const px=[144,239,334,429,524,618,712][k]
      const x=w*(px/846-.5)
      const can=grid(20,10,(u,v)=>{
        const a=u*2-1
        const neck=j===1?1-.51*Math.max(0,Math.min(1,(v-.46)*3.53)):1
        const rim=.43+.57*Math.min(1,Math.min(v,1-v)*18)
        return [a*.039,sy(end)+(sy(top)-sy(end))*v,
          .0094+Math.sqrt(Math.max(0,1-(a/neck)**2))*.034*neck*rim]
      })
      shape(f,can,{...glass,rect:at(px-41,top,px+41,end),emission:.87,rough:.224},[x,0,0])
      const y=sy([345,631,854][j])
      cyl(f,iron,.0147,.015,.014,x,y,.066,[H,0,0],20)
      cyl(f,style(0xffce77,.19,0,{emission:.57}),.0113,.0113,.014,x,y,.072,[H,0,0],16)
    }
    const [a,b]=[[296,363],[581,649],[836,874]][j]
    const y=(sy(a)+sy(b))*.5
    box(f,steel,.661,sy(a)-sy(b),.053,0,y,.035,.003)
    plane(f,{...glass,rect:at(79,a,768,b),emission:.621},.661,sy(a)-sy(b),0,y,.062)
    box(f,style(0xfff8d8,.32,0,{emission:2.737,noShadow:true}),.556,.011,.015,0,sy([87,372,657][j]),.041,.003)
    const ih=sy(top)-sy(end)
    plane(f,art('glazing',{kind:15,rough:.16,noShadow:true}),.669,ih+.016,0,paneY,.06)
  }
  const coin=group(f,[.302,-.168,.003])
  box(coin,steel,.097,.335,.028,0,0,0,.01)
  roundedCard(coin,art('vending',{rect:[.815,.314,.106,.176],kind:4,rough:.25}),
    .092,.329,.006,0,0,.0145)
  box(coin,style(0x190e0c,.22),.011,.043,.005,0,.12,.016,.002)
  box(coin,chrome,.056,.015,.019,-.005,-.118,.021,.006,[0,0,.25])
  plane(coin,art('vending',{rect:[.826,.378,.088,.026],kind:4,emission:1.22}),.072,.048,0,-.019,.017)
  for (const i of [-1,1]){
    box(f,iron,.012,.184,.023,-.007+i*.225,-.554,.007,.005)
    box(f,iron,.457,.014,.023,-.007,-.554+i*.089,.007,.006)
    screw(f,-.005+i*.218,-.633,.02)
  }
  box(f,steel,.782,.009,.012,0,-.68,.005,.004)
  // The warm light tucked into the lip above the pick-up hatch spills
  // onto the old linoleum, lower than the fluorescent drink shelves.
  box(f,style(0xffb55c,.4,0,{emission:1.37,noShadow:true}),.408,.006,.019,-.007,-.481,.016,.002)
  rectLight(lights,f,[-.007,-.497,.043],[.212,0,0],[0,.014,.036],[.183,.073,.018],.167)
  box(f,bronze,.684,.015,.033,0,-.682,.014,.004)
  box(f,style(0xffac59,.5,0,{emission:1.33,noShadow:true}),.637,.006,.013,0,-.692,.022)
  rectLight(lights,f,[0,-.699,.038],[.293,0,0],[0,.011,.025],[.096,.048,.018],.15)
  // A little enamel advertising plate on the side nearest the player.
  plane(p,paper(3,{kind:4,rough:.25}),.398,.409,-w/2-.001,1.087,.016,[0,-H,0])
  rectLight(lights,f,[0,h*.246,.089],[.324,0,0],[0,.355,0],[.218,.239,.251],.133)
}

// Long, individually arched dracaena blades. Mesh thickness is modelled with
// a folded central vein rather than a crossed transparent billboard.
function plant(parent,x,y,z,scale=1,seed=723) {
  const p=group(parent,[x,y,z]),rand=random(seed)
  p.scale.setScalar(scale)
  const pot={...ivory,color:0xf2cd8c}
  lathe(p,pot,[[0,.01],[.117,.01],[.122,.018],[.166,.268],[.179,.269],[.18,.31],[.158,.31],[.151,.271]],0,0,0,44)
  for(const y of [.048,.235,.251,.287])ring(p,style(0x435569),.119+y*.174,.004,0,y,0,[H,0,0])
  cyl(p,style(0x281a12,.92),.15,.15,.034,0,.266,0)
  for(let i=0;i<26;i++){
    const a=rand()*TAU,r=rand()*.139,s=.006+rand()*.011
    sphere(p,style(i%2?0x51402b:0x382917,.93),s,s*.56,s*.8,Math.cos(a)*r,.283,Math.sin(a)*r,7)
  }
  for(let i=0;i<3;i++){
    const a=i*2.1,l=[1.103,.812,.599][i],x=Math.cos(a)*.104,z=Math.sin(a)*.104
    wire(p,oak,[[x,.24,z],[x*.82,l*.7,z],[x*1.22,l,z*1.57]],.019,8,8)
    const top=group(p,[x*1.22,l,z*1.57])
    for(let j=0;j<26;j++){
      const leaf=group(top,[0,-j*.0026,0],[0,j*2.4+i,0])
      const len=.214+rand()*.217, bend=.066+j*.016,wi=.018+rand()*.021
      const a=rand()*1.37-.59,up=.297-rand()*.139
      const type=Math.floor(rand()*4)
      const geo=grid(4,12,(u,v)=>{
        const w=(u-.5)*2, f=Math.sin(PI*v)**.62, xx=Math.pow(v,1.26)*(len*.74+j*.005)
        return [xx,Math.sin(v*2.51)*up-bend*v*v+Math.abs(w)*wi*.36*f,
          w*wi*(.62+.38*f)+Math.sin(v*4)*.071*a]
      })
      const m=shape(leaf,geo,art('leaves',{rect:cell(type,0,4,1,.035),kind:11,rough:.36,
        double:true,bounce:0x3a5215,color:[0xd4c99f,0x8d9f68,0xbcb778][j%3]}))
      m.rotation.z=a*.4
    }
  }
}

function bench(parent) {
  const seat=group(parent,[.691,0,.375])
  const cushion=art('vinyl',{kind:5,rough:.38,bounce:0x832213})
  for(const i of [-1,1]){
    const leg=group(seat,[i*.849,0,0])
    wire(leg,chrome,[[0,.025,.209],[0,.304,.173],[0,.36,.146],[0,.36,-.152],[0,.304,-.197],[0,.025,-.225]],.021,24,10)
    for(const j of [-1,1])cyl(leg,rubber,.026,.027,.042,0,.024,j*.217)
    wire(leg,chrome,[[0,.325,-.117],[0,.463,-.224],[0,.82,-.238]],.017,10,10)
  }
  box(seat,walnut,1.996,.054,.421,0,.356,0,.021)
  for(let i=-1;i<=1;i++){
    box(seat,cushion,.67,.112,.505,i*.676,.421,0,.046,undefined,4)
    box(seat,cushion,.67,.393,.122,i*.676,.68,-.193,.044,[-.12,0,0],4)
    for(const x of [-.151,.151])cyl(seat,{...red,color:0x61130e},.012,.012,.007,i*.676+x,.698,-.135,[H,0,0],14)
  }
  const magazine=group(seat,[.568,.484,.039],[-H,.01,-.141])
  for(let i=0;i<3;i++){
    box(magazine,ivory,.181,.247,.006,0,.005*i,.006*i,.002,[0,0,i*.046])
    plane(magazine,paper([5,4,6][i]),.183,.249,0,.005*i,.006*i+.0033,[0,0,i*.046])
  }
}

function noren(parent,x,y,z,w,h) {
  rod(parent,bronze,[x-w*.56,y+.009,z],[x+w*.56,y+.009,z],.016)
  for(let j=0;j<5;j++) {
    const form=grid(26,10,(u,v)=>{
      const a=(u+j)*TAU
      return [(j+u-2.5)*w*.2+(u-.5)*(-.009)+Math.sin(j*8)*.01*(1-v),
        (v-1)*h+.003*Math.sin(a*3)-.008*Math.sin(j*7),
        (.018*Math.cos(a*1.7)+.011*Math.sin(.7*a)+.009*Math.sin(a*3+v))*(2-v)]
    })
    shape(parent,form,art('noren',{rect:cell(j,0,5,1,.001),rough:.81,bounce:0x223158,double:true}),
      [x,y,z],null,{size:[w*.2,h]})
    for(const k of [-1,1])box(parent,0x273049,.037,.071,.023,x+(j-2)*w*.2+.117*k,y+.008,z)
  }
}

// Convert the shelf artwork's printed labels into individual rounded jars,
// lids and cartons. Each sits behind the wooden lip on its own depth plane.
function shelfStock(p) {
  const width=2.296, height=1.166
  const px=x=>width*(x/1092-.5),py=y=>1.553+height*(.5-y/546)
  const stock=(l,t,r,b,extra={})=>art('shop',{
    rect:[l/1092,1-b/546,(r-l)/1092,(b-t)/546],rough:.51,
    emission:.314,bounce:0xb97f49,...extra,
  })
  const jar=(x,top,y,half,neck,glass=true)=>{
    const lip=py(top+neck),floor=py(y),h=lip-floor
    const r=half*width/1092,cz=.328
    const surface=grid(20,12,(u,v)=>{
      const q=u*2-1
      const taper=.84+.16*Math.min(1,Math.min(v,1-v)*9)
      return [q*r,floor+v*h,Math.sqrt(Math.max(0,1-q*q))*r*taper]
    })
    shape(p,surface,stock(x-half,top+neck,x+half,y,{rough:glass?.154:.332,kind:4}),
      [px(x),0,cz])
    const cap=stock(x-half,top,x+half,top+neck,{rough:.233,metal:.36,emission:.254})
    const brim=grid(18,3,(u,v)=>{
      const q=u*2-1
      return [q*r,lip+(py(top)-lip)*v,Math.sqrt(Math.max(0,1-q*q))*(r-.002)]
    })
    shape(p,brim,cap,[px(x),0,cz])
    ring(p,glass?steel:bronze,r*.913,.0019,px(x),lip+.001,cz,[H,0,0])
    if(glass){
      ring(p,steel,r*.918,.0014,px(x),floor+.007,cz,[H,0,0])
      cyl(p,iron,r*.94,r*.94,.002,px(x),py(top)+.0001,cz,null,32)
      shape(p,surface.clone(),art('glazing',{kind:15,rough:.112,noShadow:true}),[px(x),0,cz+.0017])
    }
  }
  for(const x of [56,142,220,296])jar(x,257,382,x===56?41:35,22)
  for(const [x,w] of [[489,33],[556,27],[617,26],[679,27],[738,26]])jar(x,145,214,w,13)
  jar(1034,424,520,39,18)
  for(const [x,w,t] of [[306,28,128],[366,25,142],[422,24,151]])jar(x,t,214,w,11,false)
  const rng=random(187)
  function pile(x1,x2,y1,y2,levels=1){
    for(let i=0;i<levels;i++){
      const t=y1+(y2-y1)*i/levels,b=t+(y2-y1)/levels
      const z=.349+rng()*.025,d=(z-.32)*2
      const x=px((x1+x2)*.5), y=py((t+b)*.5), w=px(x2)-px(x1), h=py(t)-py(b)
      box(p,style(0xb89567,.58),w,h-.002,d,x,y,z,.002,undefined,1)
      plane(p,stock(x1,t,x2,b,{kind:4,rough:.376}),w-.001,h-.003,x,y,z+d*.5+.00025)
    }
  }
  for(const [a,b,t,n] of [[339,389,271,3],[391,435,271,3],[437,484,280,3],[544,577,281,4],
    [578,614,282,4],[616,665,279,4],[671,720,276,3],[726,779,324,1]])pile(a,b,t,382,n)
  for(const [a,b,t,n] of [[325,376,436,1],[381,433,433,1],[532,576,438,1],[581,616,444,1],
    [746,783,465,3],[791,828,455,3],[836,903,447,3],[908,947,446,1],[952,988,445,1]])pile(a,b,t,522,n)
  for(const [x,y,w] of [[170,348,56],[599,349,54],[887,352,54]]){
    plane(p,stock(x,y,x+w,384),px(x+w)-px(x),py(y)-py(384),px(x+w*.5),py((y+384)*.5),.433,[-.108,0,.017])
  }
}

function shop(back,lights,board) {
  const p=group(back,[-1.516,0,0])
  box(p,walnut,2.404,2.18,.267,0,1.09,.184,.017)
  plane(p,art('shop',{rough:.42,emission:.348,bounce:0x975f32}),2.296,1.166,0,1.553,.318)
  shelfStock(p)
  for(const y of [.945,1.271,1.664,2.182]) {
    board(p,walnut,2.368,.026,.145,0,y,.377,1)
    box(p,bronze,2.316,.004,.009,0,y+.005,.449)
  }
  for(const x of [-1.178,1.178]){
    box(p,oak,.068,2.201,.189,x,1.099,.366,.006)
    box(p,bronze,.004,1.117,.011,x*.984,1.558,.464)
  }
  box(p,walnut,2.53,.074,.786,0,.922,.463,.019)
  box(p,oak,2.343,.84,.647,0,.454,.406,.01)
  const front=group(p,[0,.448,.738])
  for(let j=0;j<16;j++)board(front,j%3?oak:walnut,.144,.813,.022,(j-7.5)*.147,0,0)
  for (const i of [-1,1])board(front,walnut,2.369,.064,.036,0,i*.406,.012,1)
  plane(front,paper(7),.324,.34,.73,.021,.023,[0,0,.026])
  plane(front,paper(3),.313,.317,-.327,.006,.024,[0,0,-.042])
  // Counter goods give parallax between the shelf fronts and the till.
  const rand=random(741)
  for(let i=0;i<9;i++) {
    const x=.454+i%3*.142, y=.983+Math.floor(i/3)*.048
    box(p,i%2?red:ivory,.137,.047,.112,x,y,.613,.003)
    plane(p,paper([3,6,7,3][i%4]),.135,.046,x,y,.67)
  }
  for(let i=0;i<6;i++) {
    const x=-.982+i*.111,h=.138+rand()*.03
    cyl(p,[red,ivory,bronze,iron][i%4],.047,.047,h,x,.96+h*.5,.589)
    cyl(p,chrome,.049,.049,.012,x,.961+h,.589)
    plane(p,paper(i%2?7:3),.066,.071,x,.954+h*.5,.637)
  }
  const bell=group(p,[-.15,.959,.69])
  cyl(bell,black,.069,.081,.017,0,.01,0)
  sphere(bell,chrome,.062,.049,.062,0,.024,0)
  cyl(bell,bronze,.006,.006,.043,0,.071,0)
  cyl(bell,bronze,.017,.017,.006,0,.094,0)
  box(p,iron,2.497,.139,.543,0,2.196,.268,.009)
  box(p,style(0xffca7d,.6,0,{emission:2.92,noShadow:true}),2.232,.028,.037,0,2.116,.503,.009)
  rectLight(lights,p,[0,2.092,.508],[1.1,0,0],[0,0,.034],[.56,.342,.144],.13)
  noren(p,0,2.371,.59,2.403,.466)
}

function entry(p,board) {
  box(p,walnut,1.961,2.298,.086,0,1.15,.079)
  for(const k of [-1,1]){
    const d=group(p,[k*.451,0,.132+(k+1)*.0175])
    box(d,oak,.92,2.19,.029,0,1.103,0)
    plane(d,style(0x83a6b9,.39,.07,{kind:14,emission:.255}),
      .829,1.454,0,1.409,.016)
    for(const j of [-1,0,1])board(d,walnut,.026,1.475,.026,j*.212,1.409,.032)
    for(const j of [0,1,2,3,4,5])board(d,walnut,.842,.026,.028,0,.681+j*.291,.034,1)
    box(d,bronze,.048,.2,.005,-k*.387,.955,.041,.004)
    box(d,black,.032,.141,.007,-k*.387,.955,.043,.004)
    for (const j of [-1,0,1])board(d,walnut,.188,.46,.019,j*.236,.347,.024)
  }
  board(p,walnut,2.103,.095,.243,0,2.249,.126,1)
  for(const x of [-.938,.938])board(p,walnut,.102,2.254,.233,x,1.127,.129)
  box(p,steel,1.883,.021,.164,0,.014,.209)
  box(p,{...rubber,color:0x382f2b},1.451,.013,.686,0,.008,.613,.005)
  for(let j=0;j<18;j++)box(p,0x493f33,1.362,.014,.013,0,.01,.327+j*.033)
  plane(p,paper(4),.256,.328,-.22,1.519,.202,[0,0,.019])
}

function readingLight(world) {
  const g=group(world,[-2.501,.968,.305])
  box(g,walnut,.545,.037,.461,0,-.035,-.057,.011)
  for(const x of [-.182,.182]){
    rod(g,iron,[x,-.039,.081],[x,-.389,-.247],.011)
    rod(g,iron,[x,-.049,-.18],[x,-.399,-.18],.01)
  }
  lathe(g,bronze,[[0,0],[.094,0],[.095,.008],[.086,.019],[.043,.025],[.018,.039],
    [.012,.05],[.012,.174],[.023,.184],[.024,.25]],0,-.016,0)
  ring(g,chrome,.077,.002,0,.004,0,[H,0,0])
  const glass=art('fiber',{rect:cell(1,0,2,1,.013),color:0xffcc94,kind:16,
    rough:.74,noShadow:true,emission:2.28,double:true})
  const profile=(u,v)=>{
    const r=.076+.066*(1-v)**2+.003*Math.cos(20*u*TAU)
    return [Math.sin(u*TAU)*r,.233+v*.143+.009*Math.cos(u*TAU*10)*(1-v),Math.cos(u*TAU)*r]
  }
  shape(g,grid(120,20,profile),glass)
  for(const v of [0,.97]) {
    const edge=Array.from({length:120},(_,i)=>profile(i/120,v))
    wire(g,{...bronze,rough:.5,noShadow:true},edge,.00185,150,6,true)
  }
  for(let j=0;j<3;j++)rod(g,bronze,[0,.239,0],profile(j/3,.74),.002)
  sphere(g,style(0xffeba1,.4,0,{emission:4,noShadow:true}),.047,.057,.047,0,.291,0)
  cyl(g,bronze,.079,.079,.009,0,.376,0)
  sphere(g,bronze,.018,.023,.018,0,.389,0)
  wire(g,black,[[0,-.015,-.075],[.032,-.014,-.153],[.033,-.016,-.274],[.076,-.368,-.26],[.019,-.832,-.245]],.004)
}

// A small period desk fan and the low shelf beneath the side windows.
function deskFan(left,board) {
  const stand=group(left,[.025,.785,.297])
  box(stand,walnut,1.119,.065,.48,0,-.033,0,.014)
  for(const x of [-.494,.494])for(const z of [-.169,.169])
    box(stand,walnut,.062,.744,.062,x,-.411,z,.004)
  box(stand,oak,1.064,.03,.412,0,-.523,0,.006)
  for(let i=0;i<6;i++) {
    const mag=group(stand,[-.261,-.5+i*.012,.035],[-H,0,i*.063])
    box(mag,ivory,.26,.304,.012,0,0,0)
    plane(mag,paper((i+1)%9),.263,.306,0,0,.0066)
  }
  const p=group(stand,[-.178,0,-.007],[0,-.319,0])
  const seafoam=enamel(0x78b7a7)
  box(p,black,.22,.016,.266,0,.016,0,.008)
  box(p,seafoam,.235,.047,.276,0,.039,0,.021,undefined,4)
  box(p,ivory,.147,.008,.046,0,.063,.088,.003)
  for(let i=0;i<4;i++)box(p,i===0?red:porcelain,.027,.014,.03,-.05+i*.033,.074,.089,.004)
  cyl(p,seafoam,.022,.046,.141,0,.128,-.03)
  cyl(p,chrome,.013,.013,.138,0,.246,-.03)
  cyl(p,seafoam,.028,.035,.108,0,.324,-.03)
  const head=group(p,[0,.372,.008],[-.118,0,0])
  cyl(head,seafoam,.064,.068,.135,0,0,-.067,[H,0,0],36)
  cyl(head,iron,.047,.047,.006,0,0,-.136,[H,0,0],36)
  cyl(head,chrome,.008,.008,.037,0,0,.012,[H,0,0])
  for(const r of [.053,.123,.187])ring(head,steel,r,.0026,0,0,.017+.044*(1-(r/.187)**2),null,56,6)
  ring(head,steel,.186,.003,0,0,-.012,null,56,6)
  for(let j=0;j<34;j++){
    const pivot=group(head,[0,0,0],[0,0,j/34*TAU])
    wire(pivot,steel,[[.022,0,.065],[.106,0,.055],[.178,0,.03],[.187,0,.017],[.187,0,-.011],[.169,0,-.022],[.067,0,-.034]],.0017,12,4)
  }
  const blades=dynamic(group(head,[0,0,.015]),'fan')
  for(let i=0;i<4;i++){
    const blade=grid(9,14,(u,v)=>{
      const a=(2*u-1)*Math.sin(v*PI)**.58*(.031+.029*v)
      return [.02+.149*v,a+.042*v*v,a*.291-.015*v]
    })
    shape(blades,blade,{...seafoam,rough:.33,noShadow:true,double:true},null,[0,0,H*i])
  }
  cyl(head,ivory,.035,.036,.012,0,0,.068,[H,0,0],36)
  ring(head,bronze,.035,.0023,0,0,.076)
  circle(head,art('labels',{rect:cell(2,0,4,2)}),.029,0,0,.076)
  wire(stand,black,[[-.176,.042,-.11],[-.155,.01,-.167],[.27,.006,-.198],[.327,-.055,-.237],[.312,-.722,-.247]],.0034)
  // A cup of folded play tickets and a few magazines.
  const cup=group(stand,[.306,0,.015])
  lathe(cup,porcelain,[[0,.003],[.038,.003],[.052,.116],[.044,.116],[.031,.014],[0,.014]],0,0,0)
  ring(cup,0x416785,.05,.0021,0,.102,0,[H,0,0])
  for(let i=0;i<6;i++)plane(cup,paper(5,{double:true}),.035,.069,(i-2.4)*.006,.124,i*.005,[.148*i,0,.335-i*.136])
}

export function furnishings({world,front,left,right,back,lights,frame,notice,board}) {
  soda(right,lights)
  readingLight(world)
  deskFan(left,board)
  plant(world,-2.029,0,.52,.921)
  plant(world,-3.079,0,4.04,1.16,551)

  bench(right)
  frame(right,3,.055,1.703,.768,1.048,.011)
  frame(right,5,.88,1.726,.763,1.053,-.015)
  frame(right,4,1.714,1.712,.758,1.041,.008)



  for(const x of [-1.442,1.32])board(right,walnut,.041,1.771,.048,x,1.767,.034)
  shop(back,lights,board)
  entry(group(back,[1.706,0,0]),board)
  notice(back,1,.212,1.657,.537,.572,-.029,.022)
  notice(back,8,.177,1.181,.343,.241,.022)
  notice(back,5,-2.918,1.595,.285,.492)
  frame(back,0,2.933,1.762,.416,.562,-.051,paper(6))
  notice(left,6,-1.707,1.47,.442,.576,.009,.008,true)
  notice(left,7,1.835,1.564,.481,.564,-.024,.008,true)
}
