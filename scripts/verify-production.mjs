// Offline, read-only release check. Never calls Cloudflare or Opinet.
import fs from 'node:fs';import crypto from 'node:crypto';
const m=JSON.parse(fs.readFileSync('release/production-manifest.json','utf8'));
const changed=m.files.filter(f=>!fs.existsSync(f.path)||crypto.createHash('sha256').update(fs.readFileSync(f.path)).digest('hex')!==f.sha256).map(f=>f.path);
if(changed.length){console.error('Differs from approved production baseline:',changed.join(', '));process.exitCode=1;}else console.log('PASS '+m.files.length+' source files match the approved production fingerprints; no network requests.');
