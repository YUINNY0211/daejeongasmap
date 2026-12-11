// Exact approved-byte packaging only. No build, network, credentials or data collection.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),m=JSON.parse(fs.readFileSync(path.join(repo,'release/approved-20261211.json'))),out=path.resolve(process.argv[2]||path.join(repo,'.local-backups/approved-release'));
assert.ok(out.startsWith(repo+path.sep),'Output must remain in the repository');assert.ok(!fs.existsSync(out),'Use a new empty output directory');
for(const[group,manifest,prefix]of [['public',m.publicManifest,''],['functions',m.functionsManifest,'functions/'],['assets',m.serverAssetsManifest,'assets/']])for(const[f,hash]of Object.entries(manifest)){
 const input=path.resolve(repo,prefix+f);assert.ok(input.startsWith(repo+path.sep));const bytes=fs.readFileSync(input);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash,prefix+f);const dest=path.resolve(out,group,f);assert.ok(dest.startsWith(out+path.sep));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
}
console.log('Packaged approved public files and unchanged server sources; no deployment performed.');
