const url='https://www3.gobiernodecanarias.org/noticias/feed/';
function decode(s){return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(m,k)=>k[0]==='#'?String.fromCodePoint(k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1))):({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k]??m)).trim()}
export function parseRSS(xml){
 const items=[];
 for(const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)){
 const get=k=>decode(m[1].match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+k+'>','i'))?.[1]??'');
 const date=new Date(get('pubDate'));
 if(!Number.isFinite(date.getTime()))continue;
 items.push({title:get('title'),sourceUrl:get('link'),publishedDate:new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(date)});
 }
 if(!items.length)throw Error('Keine lesbaren RSS-Meldungen');
 return items;
}
export default {async fetch(request){
 if(new URL(request.url).pathname!=='/articles')return new Response('Not found',{status:404});
 try{
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('RSS HTTP '+r.status);
 const reader=r.body.getReader();let size=0;const decoder=new TextDecoder();let xml='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4000000)throw Error('RSS zu gross');xml+=decoder.decode(value,{stream:true});}xml+=decoder.decode();}finally{await reader.cancel();}
 return Response.json(parseRSS(xml));
 }catch(e){return Response.json({error:String(e.message)},{status:503});}
}};
