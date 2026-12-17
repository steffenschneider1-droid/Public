import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./worker.js',import.meta.url),'utf8');
const method=source.slice(source.indexOf(' async requestRefresh('),source.indexOf(' async listJobs('));
const refresh=new Function('return ({'+method+'}).requestRefresh')();
function ctx(accepted,job,adapter=true){return {control:async(id,action)=>{assert.equal(action,'start');return accepted;},env:{JOB_WETTER:adapter?{}:undefined,DB:{prepare:()=>({bind:()=>({first:async()=>job})})}}};}
const job={id:'wetter',status:'waiting'};
assert.equal((await refresh.call(ctx(true,job),'wetter')).accepted,true);
assert.equal((await refresh.call(ctx(false,job,false),'wetter')).reason,'Datenadapter fehlt');
assert.equal((await refresh.call(ctx(false,null),'wetter')).reason,'Auftrag fehlt');
assert.equal((await refresh.call(ctx(false,job),'wetter')).reason,'Auftrag derzeit gesperrt');
await assert.rejects(refresh.call(ctx(true,job),'invalid'));
console.log('5/5 refresh checks passed');
