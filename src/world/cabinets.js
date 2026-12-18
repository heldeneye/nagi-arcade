import { ExtrudeGeometry, Shape, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import {
  group,shape,box,plane,ring,cyl,wire,sphere,lathe,trim,screw,roundedCard,
  grid,cell,style,art,black,steel,chrome,bronze,iron,red,rubber,enamel,ivory,
  H,TAU,dynamic,rectLight,
} from './kit.js'
import { centers,crt,glassPoint,machines,stoolZ } from './layout.js'

// ExtrudeGeometry emits separate vertices per triangle. Smooth only the
// rounded profile, keeping the two painted sides perfectly planar.
function softenRim({attributes:{position,normal}}) {
  const normals=new Map(), shared=[]
  const q=new Vector3()
  for(let i=0;i<normal.count;i++){
    q.fromBufferAttribute(position,i)
    const key=q.x+','+q.y+','+q.z
    if(!normals.has(key))normals.set(key,new Vector3())
    const sum=normals.get(key)
    // The corner angle weights the two triangles from a rectangular face
    // equally, independent of where the diagonal happens to be.
    const j=i-i%3
    const a=new Vector3().fromBufferAttribute(position,j+(i+1)%3).sub(q)
    const b=new Vector3().fromBufferAttribute(position,j+(i+2)%3).sub(q)
    sum.addScaledVector(q.fromBufferAttribute(normal,i),a.angleTo(b))
    shared.push(sum)
  }
  for(const v of normals.values())v.normalize()
  shared.forEach(({x,y,z},i)=>normal.setXYZ(i,x,y,z))
}

// Outside cheek of a vacuum-formed cabinet. Tangent arcs ease the changes
// between the marquee hood, sloped CRT, wrist rest and the recessed kick panel.
function cheek(p,x,mat,edging) {
  const path=new Shape()
  path.moveTo(-.078,.063)
  path.lineTo(-.078,1.732)
  path.bezierCurveTo(-.078,1.78,-.114,1.818,-.162,1.827)
  path.lineTo(-.564,1.89)
  path.bezierCurveTo(-.645,1.903,-.715,1.861,-.716,1.807)
  path.lineTo(-.713,1.637)
  path.bezierCurveTo(-.712,1.594,-.685,1.585,-.678,1.555)
  path.quadraticCurveTo(-.674,1.54,-.681,1.505)
  path.lineTo(-.812,.974)
  path.quadraticCurveTo(-.824,.927,-.862,.92)
  path.lineTo(-1.046,.88)
  path.quadraticCurveTo(-1.082,.871,-1.082,.831)
  path.lineTo(-1.082,.778)
  path.bezierCurveTo(-1.082,.704,-.922,.674,-.922,.578)
  path.lineTo(-.922,.063)
  path.quadraticCurveTo(-.922,.044,-.902,.044)
  path.lineTo(-.1,.044)
  path.quadraticCurveTo(-.078,.044,-.078,.063)
  const g=new ExtrudeGeometry(path,{depth:.033,bevelThickness:.009,
    bevelSize:.009,bevelSegments:4,curveSegments:8,steps:1})
  // Planar sides get full atlases. The narrow moulding is sampled per vertex.
  const {position,normal}=g.attributes
  const flat=g.groups[0].count
  for (const side of [-1,1]) {
    const v=[],norm=[],uv=[]
    for(let i=0;i<flat;i++){
      if(normal.getZ(i)*side<0)continue
      v.push(position.getX(i),position.getY(i),position.getZ(i))
      norm.push(0,0,side)
      uv.push(1+position.getX(i)/1.12,position.getY(i)/1.92)
    }
    const face=new BufferGeometry()
    face.setAttribute('position',new Float32BufferAttribute(v,3))
    face.setAttribute('normal',new Float32BufferAttribute(norm,3))
    face.setAttribute('uv',new Float32BufferAttribute(uv,2))
    shape(p,face,mat,[x-.0165,0,0],[0,H,0],{size:[1.12,1.92],density:side*x>0?128:55})
  }
  const edge=new BufferGeometry()
  for(const [k,attr] of Object.entries(g.attributes))
    edge.setAttribute(k,new Float32BufferAttribute(attr.array.slice(flat*attr.itemSize),attr.itemSize))
  softenRim(edge)
  shape(p,edge,{...edging,kind:13},[x-.0165,0,0],[0,H,0])
  g.dispose()
}

const bezel=style(0x28201e,.365,0,{kind:1})
const darkPlastic=style(0x191315,.245,.07,{kind:1})
function monitor(p,i,lights) {
  const s=group(p,[0,crt.height,crt.depth],[crt.tilt,0,0])
  // The CRT is held by two overlapping mouldings with a real inner reveal.
  box(s,bezel,.813,.681,.128,0,0,-.084,.023)
  trim(s,bezel,[
    [.817,.68,.026,-.03],[.81,.675,.025,.012],
    [.797,.662,.024,.024],[.772,.642,.04,.026],
    [.713,.569,.069,.026],[.691,.552,.075,.022],
    [.678,.54,.074,.014],[.651,.514,.069,-.006],
  ],0,0,0,10)
  trim(s,darkPlastic,[
    [.656,.52,.069,-.007],[.642,.507,.077,.001],
    [.63,.497,.075,.003],[.615,.485,.073,-.002],
    [.599,.468,.065,-.009],[.587,.455,.06,-.018],
  ],0,0,0,12)
  const geo=grid(48,40,glassPoint)
  const glass=shape(s,geo,art('game'+i,{kind:7,rough:.11,emission:1.15,bounce:0x294c75}),
    [0,0,0])
  glass.name='screen-'+i
  // Thin vents at the top, tiny inspection and serial plates at the lower edge.
  for(let j=0;j<21;j++) box(s,rubber,.005,.019,.001,-.34+j*.01,.303,.0266)
  for(let j=0;j<2;j++) {
    const x=j===0?-.303:.298
    box(s,iron,.111,.026,.002,x,-.304,.026)
    plane(s,art('labels',{rect:cell(1+j,0,4,2)}),.106,.022,x,-.304,.0273)
  }
  for(const x of [-.365,.365]) for(const y of [-.29,.29])screw(s,x,y,.0262,.004,iron,x*9+y)
  const status=group(s,[.309,.299,.0266])
  box(status,black,.061,.017,.001,0,0,0)
  for(let j=0;j<2;j++){
    cyl(status,style(j===0?0xff3608:0xffb223,.27,0,{emission:j===0?1.843:.26}),
      .0034,.0034,.002,.014+j*.009,0,.001,[H,0,0],14)
  }
  rectLight(lights,s,[0,0,.048],[.268,0,0],[0,.204,0],
    [[.028,.021,.045],[.037,.021,.048],[.007,.029,.054]][i],.068)
}

function marquee(p,i,lights) {
  box(p,black,.816,.286,.309,0,1.717,.504,.025)
  const hood=group(p,[0,1.726,.696],[-.004,0,0])
  box(hood,bronze,.813,.282,.036,0,0,-.018,.013)
  box(hood,darkPlastic,.806,.267,.012,0,0,0,.006)
  const pane=grid(6,16,(u,v)=>[(u-.5)*.795,(v-.5)*.256,.007+.013*(1-(2*v-1)**2)])
  shape(hood,pane,art('banners',{rect:cell(0,i,1,3,.008),kind:6,emission:1.65,
    bounce:0x997249,rough:.24}))
  for (const side of [-1,1]) {
    box(hood,steel,.814,.012,.021,0,side*.135,.003,.004)
    for(const x of [-.374,.374]) screw(hood,x,side*.135,.014,.0038,iron)
  }
  box(p,black,.807,.032,.604,0,1.813,.382,.009,[.139,0,0])
  box(p,iron,.807,.01,.15,0,1.573,.62,.004)
  for(let j=0;j<15;j++)box(p,black,.004,.001,.078,-.31+.012*j,1.567,.626)
  rectLight(lights,hood,[0,0,.032],[.37,0,0],[0,.106,0],
    [[.097,.044,.012],[.106,.044,.034],[.067,.057,.031]][i],.06)
}

function controls(p,i,mat,edge) {
  const deck=group(p,[0,.889,.931],[.188,0,0])
  box(deck,mat,.827,.127,.303,0,-.074,0,.026)
  box(deck,edge,.819,.048,.295,0,-.022,-.002,.016)
  plane(deck,art('controls',{rect:cell(0,i,1,3),rough:.27,kind:4}),
    .801,.262,0,.0028,-.002,[-H,0,0],330)
  for (const x of [-.386,.386]) for (const z of [-.113,.113]) {
    const g=group(deck,[x,.0028,z],[-H,0,0])
    screw(g,0,0,0,.0058,steel,x*5+z*13)
  }
  const base=group(deck,[-.161,.004,.016])
  lathe(base,rubber,[[0,0],[.047,0],[.047,.002],[.042,.005],[.022,.006],[.014,.006],[0,.006]],0,0,0,44)
  ring(base,black,.039,.0015,0,.0055,0,[H,0,0])
  const stick=dynamic(group(base,[0,.005,0]),'stick'+i)
  cyl(stick,chrome,.009,.009,.081,0,.04,0)
  cyl(stick,rubber,.01,.013,.047,0,.022,0)
  cyl(stick,iron,.011,.011,.005,0,.066,0)
  sphere(stick,{...red,color:0xa8150f,rough:.149},.035,.035,.035,0,.093,0,40)
  ring(stick,{...red,color:0x8f100c},.0349,.00038,0,.091,0,[H,0,0],48,4)
  for(let j=0;j<3;j++) {
    const x=.04+j*.077,z=[.025,.007,.004][j]
    const b=group(deck,[x,.003,z])
    cyl(b,rubber,.032,.033,.004,0,.002,0,null,36)
    lathe(b,{...red,color:0x851712},[[.025,.003],[.032,.004],[.031,.009],[.028,.01],[.024,.009]],0,0,0,36)
    const cap=dynamic(group(b,[0,.008,0]),'button'+i+j)
    lathe(cap,j===2&&i===2?ivory:red,[[.024,-.004],[.0245,.006],[.024,.009],
      [.021,.0105],[.017,.0105],[.009,.009],[0,.0087]],0,0,0,40)
  }
  const b=group(deck,[-.318,.005,-.073])
  cyl(b,steel,.018,.02,.005,0,.003,0)
  cyl(b,black,.014,.014,.007,0,.009,0)
  circleLabel(b)
  box(deck,iron,.8,.009,.01,0,-.094,.15,.002)
}
function circleLabel(b) {
  cyl(b,ivory,.0112,.011,.001,0,.013,0)
  plane(b,art('labels',{rect:cell(0,1,4,2)}),.017,.012,0,.0136,0,[-H,0,0])
}

function coinDoor(p,i,mat) {
  box(p,mat,.81,.707,.785,0,.402,.502,.026)
  box(p,black,.816,.077,.76,0,.053,.503,.012)
  box(p,iron,.802,.009,.045,0,.094,.877,.004)
  const c=group(p,[.095,.536,.897])
  box(c,rubber,.29,.257,.016,0,0,0,.012)
  box(c,{...steel,color:0x9e8771},.282,.25,.015,0,0,.01,.008)
  box(c,iron,.246,.216,.009,0,0,.019,.005)
  box(c,{...steel,color:0xb19979},.24,.21,.008,0,0,.023,.005)
  for(const x of [-.127,.127]) for(const y of [-.11,.11]) screw(c,x,y,.019,.008,steel,x*19+y)
  box(c,bronze,.047,.088,.017,-.041,.046,.035,.005)
  box(c,black,.014,.066,.006,-.04,.049,.044,.003)
  box(c,style(0xff6018,.29,0,{emission:.92}),.003,.059,.003,-.044,.05,.048)
  plane(c,art('labels',{rect:cell(0,0,4,2)}),.108,.045,-.041,-.03,.0276)
  box(c,rubber,.049,.072,.012,.073,.037,.029,.006)
  box(c,chrome,.031,.057,.022,.073,.041,.04,.006)
  cyl(c,chrome,.021,.021,.014,.072,-.064,.032,[H,0,0])
  box(c,black,.004,.021,.003,.072,-.064,.039,0,[0,0,-.24])
  box(c,rubber,.074,.034,.015,-.042,-.079,.03,.006)
  box(c,iron,.066,.025,.012,-.042,-.077,.034,.003)
  const a=group(p,[-.265,.293,.898])
  cyl(a,iron,.027,.027,.011,0,0,0,[H,0,0])
  cyl(a,chrome,.02,.02,.016,0,0,.005,[H,0,0])
  box(a,black,.005,.024,.003,0,0,.014)
  plane(p,art('labels',{rect:cell(1+i,1,4,2),rough:.41}),.222,.076,-.244,.548,.8954,[0,0,.025])
  plane(p,art('labels',{rect:cell(3,0,4,2)}),.103,.046,.289,.165,.8954,[0,0,-.031])
  for (const y of [.159,.177,.195,.213,.231]) box(p,iron,.172,.006,.002,.022,y,.895)
}

function stool(world,i) {
  const s=group(world,[centers[i]+[.028,-.026,.055][i],0,stoolZ[i]],[0,[.21,-.13,.32][i],0])
  const seat=art('vinyl',{kind:5,rough:.213,color:0xe5a498,bounce:0x7b1d13})
  const cushion=group(s,[0,.06,0])
  cyl(cushion,black,.168,.155,.029,0,.431,0,null,48)
  ring(cushion,chrome,.171,.012,0,.443,0,[H,0,0],64,14)
  const top=grid(64,20,(u,v)=>{
    const angle=u*TAU, t=v*H
    const r=.18*Math.sin(t)
    const wrinkle=.00095*(Math.sin(31*angle)+Math.cos(19*angle))*v**5
    return [r*Math.sin(angle),.5+.029*Math.cos(t)**.72-.006*(1-v**2)**8+wrinkle,r*Math.cos(angle)]
  },true)
  const uv=top.attributes.uv, pos=top.attributes.position
  for (let j=0;j<uv.count;j++) uv.setXY(j,.5+pos.getX(j)/.36,.5+pos.getZ(j)/.36)
  shape(cushion,top,seat,undefined,undefined,{size:[.36,.36]})
  // The two welt seams shade only the very ends of the leather skirt.
  // A separate UV chart keeps their shadows from spanning its full height.
  const skirt=grid(80,5,(u,v)=>{
    const a=u*TAU, radius=.179+v*.001+.0021*Math.sin(v*Math.PI)
    return [Math.sin(a)*radius,.45+v*.05,Math.cos(a)*radius]
  })
  shape(cushion,skirt,{...seat,rect:[0,.28,3,.142]},undefined,undefined,{size:[1.13,.05],density:221})
  ring(cushion,seat,.179,.0031,0,.501,0,[H,0,0],72)
  ring(cushion,{...seat,color:0xb47a71},.179,.0016,0,.493,0,[H,0,0],72)
  ring(s,chrome,.161,.0115,0,.175,0,[H,0,0],56)
  for(let k=0;k<4;k++){
    const pivot=group(s,[0,0,0],[0,k*H+.6,0])
    wire(pivot,chrome,[[0,.025,.189],[0,.238,.165],[0,.417,.143],[0,.457,.128],[0,.48,.078]],.014,20,22)
    cyl(pivot,rubber,.0152,.018,.04,0,.0185,.19,[-.125,0,0])
    cyl(pivot,steel,.015,.015,.01,0,.042,.187,[-.125,0,0])
  }
}

export function buildArcade(world,lights) {
  machines.forEach(({ink,edge},i)=>{
    const p=group(world,[centers[i],0,0])
    const mat=enamel(ink),rim=enamel(edge)
    for(const side of [-1,1]) {
      cheek(p,.424*side,mat,{...mat,color:i===0?0xbee5c2:ink})
      roundedCard(p,art('decals',{rect:cell(i,0,3,1,.008),kind:4,rough:.39}),
        .546,1.12,.023,side*.4501,1.156,.385,[0,side*H,0])
      for(const y of [.146,.711,1.749]) {
        const f=group(p,[side*.45,y,.125],[0,side*H,0])
        screw(f,0,0,0,.005,iron,y)
      }
    }
    box(p,black,.804,1.72,.376,0,.925,.294)
    box(p,mat,.819,1.731,.057,0,.926,.11)
    box(p,black,.805,.129,.232,0,.764,.814,.015)
    coinDoor(p,i,mat)
    monitor(p,i,lights)
    marquee(p,i,lights)
    controls(p,i,mat,rim)
    stool(world,i)
  })
}
