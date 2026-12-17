import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {saveNews} from './news-cache.mjs';
const items=JSON.parse(readFileSync('/tmp/news-test.json','utf8'));
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'news-live'}});
try {
 const db=await mf.getD1Database('DB');
 assert.equal((await saveNews(db,items,today)).status,'updated');
 assert.equal((await saveNews(db,items,today)).status,'unchanged');
 const saved=JSON.parse((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload);
 assert.ok(saved.length>0);
 console.log('Verified live articles:',saved.length);
}finally{await mf.dispose()}
