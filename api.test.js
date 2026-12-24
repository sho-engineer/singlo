import {youtubeSearch,memoryBox,redisBox,plain} from './youtube-api.js'
import assert from 'node:assert/strict'
let handle
youtubeSearch({get(path,h){assert.equal(path,'/api/youtube');handle=h}})
async function call(query,site="same-origin"){
 const res={code:200,set(){},status(code){this.code=code;return this},json(value){this.value=value},sendStatus(code){this.code=code}}
 await handle({query,headers:{"sec-fetch-site":site}},res)
 return res
}
delete process.env.YOUTUBE_API_KEY
assert.equal((await call({q:"pop"})).code,503)
assert.equal((await call({})).value.enabled,false)
let requested
const seen=[]
globalThis.fetch=async(url,opts)=>{
 seen.push({url,opts})
 if(url.pathname.endsWith("/videos"))return Response.json({items:[{id:"abcdefghijk",contentDetails:{duration:"PT4M2S"}}]})
 requested={url,opts}
 return Response.json({items:[{id:{videoId:"abcdefghijk"},snippet:{title:"fixture",channelTitle:"test",thumbnails:{default:{url:"test"}}}},{id:{videoId:"bad"}}]})
}
process.env.YOUTUBE_API_KEY="fixture"
assert.equal((await call({q:"pop"},"cross-site")).code,403)
assert.equal((await call({q:" "})).code,400)
assert.equal((await call({})).value.enabled,true)
const result=await call({q:"米津玄師 Lemon"})
assert.equal(requested.url.hostname,"www.googleapis.com")
assert.equal(requested.url.searchParams.get("q"),"米津玄師 Lemon カラオケ")
assert.equal(requested.opts.headers["X-Goog-Api-Key"],"fixture")
assert.equal(result.value.length,1)
assert.equal(result.value[0].id,"abcdefghijk")
// 動画の長さも、いっしょに調べる。鍵はURLに入れない
assert.equal(result.value[0].sec,242)
assert.equal(seen.length,2)
assert.equal(seen[1].url.searchParams.get("id"),"abcdefghijk")
assert(seen.every(({url,opts})=>!String(url).includes("fixture")&&opts.headers["X-Goog-Api-Key"]==="fixture"))
// 同じ曲は、使い回す（表記がちがっても）。YouTube には聞きに行かない
assert.equal(plain("米津玄師　ＬＥＭＯＮ カラオケ"),"米津玄師 lemon")
assert.equal((await call({q:"米津玄師　lemon"})).value[0].id,"abcdefghijk")
assert.equal(seen.length,2)
// 同時に同じ曲をさがしても1回。別の曲を同時にさがしても、だれも断られない
const at=async(h,q,ip)=>{const res={code:200,set(){},status(code){this.code=code;return this},json(v){this.value=v},sendStatus(code){this.code=code}};await h({query:{q},ip,headers:{"sec-fetch-site":"same-origin"}},res);return res}
const make=(o)=>{let h;youtubeSearch({get(_p,f){h=f}},o);return h}
{const n={},count=async(t)=>(n[t]=(n[t]||0)+1),h=make({box:memoryBox(),count}),from=seen.length
const all=await Promise.all([..."aaaab"].map((q,i)=>at(h,"song "+q,"ip"+i)));assert(all.every((r)=>r.code===200));assert.equal(seen.length-from,4)
for(let i=0;i<14;i++)assert.equal((await at(h,"x"+i,"one")).code,200);assert.equal((await at(h,"x14","one")).code,200)
assert.deepEqual([(await at(h,"x15","one")).code,(await at(h,"x15","one")).value.error],[429,"many"]);assert.equal((await at(h,"x3","one")).code,200,"控えのある曲は、いつでも出る");assert.equal((await at(h,"x15","two")).code,200)}
{const h=make({box:memoryBox(),count:async(t)=>t.startsWith("ytday")?96:1});const r=await at(h,"new","z");assert.deepEqual([r.code,r.value.error],[429,"full"])}
{const h=make({box:{get:async()=>{throw Error("down")},set:async()=>{throw Error("down")}},count:async()=>{throw Error("down")}});assert.equal((await at(h,"down","z")).code,200,"控えが止まっても、さがせる")}
{const c=[],b=redisBox(async(x)=>(c.push(...x),["[]"]));await b.set("k","[]",9);await b.get("k");assert.deepEqual(c,[["SET","singlo:yts:k","[]","EX",9],["GET","singlo:yts:k"]])}
console.log("YouTube server fixture checks OK")
