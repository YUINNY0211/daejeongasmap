import assert from 'node:assert/strict';import fs from 'node:fs';
import {createDatabase} from './helpers/local-api.mjs';
import {queryPlan,approvedMapping,slotAt,nextCollection} from '../functions/_lib/fuel/contract.js';
import {approveCapacity,publicSnapshot} from '../functions/_lib/fuel/store.js';
import {enqueueCollection,consumeJob} from '../functions/_lib/fuel/collector.js';
// Current production contract, exercised with synthetic provider protocol responses.
// Failure/quota/zero-price/API-auth cases are covered by fuel-technical-readiness,
// fuel-predeploy-audit and fuel-retention-capacity; none of these calls Opinet.
// Synthetic protocol fixtures: no captured API payload, real key or local backup.
const testPrices=['B027','D047','B034','K015','C004'].map((PRODCD,i)=>({PRODCD,PRICE:1800+i*100}));
function mockReply(url){const q=new URL(url),endpoint=q.pathname.split('/').pop().replace('.do','');let OIL;
 if(endpoint==='aroundAll'){const p=testPrices.find(p=>p.PRODCD===q.searchParams.get('prodcd'));assert.ok(p,'Only the five approved fuel codes');OIL=[{UNI_ID:approvedMapping.find(s=>s.visible&&s.uniId).uniId,PRICE:p.PRICE}];}
 else if(endpoint==='detailById')OIL=[{UNI_ID:q.searchParams.get('id'),OIL_PRICE:testPrices}];
 else if(endpoint==='avgSidoPrice'){assert.equal(q.searchParams.get('sido'),'17');OIL=testPrices.map(p=>({...p,SIDOCD:'17'}));}
 else if(endpoint==='avgSigunPrice')OIL=['1701','1702','1703','1704','1705'].flatMap(SIGUNCD=>testPrices.map(p=>({...p,SIGUNCD})));
 else {assert.equal(endpoint,'avgAllPrice');OIL=testPrices;}
 return Response.json({RESULT:{OIL}});
}
const f=createDatabase();for(const p of ['migrations/fuel-001.sql','migrations/fuel-002.sql'])f.sql.exec(fs.readFileSync(p,'utf8'));
const first=Date.parse('2026-11-30T16:30:00Z'),queue=[],env={FUEL_DB:f.DB,FUEL_QUEUE:{async sendBatch(m){queue.push(...m);}},OPINET_ENABLED:'true',OPINET_API_PROFILE_VERIFIED:'true',OPINET_API_KEY:'test-only-not-a-real-key',OPINET_CONSERVATIVE_QUOTA:'true',OPINET_KEY_EXCLUSIVE:'true',OPINET_BOOTSTRAP_PERIOD:'2026-12-01',OPINET_BOOTSTRAP_USED:'0',OPINET_BASELINE_AT:String(first),OPINET_BASELINE_ROLLING_USED:'0',OPINET_AUTH_PARAM:'code'};
try{
 assert.equal(queryPlan.filter(q=>q.api==='aroundAll').length,24);assert.equal(queryPlan.filter(q=>q.api==='detailById').length,2);assert.deepEqual(queryPlan.slice(-3).map(q=>q.api),['avgSidoPrice','avgSigunPrice','avgAllPrice']);
 let calls=0;for(const [i,offset] of [0,1,8,11,15,18].entries()){
  const now=first+offset*3600000;queue.length=0;
  await approveCapacity(env,{observedAt:now,maxAttempts:60,workerRequestsRemaining:10000,d1ReadsRemaining:4000000,d1WritesRemaining:100000,queueOperationsRemaining:9000,storageBytesRemaining:100000000},now);
  const run=await enqueueCollection(env,now);assert.equal(run.jobs,i===0?29:28);assert.equal((await enqueueCollection(env,now)).state,'duplicate_or_busy');
  for(const message of queue)await consumeJob(env,{body:message.body,ack(){},retry(){throw Error('Unexpected saved-response replay retry');}},{now,fetcher:async url=>{
   calls++;return mockReply(url);
  }});
 }
 assert.equal(calls,169);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,169);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_runs WHERE state='success'").get().n,6);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_prices WHERE kind='station'").get().n,15);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_price_history').get().n,0);
 const snapshot=await publicSnapshot(env,first+18*3600000);assert.equal(snapshot.coverage.total,218);assert.equal(snapshot.coverage.linked,3);assert.equal(snapshot.recent.length,0);assert.equal(Object.keys(snapshot.averages.daejeon).length,5);assert.equal(snapshot.stations['208'],undefined);assert.equal(snapshot.stations['209'],undefined);assert.equal(approvedMapping.filter(s=>s.visible).length,218);
 assert.equal(slotAt(Date.parse('2026-12-01T00:30:00Z')).time,'09:30');assert.equal(nextCollection(Date.parse('2026-12-01T10:30:00Z')),'2026-12-01T16:30:00.000Z');
 console.log('PASS six-slot protocol replay: 169 mocked requests, six successful runs, 15 synthetic station quotes, five regional fuels, duplicate block, current-only retention and approved visibility. No real Opinet calls.');
}finally{f.close();}
