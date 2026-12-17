import {Miniflare} from 'miniflare';
import assert from 'node:assert/strict';
import {saveBusSnapshot} from './bus-cache.mjs';
const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'bus-test'}});
try {
 const db=await mf.getD1Database('DB');
 const data={stops:[{stop_code:'8030'}],stop_times:[{trip_id:'1'}],trips:[{trip_id:'1'}],routes:[{route_id:'1'}]};
 assert.equal((await saveBusSnapshot(db,data)).status,'updated');
 assert.equal((await saveBusSnapshot(db,data)).status,'unchanged');
 const changed={...data,stop_times:[]};
 assert.equal((await saveBusSnapshot(db,changed)).status,'updated');
 await assert.rejects(saveBusSnapshot(db,{stops:[]}));
 assert.deepEqual(JSON.parse((await db.prepare("SELECT payload FROM bus_cache WHERE id='telefonica'").first()).payload),changed);
 console.log('Bus D1 checks passed');
}finally{await mf.dispose()}
