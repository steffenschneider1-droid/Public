import {filterArticles} from './news-filter.mjs';
import {updateSnapshot} from './snapshot-adapter.mjs';
export async function saveNews(db,items,today) {
 if(!Array.isArray(items)) throw Error('Ungültige Meldungsdaten');
 const articles=filterArticles(items,today);
 if(!articles.length) throw Error('Keine gültigen aktuellen Meldungen');
 await db.prepare("CREATE TABLE IF NOT EXISTS news_cache (id TEXT PRIMARY KEY,payload TEXT NOT NULL)").run();
 return updateSnapshot({fetchData:async()=>articles,validate:d=>Array.isArray(d)&&d.length>0,store:async p=>db.prepare("INSERT INTO news_cache(id,payload) VALUES ('adeje',?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload").bind(p).run(),read:async()=> (await db.prepare("SELECT payload FROM news_cache WHERE id='adeje'").first())?.payload??null});
}
