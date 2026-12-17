import assert from 'node:assert/strict';
import {verifyAdapterResponse as v} from './adapter-contract.mjs';
for(const status of ['updated','unchanged']) assert.equal(await v(Response.json({ok:true,verified:true,status})),status);
for(const response of [new Response('',{status:503}),new Response('not json'),Response.json(null),Response.json({ok:true,verified:false,status:'updated'}),Response.json({ok:true,verified:true,status:'pending'}),Response.json({ok:false,verified:true,status:'updated'})]) await assert.rejects(v(response));
console.log('8/8 checks passed');
