// Only the new activation scope guards. No external requests, no production changes.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {createDatabase} from './helpers/local-api.mjs';
import {scheduledRun} from '../workers/operations/index.js';
const fixture=createDatabase();for(const file of ['operations-001.sql','operations-002.sql'])fixture.sql.exec(fs.readFileSync('migrations/'+file,'utf8'));
const oldFetch=globalThis.fetch;let otherRequests=0,aiRequests=0;
globalThis.fetch=async url=>{if(url==='https://www.cloudflarestatus.com/api/v2/status.json')return Response.json({status:{indicator:'none'}});otherRequests++;throw Error('External requests prohibited in scope check');};
try{
 const time=Date.parse('2026-11-30T00:00:00Z');fixture.sql.prepare('INSERT INTO metric_batches VALUES(?,?,?,?)').run('client-old','test-fingerprint','test-nonce',time-2*86400000);
 const result=await scheduledRun({OPS_COLLECTOR_ENABLED:'true',METRICS_ENABLED:'true',DB:fixture.DB,METRICS_DB:fixture.DB,OPS_GOOGLE_ACCESS_TOKEN:'TEST_ONLY',OPS_GMAIL_ACCOUNT:'test@example.com',OPS_GSC_PROPERTY:'sc-domain:daejeongasmap.kr',AI:{run:async()=>{aiRequests++;}}},{scheduledTime:time});
 assert.equal(fixture.sql.prepare('SELECT COUNT(*) n FROM ops_reports').get().n,0);
 assert.ok(!Object.keys(result.results).some(key=>key==='gmail'||key.startsWith('google:')));
 assert.equal(otherRequests,0);assert.equal(aiRequests,0);
 assert.equal(fixture.sql.prepare('SELECT COUNT(*) n FROM metric_batches').get().n,0);
 assert.equal(JSON.parse(fixture.sql.prepare('SELECT result FROM ops_runs').get().result).receipt_cleanup,'ok');
 console.log('PASS activation scope: collection/receipt expiry retained; Google/Gmail/09:00 report/AI do not execute by default');
}finally{globalThis.fetch=oldFetch;fixture.close();}
