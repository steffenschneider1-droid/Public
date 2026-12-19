import {filterArticles} from './news-filter.mjs';
import {updateSnapshot} from './snapshot-adapter.mjs';
export async function saveNews(db,items,today) {
 if(!Array.isArray(items)) throw Error('Ungültige Meldungsdaten');
 const incoming=filterArticles(items,today,{maxAgeDays:null});
 if(!incoming.length) throw Error('Keine gültigen Meldungen');
 await db.prepare("CREATE TABLE IF NOT EXISTS news_cache (id TEXT PRIMARY KEY,payload TEXT NOT NULL)").run();
 const previous=(await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first())?.payload??null;
 const existing=previous===null?[]:JSON.parse(previous);
 if(!Array.isArray(existing)||filterArticles(existing,today,{maxAgeDays:null}).length!==existing.length) throw Error('Vorhandener Meldungsbestand nicht vollständig lesbar');
 // The cache never prunes articles. Page size, category minimums and bookmark
 // protection belong to the consumer, where the complete retained set is available.
 const articles=filterArticles([...existing,...incoming],today,{maxAgeDays:null})
  .sort((a,b)=>b.publishedDate.localeCompare(a.publishedDate)||a.sourceUrl.localeCompare(b.sourceUrl));
 return updateSnapshot({fetchData:async()=>articles,validate:d=>Array.isArray(d)&&d.length>0,store:async p=>db.prepare("INSERT INTO news_cache(id,payload) VALUES ('adeje',?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload").bind(p).run(),read:async()=> (await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first())?.payload??null});
}
