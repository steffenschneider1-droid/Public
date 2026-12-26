import { WorkerEntrypoint } from "cloudflare:workers";

const reminderTable = "CREATE TABLE IF NOT EXISTS reminders (id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, due_at INTEGER NOT NULL, created_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', fired_at INTEGER, completed_at INTEGER, cancelled_at INTEGER)";
const reminderFields = "id,title,kind,due_at,created_at,state,fired_at";

// The private list has no implicit acknowledgement: firing is not completion.
async function ensureReminderDates(db) {
   await db.prepare(reminderTable).run();
   const columns=async()=> (await db.prepare("PRAGMA table_info(reminders)").all()).results.map(c=>c.name);
   let names=await columns();
   for(const name of ["completed_at","cancelled_at"]){
     if(names.includes(name)) continue;
     try { await db.prepare("ALTER TABLE reminders ADD COLUMN "+name+" INTEGER").run(); }
     catch(error){names=await columns(); if(!names.includes(name)) throw error;}
   }
   // Do not touch device-specific entries if a newer schema is already present.
   return names.includes("owner") ? " AND owner IS NULL" : "";
}

// Reuse the minute trigger, without a new cron or a dependency on data adapters.
// A failed cleanup does not advance the marker; the next tick can retry.
async function cleanupReminders(db,now) {
   const cutoff=now-86400;
   const weekCutoff=now-7*86400;
   await db.prepare("CREATE TABLE IF NOT EXISTS reminder_cleanup (id INTEGER PRIMARY KEY, last_run INTEGER NOT NULL)").run();
   const last=await db.prepare("SELECT last_run FROM reminder_cleanup WHERE id=1").first();
   if(last && last.last_run>cutoff) return;
   const scope=await ensureReminderDates(db);
   await db.batch([
     // Legacy cancellations have no reliable time. Give them a full week from first observation.
     db.prepare("UPDATE reminders SET cancelled_at=? WHERE state='cancelled' AND cancelled_at IS NULL"+scope).bind(now),
     db.prepare("DELETE FROM reminders WHERE ((state='completed' AND due_at<=? AND completed_at<=?)"+
       " OR (state='due' AND due_at<=?) OR (state='cancelled' AND cancelled_at<=?))"+scope+
       " AND NOT EXISTS (SELECT 1 FROM reminder_cleanup WHERE id=1 AND last_run>?)").bind(cutoff,cutoff,weekCutoff,weekCutoff,cutoff),
     db.prepare("INSERT INTO reminder_cleanup(id,last_run) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET last_run=excluded.last_run WHERE last_run<=?").bind(now,cutoff)
   ]);
}

export class SchedulerAdmin extends WorkerEntrypoint {
 async listReminders() {
   await this.env.DB.prepare(reminderTable).run();
   const {results}=await this.env.DB.prepare("SELECT "+reminderFields+" FROM reminders ORDER BY state NOT IN ('waiting','due'), state!='waiting', CASE WHEN state='waiting' THEN due_at END, due_at DESC LIMIT 100").all();
   return results;
 }
 async getReminder(id) {
   await this.env.DB.prepare(reminderTable).run();
   return this.env.DB.prepare("SELECT "+reminderFields+" FROM reminders WHERE id=? AND state!='cancelled'").bind(id).first();
 }
 async createReminder({title,kind,delayMinutes,dueAt}) {
   const now=Math.floor(Date.now()/1000);
   const due=delayMinutes===null?dueAt:now+delayMinutes*60;
   if(typeof title!=="string" || !title.trim() || title.length>100 || !["alarm","event"].includes(kind)
     || (delayMinutes!==null && (!Number.isInteger(delayMinutes) || delayMinutes<1))
     || !Number.isSafeInteger(due) || due<=now || due-now>366*86400) return false;
   await this.env.DB.prepare(reminderTable).run();
   await this.env.DB.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at) VALUES (?,?,?,?,?)")
     .bind(crypto.randomUUID(),title.trim(),kind,due,now).run();
   return true;
 }
 async cancelReminder(id) {
   const scope=await ensureReminderDates(this.env.DB);
   const now=Math.floor(Date.now()/1000);
   const result=await this.env.DB.prepare("UPDATE reminders SET state='cancelled',cancelled_at=? WHERE id=? AND state='waiting'"+scope).bind(now,id).run();
   return result.meta.changes===1;
 }

 async completeReminder(id) {
   if(typeof id!=="string" || !/^[a-f0-9-]{36}$/.test(id)) return false;
   const now=Math.floor(Date.now()/1000);
   const scope=await ensureReminderDates(this.env.DB);
   const result=await this.env.DB.prepare("UPDATE reminders SET state='completed',completed_at=? WHERE id=? AND state='due' AND due_at<=?"+scope).bind(now,id,now).run();
   return result.meta.changes===1;
 }

 async control(id,action) {
   if(!["retrytest","wetter","bus","meldungen"].includes(id) || !["start","pause","delete"].includes(action)) throw new Error("Ungültige Aktion");
   if(action==="start" && id!=="retrytest" && !this.env["JOB_"+id.toUpperCase()]) return false;
   const now=Math.floor(Date.now()/1000);
   const q=action==="start"?"UPDATE jobs SET enabled=1,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND lease_until<=?":action==="delete"?"UPDATE jobs SET enabled=0,next_run=0,status='deleted' WHERE id=? AND lease_until<=?":"UPDATE jobs SET enabled=0,status='paused' WHERE id=? AND lease_until<=?";
   const stmt=this.env.DB.prepare(q);
   const result=await (action==="start"?stmt.bind(now,id,now):stmt.bind(id,now)).run();
   return result.meta.changes===1;
 }
 async listJobs() {
   const {results}=await this.env.DB.prepare("SELECT id,enabled,interval_minutes,next_run,attempts,status,last_success FROM jobs WHERE status!='deleted' ORDER BY id").all();
   return results;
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
   await env.DB.batch([
     env.DB.prepare("CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, interval_minutes INTEGER NOT NULL, next_run INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'paused', lease_until INTEGER NOT NULL DEFAULT 0, last_error TEXT, last_success INTEGER)"),
     env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('wetter',60),('bus',1440),('meldungen',2880)")
   ]);
   const now=Math.floor(Date.now()/1000);
   await env.DB.batch([
     env.DB.prepare(reminderTable),
     env.DB.prepare("UPDATE reminders SET state='due',fired_at=? WHERE state='waiting' AND due_at<=?").bind(now,now)
   ]);
   try { await cleanupReminders(env.DB,now); }
   catch { console.error("Weckerbereinigung fehlgeschlagen. Erneuter Versuch beim nächsten Lauf."); }
   await env.DB.prepare("INSERT OR IGNORE INTO jobs(id,interval_minutes) VALUES ('retrytest',1)").run();
   await env.DB.prepare("INSERT INTO jobs(id,enabled,interval_minutes,next_run,status,last_success) VALUES ('systemtest',0,1,0,'ok',?) ON CONFLICT(id) DO UPDATE SET last_success=excluded.last_success,status='ok'").bind(now).run();
   await env.DB.prepare("UPDATE jobs SET enabled=0,next_run=0,status='error',last_error='Letzter Versuch abgelaufen',lease_until=0 WHERE status='running' AND attempts>=99 AND lease_until<=?").bind(now).run();
   const {results}=await env.DB.prepare("SELECT id,attempts FROM jobs WHERE enabled=1 AND next_run<=? AND lease_until<=? AND attempts<99").bind(now,now).all();
   for(const {id,attempts} of results){
     const claim=await env.DB.prepare("UPDATE jobs SET lease_until=?, attempts=attempts+1,status='running' WHERE id=? AND enabled=1 AND next_run<=? AND lease_until<=? AND attempts<99").bind(now+120,id,now,now).run();
     if(!claim.meta.changes) continue;
     try {
       if(id==="retrytest"){
         if(attempts<2) throw new Error("Absichtlicher Testfehler");
         await env.DB.prepare("UPDATE jobs SET enabled=0,status='ok',last_success=?,next_run=0,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now,id,now+120).run();
         continue;
       }
       const target=env["JOB_"+id.toUpperCase()];
       if(!target) throw new Error("Datenadapter fehlt");
       const res=await target.fetch("https://internal/run",{method:"POST",signal:AbortSignal.timeout(20000)});
       if(!res.ok) throw new Error("Adapter HTTP "+res.status);
       await env.DB.prepare("UPDATE jobs SET attempts=0,status='ok',last_success=?,next_run=?+interval_minutes*60,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now,now,id,now+120).run();
     } catch(e) {
       await env.DB.prepare("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?").bind(now+60,String(e.message).slice(0,200),id,now+120).run();
     }
   }
 }
};
