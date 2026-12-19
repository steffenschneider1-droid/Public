import {build} from 'esbuild';
import {mkdir,readFile} from 'node:fs/promises';
await mkdir(new URL('deploy/',import.meta.url),{recursive:true});
await build({entryPoints:[new URL('worker.js',import.meta.url).pathname],outfile:new URL('deploy/zeitsteuerung-worker.js',import.meta.url).pathname,bundle:true,format:'esm',platform:'browser',target:'es2022',external:['cloudflare:workers'],legalComments:'inline',banner:{js:'/*!\n'+(await readFile(new URL('THIRD-PARTY-NOTICES.txt',import.meta.url),'utf8')).replaceAll('*/','* /')+'\n*/'}});
console.log('Single-file scheduler created; only cloudflare:workers remains external.');
