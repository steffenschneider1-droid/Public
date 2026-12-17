import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
const mf=new Miniflare({workers:[
{name:'scheduler',modules:true,scriptPath:'zeitsteuerung/worker.js',compatibilityDate:'2025-01-01',d1Databases:{DB:'scheduler-test'},serviceBindings:{JOB_WETTER:'weather'}},
{name:'weather',modules:true,scriptPath:'zeitsteuerung/weather-worker.mjs',compatibilityDate:'2025-01-01',d1Databases:{DB:'weather-test'}}
]});
try {
 const scheduler=await mf.getWorker('scheduler');
 await scheduler.scheduled();
 const db=await mf.getD1Database('DB','scheduler');
 const cleanup=await db.prepare("SELECT * FROM jobs WHERE id='wecker_bereinigung'").first();
 assert.equal(cleanup.status,'ok');
 assert.equal(cleanup.next_run-cleanup.last_success,86400);
 assert.equal((await db.prepare("SELECT enabled FROM jobs WHERE id='bus'").first()).enabled,0);
 assert.equal((await db.prepare("SELECT enabled FROM jobs WHERE id='meldungen_adeje'").first()).enabled,0);
 await db.prepare("UPDATE jobs SET enabled=1,next_run=0 WHERE id='wetter'").run();
 await scheduler.scheduled();
 const row=await db.prepare("SELECT * FROM jobs WHERE id='wetter'").first();
 assert.equal(row.status,'ok',JSON.stringify(row));
 assert.equal(row.attempts,0);
 assert.equal(row.next_run-row.last_success,3600);
 const weather=await mf.getD1Database('DB','weather');
 assert.ok((await weather.prepare("SELECT payload FROM weather_cache WHERE id='adeje'").first()).payload);
}finally{await mf.dispose()}
