import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
const mf=new Miniflare({workers:[
{name:'scheduler',modules:true,scriptPath:'zeitsteuerung/worker.js',compatibilityDate:'2025-01-01',d1Databases:{DB:'scheduler-test'},serviceBindings:{JOB_MELDUNGEN:'news'}},
{name:'news',modules:true,scriptPath:'zeitsteuerung/news-worker.mjs',compatibilityDate:'2025-01-01',d1Databases:{DB:'news-test'},serviceBindings:{NEWS_SOURCE:'source'}},
{name:'source',modules:true,script:'export default {fetch(){return Response.json('+JSON.stringify([{title:'Test',publishedDate:today,sourceUrl:'https://example.org/news/1'}])+')}}'}
]});
try {
 const scheduler=await mf.getWorker('scheduler');
 await scheduler.scheduled();
 const db=await mf.getD1Database('DB','scheduler');
 await db.prepare("UPDATE jobs SET enabled=1,next_run=0 WHERE id='meldungen'").run();
 await scheduler.scheduled();
 const row=await db.prepare("SELECT * FROM jobs WHERE id='meldungen'").first();
 assert.equal(row.status,'ok',JSON.stringify(row));
 assert.equal(row.attempts,0);
 assert.equal(row.next_run-row.last_success,2880*60);
 const news=await mf.getD1Database('DB','news');
 assert.ok((await news.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload);
}finally{await mf.dispose()}
