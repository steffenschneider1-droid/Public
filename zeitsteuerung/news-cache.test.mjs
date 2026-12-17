import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
import {saveNews} from './news-cache.mjs';
const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'news-test'}});
try {
 const db=await mf.getD1Database('DB'),today='2026-12-17';
 const a={title:'Test',publishedDate:today,sourceUrl:'https://example.org/news/1'};
 const items=[a,{...a,sourceUrl:a.sourceUrl+'?utm_source=test'},{...a,publishedDate:'2026-12-01'},{...a,sourceUrl:'http://example.org/news/2'}];
 assert.equal((await saveNews(db,items,today)).status,'updated');
 assert.equal((await saveNews(db,items,today)).status,'unchanged');
 await assert.rejects(saveNews(db,[],today));
 assert.deepEqual(JSON.parse((await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first()).payload),[a]);
 console.log('News D1 checks passed');
}finally{await mf.dispose()}
