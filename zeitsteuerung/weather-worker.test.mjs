import assert from 'node:assert/strict';
import worker from './weather-worker.mjs';
let saved=null;
const DB={prepare(sql){return {bind(...args){return {run:async()=>{if(sql.startsWith('INSERT'))saved=args[1]},first:async()=>saved===null?null:{payload:saved}}},run:async()=>{}}}};
const original=globalThis.fetch;
const fixedTime=new Date().toISOString();
globalThis.fetch=async()=>Response.json({properties:{timeseries:[{time:fixedTime,data:{instant:{details:{air_temperature:22}}}}]}});
try{
 const req=()=>new Request('https://internal/run',{method:'POST'});
 assert.equal((await worker.fetch(new Request('https://internal/run'),{DB})).status,404);
 assert.equal((await (await worker.fetch(req(),{DB})).json()).status,'updated');
 assert.equal((await (await worker.fetch(req(),{DB})).json()).status,'unchanged');
 assert.equal((await worker.fetch(req(),{DB:{prepare(){throw Error('database unavailable')}}})).status,503);
 globalThis.fetch=async()=>new Response('',{status:429});
 assert.equal((await worker.fetch(req(),{DB})).status,503);
}finally{globalThis.fetch=original}
