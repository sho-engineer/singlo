import assert from 'node:assert/strict'
import {songs} from './music.js'
import {pitchBoard, MINT, LAVENDER} from './pitch.js'
const s=songs[8],marks=[]
const g={beginPath(){},roundRect(x,y,w,h){this.rect={x,y,w,h}},fill(){marks.push({...this.rect,color:this.fillStyle})}}
const canvas={clientWidth:480,clientHeight:180,getContext:()=>({...g,clearRect(){marks.length=0}})}
pitchBoard(canvas,s,7,new Map(),false)
assert.equal(marks.filter(m=>m.color===MINT).length,0,'無音なら点灯しない')
assert(marks.some(m=>m.color===LAVENDER),'これから歌う音符を表示')
const hits=new Map(s.notes.slice(0,2).map(n=>[n,[{t:n.t,duration:1,hit:true,error:0}]]))
pitchBoard(canvas,s,7,hits,false)
const mint=marks.filter(m=>m.color===MINT)
assert.equal(mint.length,2)
assert(mint[0].x+mint[0].w<mint[1].x,'同音連打でも音符ごとに分かれる')
assert(mint.every(m=>m.x+m.w<=480*0.42*2+1),'再生位置より右は点灯しない')
pitchBoard(canvas,s,30,hits,false)
assert(!marks.some(m=>m.color===MINT),'通り過ぎた区間は画面外へ流れる')
console.log('independent notes, silence, scrolling OK')
