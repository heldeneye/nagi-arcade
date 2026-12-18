import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Racer} from '../src/games/racer.js'
import {Garden} from '../src/games/garden.js'
import {Sea} from '../src/games/sea.js'

const blank={x:0,y:0,action:false,tap:false}
function run(game,frames,keys=blank){
  for(let i=0;i<frames;i++)game.update(1/120,{...blank,...keys,tap:!!keys.tap&&i===0})
}
test('driving, collision, immunity, passing, and leaving the track',()=>{
  const g=new Racer(()=>{})
  g.next=100
  run(g,120,{x:.25,action:true})
  assert(g.car>.3&&g.speed>1)
  g.traffic.push({lane:g.car,z:.05,kind:2})
  run(g,1)
  assert.equal(g.lives,2)
  run(g,8)
  assert.equal(g.lives,2)
  g.traffic.push({lane:-.59,z:-.08,kind:1})
  run(g,1)
  assert.equal(g.passed,1)
  assert(g.score>=80)
  run(g,286,{x:1})
  assert(g.lives<2)
})
test('garden jump, landing, collecting flowers and hitting a bird',()=>{
  const g=new Garden(()=>{})
  g.next=1000
  run(g,44,{tap:true,action:true})
  assert(g.y<125)
  run(g,102)
  assert.equal(g.y,185)
  g.things.push({x:g.x,y:g.y,type:7},{x:g.x,y:g.y,type:12})
  run(g,1)
  assert.equal(g.lives,2)
  assert.equal(g.chain,1)
  assert(g.score>=50)
})
test('swimming, collecting pearls, avoiding hazards and dash cooldown',()=>{
  const g=new Sea(()=>{})
  g.next=100
  g.things=[{x:g.x,y:g.y,type:11,phase:0}]
  run(g,1)
  assert.equal(g.pearls,2)
  g.things=[{x:g.x,y:g.y,type:9,phase:0}]
  run(g,1,{tap:true})
  assert.equal(g.lives,3)
  assert.equal(g.pearls,3)
  run(g,69,{x:1})
  assert(g.x>125)
  g.things=[{x:g.x,y:g.y,type:9,phase:0}]
  run(g,1,{tap:true})
  assert.equal(g.lives,2)
  run(g,100,{y:1})
  assert(g.y<=207)
})
