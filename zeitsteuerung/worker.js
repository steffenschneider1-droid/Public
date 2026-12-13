export default {
 async fetch(request,env) {
   const url=new URL(request.url);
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
   await env.DB.prepare("INSERT INTO jobs(id,enabled,interval_minutes,next_run,status,last_success) VALUES ('systemtest',0,1,0,'ok',?) ON CONFLICT(id) DO UPDATE SET last_success=excluded.last_success,status='ok'").bind(now).run();
   await env.DB.prepare("UPDATE jobs SET status='error',last_error='Letzter Versuch abgelaufen',lease_until=0 WHERE status='running' AND attempts>=99 AND lease_until<=?").bind(now).run();
   const {results}=await env.DB.prepare("SELECT id FROM jobs WHERE enabled=1 AND next_run<=? AND lease_until<=? AND attempts<99").bind(now,now).all();
   for(const {id} of results){
     const claim=await env.DB.prepare("UPDATE jobs SET lease_until=?, attempts=attempts+1,status='running' WHERE id=? AND enabled=1 AND next_run<=? AND lease_until<=? AND attempts<99").bind(now+120,id,now,now).run();
     if(!claim.meta.changes) continue;
     try {
       const target=env["JOB_"+id.toUpperCase()];
       if(!target) throw new Error("Datenadapter fehlt");
       const res=await target.fetch("https://internal/run",{method:"POST",signal:AbortSignal.timeout(20000)});
       if(!res.ok) throw new Error("Adapter HTTP "+res.status);
       await env.DB.prepare("UPDATE jobs SET attempts=0,status='ok',last_success=?,next_run=?+interval_minutes*60,lease_until=0,last_error=NULL WHERE id=? AND lease_until=?").bind(now,now,id,now+120).run();
     } catch(e) {
       await env.DB.prepare("UPDATE jobs SET status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=?,lease_until=0,last_error=? WHERE id=? AND lease_until=?").bind(now+60,String(e.message).slice(0,200),id,now+120).run();
     }
   }
 }
};
