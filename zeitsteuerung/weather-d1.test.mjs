import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
const mf=new Miniflare({modules:true,scriptPath:'zeitsteuerung/weather-worker.mjs',compatibilityDate:'2025-01-01',d1Databases:{DB:'weather-test'}});
try {
 const response=await mf.dispatchFetch('http://localhost/run',{method:'POST'});
 const result=await response.json();
 assert.equal(response.status,200,JSON.stringify(result));
 assert.equal(result.verified,true);
 const db=await mf.getD1Database('DB');
 const row=await db.prepare("SELECT payload FROM weather_cache WHERE id='adeje'").first();
 assert.ok(JSON.parse(row.payload).properties.timeseries.length);
 console.log('Local D1 storage and readback passed');
}finally{await mf.dispose()}
