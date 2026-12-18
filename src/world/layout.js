// Physical anchors are also used for movement, sound panning and the play prompt.
export const room = { left:-3.48, right:3.02, back:4.64, height:2.82 }
export const centers = [-1.035,-.122,.79]
export const crt = { height:1.224, depth:.716, tilt:-.242 }
// The same curved surface drives the mesh and the visibility check used
// before a player can lock their viewpoint.
export function glassPoint(u,v) {
  const a=u*2-1,b=v*2-1
  const k=Math.max(0,Math.abs(b)*.234-.17), r=.064
  const x=a*(.301-r+Math.sqrt(Math.max(0,r*r-k*k))-.005*b*b)
  return [x,b*(.236-.006*a*a),.026-.023*a*a-.018*b*b]
}
export const stoolZ = [1.387,1.334,1.342]
export const machines = [
  {name:'Seaside Racer', ink:0x9accad, edge:0xffebb0, accent:0xa71f14},
  {name:'Blossom Bunny', ink:0xf09991, edge:0xffd4bd, accent:0xd44442},
  {name:'Ocean Explorers', ink:0xf0c380, edge:0xffe1a6, accent:0x276083},
]
export const lamps = [
  [.376,2.389,.757,.136,0],[1.012,2.337,.796,.125,1],[1.672,2.36,.829,.141,0],
  [-2.652,2.267,.725,.177,1],[-2.411,2.3,3.834,.196,0],
  [-1.26,2.255,1.66,.148,0],
  [1.354,2.282,3.65,.178,1],[1.84,2.259,3.64,.158,0],
]
