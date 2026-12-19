import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
let adapterCalls=0;
let fail=false;
const mf=new Miniflare({workers:[
 {name:'scheduler',modules:true,scriptPath:new URL('./deploy/zeitsteuerung-worker.js',import.meta.url).pathname,compatibilityDate:'2026-08-01',d1Databases:{DB:'refresh-regression'},serviceBindings:{JOB_WETTER:async()=>{adapterCalls++;return Response.json({ok:true,verified:true,status:'updated'},{status:fail?503:200});}}},
 {name:'driver',modules:true,compatibilityDate:'2026-08-01',script:`export default {async fetch(request,env){const {method,args}=await request.json();return Response.json(await env.ADMIN[method](...args));}}`,serviceBindings:{ADMIN:{name:'scheduler',entrypoint:'SchedulerAdmin'}}}
]});
try {
 const driver=await mf.getWorker('driver');
 const scheduler=await mf.getWorker('scheduler');
 const db=await mf.getD1Database('DB','scheduler');
 const rpc=async(method,...args)=>{const r=await driver.fetch('https://test/',{method:'POST',body:JSON.stringify({method,args})});assert.equal(r.status,200);return r.json();};
 // Upgrade the pre-existing production schema, preserving job state and interval.
 await db.prepare("CREATE TABLE jobs (id TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 0,interval_minutes INTEGER NOT NULL,next_run INTEGER NOT NULL DEFAULT 0,attempts INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'paused',lease_until INTEGER NOT NULL DEFAULT 0,last_error TEXT,last_success INTEGER)").run();
 await db.prepare("INSERT INTO jobs(id,interval_minutes,last_success) VALUES ('wetter',60,123)").run();
 const list=await rpc('listJobs');
 assert.equal(list[0].refresh_requested,0);assert.equal(list[0].last_success,123);assert.equal(list[0].adapter_ready,true);
 const job=()=>db.prepare("SELECT * FROM jobs WHERE id='wetter'").first();
 assert.equal((await rpc('requestRefresh','wetter')).accepted,true);
 assert.equal((await job()).enabled,0);
 assert.equal((await rpc('requestRefresh','wetter')).accepted,false,'No repeated queue reset');
 await scheduler.scheduled();
 let row=await job();assert.equal(adapterCalls,1);assert.equal(row.enabled,0);assert.equal(row.refresh_requested,0);assert.equal(row.status,'ok');assert.equal(row.next_run,0);
 await scheduler.scheduled();assert.equal(adapterCalls,1,'One-off job must not recur');
 // Transient failures retry a one-off job without activating recurrence.
 fail=true;await rpc('requestRefresh','wetter');await scheduler.scheduled();
 row=await job();assert.equal(row.enabled,0);assert.equal(row.refresh_requested,1);assert.equal(row.status,'retry');assert.equal(row.attempts,1);
 await db.prepare("UPDATE jobs SET next_run=0 WHERE id='wetter'").run();fail=false;await scheduler.scheduled();
 row=await job();assert.equal(row.enabled,0);assert.equal(row.status,'ok');assert.equal(row.next_run,0);
 // Recurring jobs remain recurring after manual refresh.
 await rpc('control','wetter','start');await rpc('requestRefresh','wetter');await scheduler.scheduled();
 row=await job();assert.equal(row.enabled,1);assert.equal(row.next_run-row.last_success,3600);
 // Leases, missing adapters and deleted jobs must refuse refresh.
 await db.prepare("UPDATE jobs SET lease_until=?,next_run=0 WHERE id='wetter'").bind(Math.floor(Date.now()/1000)+120).run();
 assert.equal((await rpc('requestRefresh','wetter')).accepted,false);
 assert.equal((await rpc('requestRefresh','bus')).reason,'Datenadapter fehlt');
 await db.prepare("UPDATE jobs SET lease_until=0 WHERE id='wetter'").run();await rpc('control','wetter','delete');
 assert.equal((await rpc('requestRefresh','wetter')).accepted,false);
 await db.prepare("UPDATE jobs SET status='paused',enabled=0 WHERE id='wetter'").run();await rpc('requestRefresh','wetter');await rpc('control','wetter','pause');
 row=await job();assert.equal(row.refresh_requested,0);assert.equal(row.next_run,0);
 // Final failed attempt clears the one-off request and disables recurring execution.
 await rpc('requestRefresh','wetter');await db.prepare("UPDATE jobs SET attempts=98 WHERE id='wetter'").run();fail=true;await scheduler.scheduled();
 row=await job();assert.equal(row.attempts,99);assert.equal(row.enabled,0);assert.equal(row.refresh_requested,0);assert.equal(row.status,'error');assert.equal(row.next_run,0);
 console.log('Einmalige Aktualisierung: Migration, Pause, Erfolg, Wiederholung, Intervall, Sperre, fehlender Adapter, Löschen, Abbruch und Versuchslimit bestanden.');
} finally {await mf.dispose();}

