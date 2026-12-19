import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
const root=new URL('./',import.meta.url);
const file=name=>new URL(name,root).pathname;
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
let weatherMode='valid',sourceMode='valid',badReply={ok:false,verified:false,status:'updated'};
const weather={properties:{timeseries:[{time:new Date().toISOString(),data:{instant:{details:{air_temperature:22}}}}]}};
const rss=`<rss><channel><item><title>Nueva noticia</title><link>https://www3.gobiernodecanarias.org/noticias/nueva/</link><pubDate>${new Date().toUTCString()}</pubDate></item><item><title>Duplicate with changed title</title><link>https://example.org/article/0?utm_source=feed</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
const mf=new Miniflare({workers:[
 {name:'scheduler',modules:true,scriptPath:file(process.env.SCHEDULER_FILE||'worker.js'),compatibilityDate:'2026-08-01',d1Databases:{DB:'adapter-integration'},serviceBindings:{JOB_WETTER:'weather',JOB_MELDUNGEN:'news',JOB_BUS:async()=>Response.json(badReply)}},
 {name:'weather',modules:true,scriptPath:file('weather-worker.mjs'),compatibilityDate:'2026-08-01',d1Databases:{DB:'adapter-integration'},outboundService:async request=>{assert.equal(new URL(request.url).hostname,'api.met.no');assert.equal(new URL(request.url).searchParams.get('altitude'),'270');return Response.json(weatherMode==='valid'?weather:{});}},
 {name:'news',modules:true,scriptPath:file('news-worker.mjs'),compatibilityDate:'2026-08-01',d1Databases:{DB:'adapter-integration'},serviceBindings:{NEWS_SOURCE:'source'}},
 {name:'source',modules:true,scriptPath:file('news-source-worker.mjs'),compatibilityDate:'2026-08-01',outboundService:async request=>{assert.equal(request.url,'https://www3.gobiernodecanarias.org/noticias/feed/');return new Response(rss,{status:sourceMode==='valid'?200:429});}},
 {name:'driver',modules:true,compatibilityDate:'2026-08-01',script:`export default {async fetch(request,env){const {method,args}=await request.json();return Response.json(await env.ADMIN[method](...args));}}`,serviceBindings:{ADMIN:{name:'scheduler',entrypoint:'SchedulerAdmin'}}},
]});
let scenarios=0;
try{
 const driver=await mf.getWorker('driver'),scheduler=await mf.getWorker('scheduler');
 const db=await mf.getD1Database('DB','scheduler');
 const rpc=async(method,...args)=>{const r=await driver.fetch('https://test/',{method:'POST',body:JSON.stringify({method,args})});assert.equal(r.status,200);return r.json();};
 const job=id=>db.prepare('SELECT * FROM jobs WHERE id=?').bind(id).first();
 const refresh=async id=>{assert.equal((await rpc('requestRefresh',id)).accepted,true);await scheduler.scheduled();return job(id);};
 await scheduler.scheduled();
 // Real Worker RPC -> scheduler -> weather Worker -> D1, with source fixture.
 let row=await refresh('wetter');
 assert.equal(row.status,'ok');assert.equal(row.enabled,0);assert.equal(row.refresh_requested,0);assert.equal(row.next_run,0);
 const weatherDb=await mf.getD1Database('DB','weather');
 assert.deepEqual(JSON.parse((await weatherDb.prepare("SELECT payload FROM weather_cache WHERE id='adeje'").first()).payload),weather);scenarios++;
 const before=row.last_success;await scheduler.scheduled();assert.equal((await job('wetter')).last_success,before);scenarios++;
 // Existing articles remain available even when more than 14 days old.
 const old=Array.from({length:10},(_,i)=>({title:'Bestand '+i,publishedDate:'2026-01-01',sourceUrl:'https://example.org/article/'+i,bookmarked:i===0}));
 await db.prepare('CREATE TABLE IF NOT EXISTS news_cache (id TEXT PRIMARY KEY,payload TEXT NOT NULL)').run();
 await db.prepare("INSERT INTO news_cache VALUES ('adeje',?)").bind(JSON.stringify(old)).run();
 row=await refresh('meldungen');assert.equal(row.status,'ok');assert.equal(row.enabled,0);assert.equal(row.next_run,0);
 let cached=JSON.parse((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload);
 assert.equal(cached.length,11);for(const article of old) assert.deepEqual(cached.find(a=>a.sourceUrl===article.sourceUrl),article);
 assert.equal(cached[0].publishedDate,today);scenarios++;
 row=await refresh('meldungen');assert.equal(row.status,'ok');assert.equal(JSON.parse((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload).length,11);scenarios++;
 // A successful HTTP reply without verified storage must retry, never succeed.
 for(const reply of [{ok:false,verified:false,status:'updated'},{ok:true,verified:false,status:'updated'},{ok:true,verified:true,status:'pending'}]){
  badReply=reply;await db.prepare("UPDATE jobs SET status='paused',refresh_requested=0,next_run=0 WHERE id='bus'").run();
  row=await refresh('bus');assert.equal(row.status,'retry');assert.equal(row.enabled,0);assert.equal(row.refresh_requested,1);assert.equal(row.last_success,null);scenarios++;
 }
 await rpc('control','bus','pause');
 const weatherBefore=(await db.prepare("SELECT payload FROM weather_cache WHERE id='adeje'").first()).payload;
 weatherMode='invalid';row=await refresh('wetter');assert.equal(row.status,'retry');assert.equal(row.last_success,before);assert.equal(row.enabled,0);
 assert.equal((await db.prepare("SELECT payload FROM weather_cache WHERE id='adeje'").first()).payload,weatherBefore);scenarios++;
 await rpc('control','wetter','pause');
 sourceMode='rate-limit';const newsBefore=(await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload;
 row=await refresh('meldungen');assert.equal(row.status,'retry');assert.equal(row.enabled,0);assert.equal((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload,newsBefore);scenarios++;
 await rpc('control','meldungen','pause');
 // Corrupt existing data must never be replaced with a shorter fresh feed.
 sourceMode='valid';await db.prepare("UPDATE news_cache SET payload='invalid-json' WHERE id='adeje'").run();
 row=await refresh('meldungen');assert.equal(row.status,'retry');assert.equal((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload,'invalid-json');scenarios++;
 console.log(`${scenarios} adapter integration scenarios passed: real RPC/Workers/D1, one-off execution, retention, invalid acknowledgements, failures and corrupt cache.`);
}finally{await mf.dispose();}
