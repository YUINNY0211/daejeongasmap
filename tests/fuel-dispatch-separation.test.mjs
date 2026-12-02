import assert from 'node:assert/strict';import fs from 'node:fs';
import {createDatabase,origin} from './helpers/local-api.mjs';
import {handleFuel} from '../functions/_lib/fuel/api.js';
import {approveCapacity} from '../functions/_lib/fuel/store.js';
import {consumeJob} from '../functions/_lib/fuel/collector.js';
import {approvedMapping,collectionReady} from '../functions/_lib/fuel/contract.js';
import worker from '../workers/fuel/index.js';
const f=createDatabase();f.sql.exec(fs.readFileSync('migrations/fuel-001.sql','utf8'));const jobs=[],now=Date.parse('2026-12-01T03:30:00Z');
const env={FUEL_DB:f.DB,FUEL_QUEUE:{async sendBatch(items){jobs.push(...items);}},LOCAL_TEST_MODE:'true',PUBLIC_ORIGIN:origin,LOCAL_ADMIN_TEST_TOKEN:'test-only-'.repeat(8),OPINET_ENABLED:'true',OPINET_API_PROFILE_VERIFIED:'true',OPINET_RESET_VERIFIED:'true',OPINET_RESET_ZONE:'Asia/Seoul',OPINET_RESET_TIME:'00:00',OPINET_KEY_EXCLUSIVE:'true',OPINET_BOOTSTRAP_PERIOD:'2026-12-01',OPINET_BOOTSTRAP_USED:'0',OPINET_BASELINE_AT:String(now),OPINET_BASELINE_ROLLING_USED:'0',OPS_FUEL_MANUAL_ENABLED:'true'};
const request=()=>new Request(origin+'/ops/api/fuel/refresh',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Local-Admin':env.LOCAL_ADMIN_TEST_TOKEN},body:'{}'});
try{
 await approveCapacity(env,{observedAt:now,maxAttempts:60,workerRequestsRemaining:10000,d1ReadsRemaining:4000000,d1WritesRemaining:100000,queueOperationsRemaining:9000,storageBytesRemaining:100000000},now);
 const unknown=await handleFuel({request:request(),env:{...env,OPINET_RESET_VERIFIED:'false'}},now);assert.equal(unknown.status,503);assert.equal(jobs.length,0);
 const result=await handleFuel({request:request(),env},now);assert.equal(result.status,202);assert.equal(jobs.length,28);assert.equal(env.OPINET_API_KEY,undefined);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,0);
 assert.equal(collectionReady(env),false);const maintenance=[];await worker.scheduled({scheduledTime:now},env,{waitUntil(p){maintenance.push(p);}});assert.equal(maintenance.length,1);await Promise.all(maintenance);assert.equal(jobs.length,28);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,0); // Maintenance is not a collection job.
 let externalCalls=0;const first=jobs[0],query=JSON.parse(f.sql.prepare('SELECT query_json FROM fuel_jobs WHERE id=?').get(first.body.jobId).query_json);
 await consumeJob({...env,OPINET_API_KEY:'test-only-fake-key'},{body:first.body,ack(){},retry(){throw Error('Unexpected retry');}},{now,fetcher:async()=>{externalCalls++;return Response.json({RESULT:{OIL:[{UNI_ID:approvedMapping.find(s=>s.uniId).uniId,PRICE:1800,PRODCD:query.params.prodcd}]}});}});
 assert.equal(externalCalls,1);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,1);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_prices').get().n,1);
 console.log('PASS keyless Pages dispatch, unknown quota blocked, keyless Worker scheduler blocked, Worker-only mocked fetch/reservation/storage; zero real API calls');
}finally{f.close();}
