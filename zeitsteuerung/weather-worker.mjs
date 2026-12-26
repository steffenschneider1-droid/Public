import {updateWeather} from './weather-adapter.mjs';
export default {
 async fetch(request,env) {
  if(request.method!=='POST'||new URL(request.url).pathname!=='/run') return new Response('Not found',{status:404});
  try {
   await env.DB.prepare("CREATE TABLE IF NOT EXISTS weather_cache (id TEXT PRIMARY KEY,payload TEXT NOT NULL,updated_at INTEGER NOT NULL)").run();
   const id='adeje';
   const result=await updateWeather({
    fetchData:async()=>{const r=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=28.1227&lon=-16.7260&altitude=270',{headers:{'User-Agent':'MeinAdeje (https://github.com/steffenschneider1-droid/Public)'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('MET HTTP '+r.status);return r.json()},
    store:async payload=>env.DB.prepare("INSERT INTO weather_cache(id,payload,updated_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at").bind(id,payload,Math.floor(Date.now()/1000)).run(),
    read:async()=> (await env.DB.prepare("SELECT payload FROM weather_cache WHERE id=?").bind(id).first())?.payload??null
   });
   return Response.json(result);
  }catch(e){return Response.json({ok:false,verified:false,error:String(e.message)},{status:503});}
 }
};
