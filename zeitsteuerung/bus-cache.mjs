import {updateSnapshot} from './snapshot-adapter.mjs';
export async function saveBusSnapshot(db,data) {
 await db.prepare("CREATE TABLE IF NOT EXISTS bus_cache (id TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at INTEGER NOT NULL)").run();
 return updateSnapshot({
 fetchData:async()=>data,
 validate:d=>Array.isArray(d?.stops)&&d.stops.some(s=>s.stop_code==='8030'||s.stop_id==='8030')&&['stop_times','trips','routes'].every(k=>Array.isArray(d[k])),
 store:async p=>db.prepare("INSERT INTO bus_cache(id,payload,updated_at) VALUES ('telefonica',?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at").bind(p,Math.floor(Date.now()/1000)).run(),
 read:async()=> (await db.prepare("SELECT payload FROM bus_cache WHERE id='telefonica'").first())?.payload??null
 });
}
