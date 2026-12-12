export default {
 async fetch(request,env) {
   const url=new URL(request.url);
   if(url.pathname==="/zeit") return Response.json({utc:new Date().toISOString(),zone:"Atlantic/Canary"},{headers:{"Cache-Control":"no-store"}});
   return new Response("Not found",{status:404});
 },
 async scheduled(event,env) {
   if(!env.DB) return;
   const now=Math.floor(Date.now()/1000);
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
