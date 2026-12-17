import assert from 'node:assert/strict';
import {updateWeather} from './weather-adapter.mjs';
// Approximate Adeje town centre; model altitude explicitly set to 270 m.
const url='https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=28.1227&lon=-16.7260&altitude=270';
let saved=null;
const result=await updateWeather({fetchData:async()=>{const r=await fetch(url,{headers:{'User-Agent':'MeinAdeje integration test (https://github.com/steffenschneider1-droid/Public)'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('MET HTTP '+r.status);return r.json()},store:async x=>{saved=x},read:async()=>saved});
assert.equal(result.verified,true);
console.log('Live MET response validated; temporary storage readback successful');
