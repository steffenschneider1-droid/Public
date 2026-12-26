import {saveNews} from './news-cache.mjs';
export default {
 async fetch(request,env){
  if(request.method!=='POST'||new URL(request.url).pathname!=='/run') return new Response('Not found',{status:404});
  try {
   if(!env.NEWS_SOURCE) throw Error('Nachrichtenquelle fehlt');
   const response=await env.NEWS_SOURCE.fetch('https://internal/articles',{signal:AbortSignal.timeout(15000)});
   if(!response.ok) throw Error('Nachrichtenquelle HTTP '+response.status);
   const items=await response.json();
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
   return Response.json(await saveNews(env.DB,items,today));
  }catch(e){return Response.json({ok:false,verified:false,error:String(e.message)},{status:503});}
 }
};
