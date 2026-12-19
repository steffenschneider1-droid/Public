import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
const root=new URL('./',import.meta.url);
let reply={ok:true,verified:true,status:'updated'},mode='json',calls=0;
const mf=new Miniflare({workers:[
 {name:'scheduler',modules:true,scriptPath:new URL(process.env.SCHEDULER_FILE||'worker.js',root).pathname,compatibilityDate:'2026-08-01',d1Databases:{DB:'site-weather-bridge'},outboundService:async request=>{calls++;assert.equal(request.url,'https://teneriffa-tagblick.sugaryhawk514.chatgpt.site/api/weather?part=weather&verify=1');assert.equal(request.method,'GET');return mode==='json'?Response.json(reply):new Response('<html>unavailable</html>');}},
 {name:'driver',modules:true,compatibilityDate:'2026-08-01',script:`export default {async fetch(request,env){const {method,args}=await request.json();return Response.json(await env.ADMIN[method](...args));}}`,serviceBindings:{ADMIN:{name:'scheduler',entrypoint:'SchedulerAdmin'}}},
]});
try{
 const driver=await mf.getWorker('driver'),scheduler=await mf.getWorker('scheduler'),db=await mf.getD1Database('DB','scheduler');
 const rpc=async(method,...args)=>{const r=await driver.fetch('https://test/',{method:'POST',body:JSON.stringify({method,args})});assert.equal(r.status,200);return r.json();};
 const job=()=>db.prepare("SELECT * FROM jobs WHERE id='wetter'").first();
 const refresh=async()=>{assert.equal((await rpc('requestRefresh','wetter')).accepted,true);await scheduler.scheduled();return job();};
 await scheduler.scheduled();const jobs=await rpc('listJobs');assert.equal(jobs.find(j=>j.id==='wetter').adapter_ready,true);assert.equal(jobs.find(j=>j.id==='bus').adapter_ready,false);assert.equal(jobs.find(j=>j.id==='meldungen').adapter_ready,false);
 let row=await refresh();assert.equal(row.status,'ok');assert.equal(row.enabled,0);assert.equal(row.next_run,0);assert.equal(calls,1);
 await scheduler.scheduled();assert.equal(calls,1);
 reply={ok:true,verified:true,status:'unchanged'};row=await refresh();assert.equal(row.status,'ok');const success=row.last_success;
 reply={ok:false,verified:false,error:'storage unavailable'};row=await refresh();assert.equal(row.status,'retry');assert.equal(row.last_success,success);assert.equal(row.enabled,0);
 await rpc('control','wetter','pause');mode='html';row=await refresh();assert.equal(row.status,'retry');assert.equal(row.last_success,success);
 console.log('Site weather bridge: no extra binding, correct endpoint, one-off execution, reused data, failed storage and invalid HTML passed.');
}finally{await mf.dispose();}
