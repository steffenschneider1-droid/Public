import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
const root=new URL('../',import.meta.url),privateWorker=process.env.PRIVATE_WORKER_PATH||new URL('Private/deploy/privat-test-worker.js',root).pathname;
let sendStatus=201,pushCalls=0,adapterCalls=0;
const mf=new Miniflare({workers:[
 {name:'scheduler',modules:true,scriptPath:new URL('./deploy/zeitsteuerung-worker.js',import.meta.url).pathname,compatibilityDate:'2026-08-01',d1Databases:{DB:'alarm22-integration'},serviceBindings:{JOB_WETTER:async()=>{adapterCalls++;return Response.json({ok:true,verified:true,status:'updated'});}},outboundService:async request=>{
  assert.equal(new URL(request.url).hostname,'fcm.googleapis.com');pushCalls++;
  assert.match(request.headers.get('authorization'),/^vapid t=/);assert.equal(request.headers.get('content-encoding'),'aes128gcm');
  const body=await request.arrayBuffer();assert.ok(body.byteLength>100);return new Response(null,{status:sendStatus});
 }},
 {name:'private',modules:true,script:readFileSync(privateWorker,'utf8'),compatibilityDate:'2026-08-01',bindings:{AUTH_USER:'test',AUTH_PASSWORD:'only-for-tests-long-password-123'},serviceBindings:{SCHEDULER:{name:'scheduler',entrypoint:'SchedulerAdmin'}}},
 {name:'driver',modules:true,compatibilityDate:'2026-08-01',script:`export default {async fetch(r,env){const {method,args}=await r.json();return Response.json(await env.ADMIN[method](...args));}}`,serviceBindings:{ADMIN:{name:'scheduler',entrypoint:'SchedulerAdmin'}}}
].sort((a,b)=>a.name==='private'?-1:b.name==='private'?1:0)});
try{
 const web={fetch:(...args)=>mf.dispatchFetch(...args)},scheduler=await mf.getWorker('scheduler'),driver=await mf.getWorker('driver'),db=await mf.getD1Database('DB','scheduler');
 const origin='https://private.example';
 const rpc=async(method,...args)=>{const r=await driver.fetch(origin,{method:'POST',body:JSON.stringify({method,args})});assert.equal(r.status,200);return r.json();};
 const initial=await web.fetch(origin+'/wecker/');assert.equal(initial.status,200);assert.ok(!initial.headers.has('WWW-Authenticate'));assert.match(initial.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/);
 const cookie=initial.headers.get('Set-Cookie').split(';')[0],html=await initial.text();assert.match(html,/Wecker starten/);assert.match(html,/id="alarm-accepted"/);assert.match(html,/Analoge Uhr/);assert.match(html,/Gerätebenachrichtigung einschalten/);
 const other=(await web.fetch(origin+'/wecker/')).headers.get('Set-Cookie').split(';')[0];assert.notEqual(cookie,other);
 const call=(path,body,device=cookie,extra={})=>web.fetch(origin+'/wecker/api/'+path,{method:body===undefined?'GET':'POST',headers:{Cookie:device,...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'}),...extra},body:body===undefined?undefined:JSON.stringify(body)});
 assert.equal((await web.fetch(origin+'/hintergrundauftraege/')).status,401,'Management protection remains active');
 assert.equal((await web.fetch(origin+'/zeitsteuerung/wecker/alt/')).status,401);
 const oldLink=await web.fetch(origin+'/zeitsteuerung/wecker/',{redirect:'manual'});assert.equal(oldLink.status,303);assert.equal(oldLink.headers.get('Location'),'/wecker/');
 assert.equal((await web.fetch(origin+'/wecker/api/state')).status,401);
 assert.equal((await call('create',{title:'x',kind:'alarm',hours:'0',minutes:'1'},cookie,{Origin:'https://other.example'})).status,403);
 assert.equal((await call('create',{title:'x',kind:'alarm',hours:'0',minutes:'0'})).status,400);
 assert.equal((await call('create',{title:'x',kind:'alarm',hours:'0',minutes:'60'})).status,400);
 assert.equal((await call('create',null)).status,400);
 const created=await call('create',{title:'Testwecker',kind:'alarm',hours:'0',minutes:'1'});assert.equal(created.status,201);const accepted=await created.json();assert.ok(accepted.serverTime);assert.ok(accepted.reminder.due_at*1000>accepted.serverTime);
 const id=accepted.reminder.id;
 assert.equal((await (await call('state')).json()).reminders.length,1);
 assert.equal((await (await call('state',undefined,other)).json()).reminders.length,0);
 assert.equal((await call('change',{id,action:'cancel'},other)).status,409,'Another device cannot change this alarm');
 assert.equal((await call('change',{id,action:'complete'})).status,409,'Future alarms cannot be marked completed by accident');
 const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
 const b64=bytes=>Buffer.from(bytes).toString('base64url');
 const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/test-only',keys:{p256dh:b64(await crypto.subtle.exportKey('raw',pair.publicKey)),auth:b64(crypto.getRandomValues(new Uint8Array(16)))}};
 assert.equal((await call('subscribe',{subscription:{...subscription,endpoint:'https://127.0.0.1/private'}})).status,400,'No arbitrary push fetch targets');
 const key1=await (await call('key')).json(),key2=await (await call('key')).json();assert.equal(key1.publicKey,key2.publicKey);assert.equal(key1.publicKey.length,87);assert.ok(!('privateKey' in key1));
 assert.equal((await call('subscribe',{subscription})).status,200);
 const now=Math.floor(Date.now()/1000);
 await db.prepare('UPDATE reminders SET due_at=? WHERE id=?').bind(now-1,id).run();
 await scheduler.scheduled();assert.equal(pushCalls,1);
 let reminder=await db.prepare('SELECT * FROM reminders WHERE id=?').bind(id).first();assert.equal(reminder.state,'due');
 await scheduler.scheduled();assert.equal(pushCalls,1,'A confirmed send is not repeated every minute');
 assert.equal((await call('change',{id,action:'complete'})).status,200);reminder=await db.prepare('SELECT * FROM reminders WHERE id=?').bind(id).first();assert.equal(reminder.state,'completed');assert.ok(reminder.completed_at);
 const retried=await (await call('create',{title:'Retry',kind:'alarm',hours:'0',minutes:'1'})).json();await db.prepare('UPDATE reminders SET due_at=? WHERE id=?').bind(now-1,retried.reminder.id).run();
 sendStatus=503;await scheduler.scheduled();let delivery=await db.prepare('SELECT * FROM reminder_deliveries WHERE reminder_id=?').bind(retried.reminder.id).first();assert.equal(delivery.sent_at,null);assert.equal(delivery.attempts,1);
 await db.prepare('UPDATE reminder_deliveries SET next_attempt=0 WHERE reminder_id=?').bind(retried.reminder.id).run();sendStatus=201;await scheduler.scheduled();delivery=await db.prepare('SELECT * FROM reminder_deliveries WHERE reminder_id=?').bind(retried.reminder.id).first();assert.ok(delivery.sent_at);assert.equal(delivery.attempts,2);
 // Housekeeping does not depend on bus activation or adapter success.
 const seed=async(id,state,due,completed)=>db.prepare('INSERT INTO reminders (id,title,kind,due_at,created_at,state,completed_at) VALUES (?,?,?,?,?,?,?)').bind(id,id,'alarm',due,now-200000,state,completed).run();
 await seed('old-due','due',now-200000,null);await seed('old-completed','completed',now-200000,now-100000);await seed('just-completed','completed',now-200000,now);await seed('future','waiting',now+200000,null);
 await db.prepare('UPDATE reminder_maintenance SET last_day=-1').run();
 await scheduler.scheduled();
 const exists=id=>db.prepare('SELECT id FROM reminders WHERE id=?').bind(id).first();
 assert.equal(await exists('old-completed'),null);assert.ok(await exists('old-due'));assert.ok(await exists('just-completed'));assert.ok(await exists('future'));
 await seed('same-day','completed',now-200000,now-100000);await scheduler.scheduled();assert.ok(await exists('same-day'),'Cleanup runs only once per day');
 // The previous independent one-off weather bridge is still available and inactive.
 assert.equal((await rpc('requestRefresh','wetter')).accepted,true);await scheduler.scheduled();assert.equal(adapterCalls,1);const job=await db.prepare("SELECT * FROM jobs WHERE id='wetter'").first();assert.equal(job.enabled,0);assert.equal(job.status,'ok');
 const expired=await (await call('create',{title:'Expired subscription',kind:'alarm',hours:'0',minutes:'1'})).json();await db.prepare('UPDATE reminders SET due_at=? WHERE id=?').bind(now-1,expired.reminder.id).run();sendStatus=410;await scheduler.scheduled();assert.equal((await db.prepare('SELECT * FROM reminder_devices').all()).results.length,0);
 console.log('Wecker integration passed: isolated devices, protected management, validated acceptance, server time, real D1 migration, push encryption/library delivery, retries/no repeated sends, expired subscriptions, safe daily cleanup and inactive one-off weather refresh.');
}finally{await mf.dispose();}
