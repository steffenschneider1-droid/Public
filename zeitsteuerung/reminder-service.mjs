import {buildPushPayload} from '@block65/webcrypto-web-push';

export const reminderTable="CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY,title TEXT NOT NULL,kind TEXT NOT NULL,due_at INTEGER NOT NULL,created_at INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'waiting',fired_at INTEGER)";
export async function ensureReminders(db){
 await db.prepare(reminderTable).run();
 const {results}=await db.prepare('PRAGMA table_info(reminders)').all();
 for(const [name,type] of [['owner','TEXT'],['completed_at','INTEGER']])if(!results.some(c=>c.name===name)){
  try{await db.prepare(`ALTER TABLE reminders ADD COLUMN ${name} ${type}`).run();}
  catch(error){if(!(await db.prepare('PRAGMA table_info(reminders)').all()).results.some(c=>c.name===name))throw error;}
 }
 await db.prepare('CREATE TABLE IF NOT EXISTS reminder_devices (owner TEXT PRIMARY KEY,subscription TEXT NOT NULL)').run();
 await db.prepare('CREATE TABLE IF NOT EXISTS reminder_deliveries (reminder_id TEXT PRIMARY KEY,sent_at INTEGER,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,last_status INTEGER)').run();
}
const validOwner=owner=>typeof owner==='string'&&/^[a-f0-9]{64}$/.test(owner);
export async function listOwned(db,owner){
 if(!validOwner(owner))throw Error('Ungültiges Gerät');
 await ensureReminders(db);
 return (await db.prepare("SELECT id,title,kind,due_at,created_at,state,fired_at FROM reminders WHERE owner=? ORDER BY state NOT IN ('waiting','due'),due_at DESC LIMIT 100").bind(owner).all()).results;
}
export async function createOwned(db,owner,{title,kind,delayMinutes,dueAt}){
 if(!validOwner(owner))return null;
 const now=Math.floor(Date.now()/1000),due=delayMinutes===null?dueAt:now+delayMinutes*60;
 if(typeof title!=='string'||!title.trim()||title.length>100||!['alarm','event'].includes(kind)
  ||(delayMinutes!==null&&(!Number.isInteger(delayMinutes)||delayMinutes<1))||!Number.isSafeInteger(due)||due<=now||due-now>366*86400)return null;
 await ensureReminders(db);
 const reminder={id:crypto.randomUUID(),title:title.trim(),kind,due_at:due,created_at:now,state:'waiting'};
 const result=await db.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at,owner) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM reminders WHERE owner=? AND state IN ('waiting','due'))<30").bind(reminder.id,reminder.title,kind,due,now,owner,owner).run();
 return result.meta.changes===1?reminder:null;
}
export async function changeOwned(db,owner,id,action){
 if(!validOwner(owner)||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return false;
 await ensureReminders(db);
 const now=Math.floor(Date.now()/1000);
 const query=action==='cancel'?"UPDATE reminders SET state='cancelled' WHERE owner=? AND id=? AND state='waiting'":action==='complete'?"UPDATE reminders SET state='completed',completed_at=? WHERE owner=? AND id=? AND (state='due' OR (state='waiting' AND due_at<=?))":null;
 if(!query)return false;
 const result=await (action==='cancel'?db.prepare(query).bind(owner,id):db.prepare(query).bind(now,owner,id,now)).run();
 return result.meta.changes===1;
}
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
async function vapidKeys(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS reminder_push_keys (id INTEGER PRIMARY KEY,public_key TEXT NOT NULL,private_key TEXT NOT NULL)').run();
 let row=await db.prepare('SELECT public_key,private_key FROM reminder_push_keys WHERE id=1').first();
 if(!row){
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const publicKey=encode(await crypto.subtle.exportKey('raw',pair.publicKey));
  const privateKey=(await crypto.subtle.exportKey('jwk',pair.privateKey)).d;
  await db.prepare('INSERT OR IGNORE INTO reminder_push_keys VALUES (1,?,?)').bind(publicKey,privateKey).run();
  row=await db.prepare('SELECT public_key,private_key FROM reminder_push_keys WHERE id=1').first();
 }
 return {publicKey:row.public_key,privateKey:row.private_key,subject:'https://privat-test.kanarenportal.workers.dev/wecker/'};
}
export async function publicPushKey(db){return (await vapidKeys(db)).publicKey;}
function safeSubscription(value){
 try{
  const u=new URL(value.endpoint);
  const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'];
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!allowed.includes(u.hostname)||value.endpoint.length>2048)return null;
  if(!/^[A-Za-z0-9_-]{87}=?$/.test(value.keys?.p256dh)||!/^[A-Za-z0-9_-]{22}={0,2}$/.test(value.keys?.auth))return null;
  return {endpoint:u.href,keys:{p256dh:value.keys.p256dh,auth:value.keys.auth},expirationTime:null};
 }catch{return null;}
}
export async function subscribe(db,owner,value){
 if(!validOwner(owner))return false;
 const subscription=safeSubscription(value);if(!subscription)return false;
 await ensureReminders(db);
 await db.prepare('INSERT INTO reminder_devices VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET subscription=excluded.subscription').bind(owner,JSON.stringify(subscription)).run();
 return true;
}
export async function unsubscribe(db,owner){
 if(!validOwner(owner))return false;
 await ensureReminders(db);
 await db.prepare('DELETE FROM reminder_devices WHERE owner=?').bind(owner).run();return true;
}
export async function pushEnabled(db,owner){
 if(!validOwner(owner))return false;
 await ensureReminders(db);
 return !!await db.prepare('SELECT owner FROM reminder_devices WHERE owner=?').bind(owner).first();
}
export async function dispatchReminders(db,now=Math.floor(Date.now()/1000),send=fetch){
 await ensureReminders(db);
 await db.prepare("UPDATE reminders SET state='due',fired_at=? WHERE state='waiting' AND due_at<=?").bind(now,now).run();
 // Daily housekeeping is independent of paused or failed data jobs. Due is not completed.
 const day=Math.floor(now/86400);
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS reminder_maintenance (id INTEGER PRIMARY KEY,last_day INTEGER NOT NULL)'),
  db.prepare('INSERT OR IGNORE INTO reminder_maintenance VALUES (1,-1)'),
  db.prepare("DELETE FROM reminder_deliveries WHERE reminder_id IN (SELECT id FROM reminders WHERE state='completed' AND due_at<? AND completed_at<?) AND EXISTS (SELECT 1 FROM reminder_maintenance WHERE id=1 AND last_day<?)").bind(now-86400,now-86400,day),
  db.prepare("DELETE FROM reminders WHERE state='completed' AND due_at<? AND completed_at<? AND EXISTS (SELECT 1 FROM reminder_maintenance WHERE id=1 AND last_day<?)").bind(now-86400,now-86400,day),
  db.prepare('UPDATE reminder_maintenance SET last_day=? WHERE id=1 AND last_day<?').bind(day,day)
 ]);
 await db.prepare("INSERT OR IGNORE INTO reminder_deliveries (reminder_id) SELECT id FROM reminders WHERE state='due' AND owner IN (SELECT owner FROM reminder_devices)").run();
 const {results}=await db.prepare("SELECT r.id,r.title,r.owner,r.due_at,d.subscription FROM reminders r JOIN reminder_devices d ON d.owner=r.owner JOIN reminder_deliveries p ON p.reminder_id=r.id WHERE r.state='due' AND p.sent_at IS NULL AND p.attempts<10 AND p.next_attempt<=? AND p.lease_until<=? ORDER BY r.due_at LIMIT 20").bind(now,now).all();
 if(!results.length)return;
 const keys=await vapidKeys(db);
 for(const reminder of results){
  const claimed=await db.prepare('UPDATE reminder_deliveries SET attempts=attempts+1,lease_until=? WHERE reminder_id=? AND sent_at IS NULL AND attempts<10 AND lease_until<=? AND next_attempt<=?').bind(now+120,reminder.id,now,now).run();
  if(!claimed.meta.changes)continue;
  let status=0;
  try{
   const subscription=safeSubscription(JSON.parse(reminder.subscription));if(!subscription)throw Error('Ungültiges Pushziel');
   const payload=await buildPushPayload({data:JSON.stringify({id:reminder.id,title:reminder.title,dueAt:reminder.due_at}),options:{ttl:3600,urgency:'high',topic:reminder.id.replaceAll('-','')}},subscription,keys);
   const response=await send(subscription.endpoint,{...payload,redirect:'manual',signal:AbortSignal.timeout(10000)});status=response.status;
   if(response.ok){await db.prepare('UPDATE reminder_deliveries SET sent_at=?,lease_until=0,last_status=? WHERE reminder_id=? AND lease_until=?').bind(now,status,reminder.id,now+120).run();continue;}
   if(status===404||status===410)await db.prepare('DELETE FROM reminder_devices WHERE owner=? AND subscription=?').bind(reminder.owner,reminder.subscription).run();
  }catch{/* Retry without logging endpoint, title, subscription or key material. */}
  await db.prepare('UPDATE reminder_deliveries SET lease_until=0,next_attempt=?,last_status=? WHERE reminder_id=? AND lease_until=?').bind(now+60,status,reminder.id,now+120).run();
 }
}
