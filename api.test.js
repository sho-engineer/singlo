import {youtubeSearch} from './youtube-api.js'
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
assert.equal((await call({q:"pop"})).code,429)
console.log("YouTube server fixture checks OK")
