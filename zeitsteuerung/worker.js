import { WorkerEntrypoint } from "cloudflare:workers";
import { verifyAdapterResponse } from "./adapter-contract.mjs";
import {ensureReminders,listOwned,createOwned,changeOwned,publicPushKey,subscribe,unsubscribe,pushEnabled,dispatchReminders} from "./reminder-service.mjs";

const siteWeatherUrl = "https://teneriffa-tagblick.sugaryhawk514.chatgpt.site/api/weather?part=weather&verify=1";
function jobAdapter(env,id) {
 const bound=env["JOB_"+id.toUpperCase()];
 if(bound) return bound;
 // Refresh the actual Site cache. A separate DB would not update the page.
 return id==="wetter"?{fetch:()=>fetch(siteWeatherUrl,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(60000)})}:null;
}

const reminderTable = "CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, due_at INTEGER NOT NULL, created_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', fired_at INTEGER)";

const jobsTable = "CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, interval_minutes INTEGER NOT NULL, next_run INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'paused', lease_until INTEGER NOT NULL DEFAULT 0, last_error TEXT, last_success INTEGER, refresh_requested INTEGER NOT NULL DEFAULT 0)";
async function ensureJobs(db) {
 await db.prepare(jobsTable).run();
 const {results}=await db.prepare("PRAGMA table_info(jobs)").all();
 if(!results.some(column=>column.name==="refresh_requested")) {
   try { await db.prepare("ALTER TABLE jobs ADD COLUMN refresh_requested INTEGER NOT NULL DEFAULT 0").run(); }
   catch(error) {
     const check=await db.prepare("PRAGMA table_info(jobs)").all();
     if(!check.results.some(column=>column.name==="refresh_requested")) throw error;
   }
 }
}

const reminderFields = "id,title,kind,due_at,created_at,state,fired_at";

export class SchedulerAdmin extends WorkerEntrypoint {
 async deviceReminders(owner){return listOwned(this.env.DB,owner);}
 async createDeviceReminder(owner,input){return createOwned(this.env.DB,owner,input);}
 async changeDeviceReminder(owner,id,action){return changeOwned(this.env.DB,owner,id,action);}
 async devicePushKey(){return publicPushKey(this.env.DB);}
 async subscribeDevice(owner,input){return subscribe(this.env.DB,owner,input);}
 async unsubscribeDevice(owner){return unsubscribe(this.env.DB,owner);}
 async devicePushEnabled(owner){return pushEnabled(this.env.DB,owner);}

 async listReminders() {
   await ensureReminders(this.env.DB);
   const {results}=await this.env.DB.prepare("SELECT "+reminderFields+" FROM reminders WHERE owner IS NULL ORDER BY state!='waiting', CASE WHEN state='waiting' THEN due_at END, due_at DESC LIMIT 100").all();
   return results;
 }
 async getReminder(id) {
   await ensureReminders(this.env.DB);
   return this.env.DB.prepare("SELECT "+reminderFields+" FROM reminders WHERE id=? AND owner IS NULL AND state!='cancelled'").bind(id).first();
 }
 async createReminder({title,kind,delayMinutes,dueAt}) {
   const now=Math.floor(Date.now()/1000);
   const due=delayMinutes===null?dueAt:now+delayMinutes*60;
   if(typeof title!=="string" || !title.trim() || title.length>100 || !["alarm","event"].includes(kind)
     || (delayMinutes!==null && (!Number.isInteger(delayMinutes) || delayMinutes<1))
     || !Number.isSafeInteger(due) || due<=now || due-now>366*86400) return false;
   await ensureReminders(this.env.DB);
   await this.env.DB.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at) VALUES (?,?,?,?,?)")
     .bind(crypto.randomUUID(),title.trim(),kind,due,now).run();
   return true;
 }
 async cancelReminder(id) {
   await ensureReminders(this.env.DB);
   const result=await this.env.DB.prepare("UPDATE reminders SET state='cancelled' WHERE id=? AND owner IS NULL AND state='waiting'").bind(id).run();
   return result.meta.changes===1;
 }

 async control(id,action) {
   if(!["retrytest","wetter","bus","meldungen"].includes(id) || !["start","pause","delete"].includes(action)) throw new Error("Ungültige Aktion");
   if(action==="start" && id!=="retrytest" && !jobAdapter(this.env,id)) return false;
   await ensureJobs(this.env.DB);
   const now=Math.floor(Date.now()/1000);
   const q=action==="start"?"UPDATE jobs SET enabled=1,refresh_requested=0,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND lease_until<=?":action==="delete"?"UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='deleted' WHERE id=? AND lease_until<=?":"UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='paused' WHERE id=? AND lease_until<=?";
   const stmt=this.env.DB.prepare(q);
   const result=await (action==="start"?stmt.bind(now,id,now):stmt.bind(id,now)).run();
   return result.meta.changes===1;
 }

 async requestRefresh(id) {
   if(!["wetter","bus","meldungen"].includes(id)) throw new Error("Ungültiger Auftrag");
   if(!jobAdapter(this.env,id)) return {accepted:false,reason:"Datenadapter fehlt"};
   await ensureJobs(this.env.DB);
   const now=Math.floor(Date.now()/1000);
   const result=await this.env.DB.prepare("UPDATE jobs SET refresh_requested=1,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND status!='deleted' AND refresh_requested=0 AND lease_until<=?").bind(now,id,now).run();
   return {accepted:result.meta.changes===1,reason:result.meta.changes===1?null:"Auftrag fehlt, läuft bereits oder ist vorgemerkt"};
 }

 async listJobs() {
   await ensureJobs(this.env.DB);
   const {results}=await this.env.DB.prepare("SELECT id,enabled,refresh_requested,interval_minutes,next_run,attempts,status,last_success,last_error FROM jobs WHERE status!='deleted' ORDER BY id").all();
   return results.map(job=>({...job,adapter_ready:job.id==="systemtest"||job.id==="retrytest"||Boolean(jobAdapter(this.env,job.id))}));
 }
}
export default {
 async fetch(request,env) {
   const url=new URL(request.url);
   if(url.pathname==="/" || url.pathname==="/anzeige") {
     let last=null;
     try {last=(await env.DB.prepare("SELECT last_success FROM jobs WHERE id='systemtest'").first())?.last_success??null;} catch {}
     const now=Date.now();
     const fmt=t=>new Intl.DateTimeFormat("de-DE",{timeZone:"Atlantic/Canary",dateStyle:"full",timeStyle:"medium"}).format(t);
     const fresh=last!==null && now-last*1000<180000;
     return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="30"><title>Zeitsteuerung</title><style>:root{color-scheme:light dark}body{font:1.1rem/1.6 system-ui;max-width:42rem;margin:auto;padding:1rem}dt{font-weight:bold}dd{margin:0 0 1rem}</style><h1>Zeitsteuerung</h1><dl><dt>Serverzeit (Kanaren)</dt><dd>${fmt(now)}</dd><dt>Letzter automatischer Test</dt><dd>${last===null?"Noch nicht bestätigt":fmt(last*1000)}</dd><dt>Status</dt><dd>${fresh?"Aktueller Test erfolgreich":"Automatische Ausführung nicht bestätigt"}</dd><dt>Nächster erwarteter Minutentermin</dt><dd>${fmt((Math.floor(now/60000)+1)*60000)}</dd></dl><p>Anzeige wird alle 30 Sekunden aktualisiert.</p><p><a href="/anzeige">Jetzt aktualisieren</a></p></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
   }
   if(url.pathname==="/teststatus") {
     try {
       const row=await env.DB.prepare("SELECT last_success FROM jobs WHERE id='systemtest'").first();
       return Response.json({last_success:row?.last_success??null,utc:new Date().toISOString()},{headers:{"Cache-Control":"no-store"}});
     } catch { return Response.json({status:"pending"},{status:503,headers:{"Cache-Control":"no-store"}}); }
   }
   if(url.pathname==="/zeit") return Response.json({utc:new Date().toISOString(),zone:"Atlantic/Canary"},{headers:{"Cache-Control":"no-store"}});
   return new Response("Not found",{status:404});
 },
 async scheduled(event,env) {
   if(!env.DB) return;
   await ensureJobs(env.DB);
   await env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('wetter',60),('bus',1440),('meldungen',2880)").run();
   const now=Math.floor(Date.now()/1000);
   await dispatchReminders(env.DB,now);
   await env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('retrytest',1)").run();
   await env.DB.prepare("INSERT INTO jobs(id,enabled,interval_minutes,next_run,status,last_success) VALUES ('systemtest',0,1,0,'ok',?) ON CONFLICT(id) DO UPDATE SET last_success=excluded.last_success,status='ok'").bind(now).run();
   await env.DB.prepare("UPDATE jobs SET enabled=0,refresh_requested=0,next_run=0,status='error',last_error='Letzter Versuch abgelaufen',lease_until=0 WHERE status='running' AND attempts>=99 AND lease_until<=?").bind(now).run();
   const {results}=await env.DB.prepare("SELECT id,attempts FROM jobs WHERE (enabled=1 OR refresh_requested=1) AND next_run<=? AND lease_until<=? AND attempts<99").bind(now,now).all();
   for(const {id,attempts} of results){
     const claim=await env.DB.prepare("UPDATE jobs SET lease_until=?, attempts=attempts+1,status='running' WHERE id=? AND (enabled=1 OR refresh_requested=1) AND next_run<=? AND lease_until<=? AND attempts<99").bind(now+120,id,now,now).run();
     if(!claim.meta.changes) continue;
     try {
       if(id==="retrytest"){
         if(attempts<2) throw new Error("Absichtlicher Testfehler");
         await env.DB.prepare("UPDATE jobs SET enabled=0,status='ok',last_success=?,next_run=0,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now,id,now+120).run();
         continue;
       }
       const target=jobAdapter(env,id);
       if(!target) throw new Error("Datenadapter fehlt");
       const res=await target.fetch("https://internal/run",{method:"POST",signal:AbortSignal.timeout(20000)});
       await verifyAdapterResponse(res);
       await env.DB.prepare("UPDATE jobs SET refresh_requested=0,attempts=0,status='ok',last_success=?,next_run=CASE WHEN enabled=1 THEN ?+interval_minutes*60 ELSE 0 END,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now,now,id,now+120).run();
     } catch(e) {
       await env.DB.prepare("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,refresh_requested=CASE WHEN attempts>=99 THEN 0 ELSE refresh_requested END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?").bind(now+60,String(e.message).slice(0,200),id,now+120).run();
     }
   }
 }
};

