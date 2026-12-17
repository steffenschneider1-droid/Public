import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const files=["zeitsteuerung/wrangler.test.jsonc","zeitsteuerung/news-worker.test-config.json","zeitsteuerung/news-source.test-config.json","zeitsteuerung/weather-worker.test-config.json"];
const configs=files.map(p=>JSON.parse(readFileSync(p,'utf8')));
const names=new Set(configs.map(c=>c.name));
assert.equal(names.size,configs.length);
for(const c of configs){
 assert.equal(c.workers_dev,false);
 assert.equal(c.preview_urls,false);
 for(const s of c.services??[])assert.ok(names.has(s.service),s.service);
}
console.log('Private test service configuration verified');
