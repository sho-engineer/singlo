import assert from 'node:assert/strict'
import {songs} from './music.js'
import {pitchBoard} from './pitch.js'
const s=songs[8],marks=[]
const g={beginPath(){},roundRect(x,y,w,h){this.rect={x,y,w,h}},fill(){marks.push({...this.rect,color:this.fillStyle})}}
const canvas={clientWidth:480,clientHeight:180,getContext:()=>({...g,clearRect(){marks.length=0}})}
pitchBoard(canvas,s,7,new Map(),false)
assert.equal(marks.filter(m=>m.color==='#ffd34f').length,0)
const hits=new Map(s.notes.slice(0,2).map(n=>[n,[{t:n.t,duration:1,hit:true}]]))
pitchBoard(canvas,s,7,hits,false)
const gold=marks.filter(m=>m.color==='#ffd34f')
assert.equal(gold.length,2)
assert(gold[0].x+gold[0].w<gold[1].x)
pitchBoard(canvas,s,12,hits,false)
assert(!marks.some(m=>m.color==='#ffd34f'))
console.log('independent notes, silence, phrase reset OK')
