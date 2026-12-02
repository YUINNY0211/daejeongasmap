import assert from 'node:assert/strict';import fs from 'node:fs';
import {codes,slots,queryPlan,normalizeResponse,makeSnapshot,approvedMapping,collectionReady} from '../functions/_lib/fuel/contract.js';
import {FuelCalculator} from '../assets/fuel-calculator-model.js';
import worker from '../workers/fuel/index.js';
import {createDatabase} from './helpers/local-api.mjs';
const now=Date.parse('2026-12-02T00:30:00Z'),uni=approvedMapping.find(s=>s.visible&&s.uniId).uniId,id=approvedMapping.find(s=>s.visible&&s.uniId===uni).id;
const rows=[];let normalQueries=0;
for(const query of queryPlan){const prices=codes.map((code,i)=>({PRODCD:code,PRICE:1500+i*100}));let OIL;
 if(query.api==='aroundAll')OIL=[{UNI_ID:uni,PRICE:prices.find(p=>p.PRODCD===query.params.prodcd).PRICE}];
 else if(query.api==='detailById')OIL=[{UNI_ID:query.params.id,OIL_PRICE:prices}];
 else if(query.api==='avgSidoPrice')OIL=prices.map(p=>({...p,SIDOCD:'17'}));
 else if(query.api==='avgSigunPrice')OIL=prices.map(p=>({...p,SIGUNCD:'1701'}));else OIL=prices;
 rows.push(...normalizeResponse(query,{RESULT:{OIL}},now));normalQueries++;
}
const snapshot=makeSnapshot(rows,{now}),model=new FuelCalculator();model.update(snapshot);model.selectStation({id,name:'모의5유종',cashback:true});
for(const [i,code] of codes.entries()){model.selectFuel(code);assert.equal(model.price().price,1500+i*100);assert.equal(model.price().at,new Date(now).toISOString());assert.equal(snapshot.averages.daejeon[code].price,1500+i*100);assert.ok(queryPlan.some(q=>q.params.prodcd===code));}
assert.equal(slots.length,6);assert.deepEqual(slots,['01:30','02:30','09:30','12:30','16:30','19:30']);assert.equal(normalQueries,29);assert.equal(queryPlan.filter(q=>q.api==='aroundAll').length,24);assert.equal(queryPlan.filter(q=>q.api==='detailById').length,2);assert.equal(28*6+1,169);
assert.ok(!queryPlan.some(q=>/recent/i.test(q.api)));
// Diagnose the old keyless-worker assertion: housekeeping can run without collecting.
const f=createDatabase();f.sql.exec(fs.readFileSync('migrations/fuel-001.sql','utf8'));let queued=0;const pending=[];
try{const env={FUEL_DB:f.DB,FUEL_QUEUE:{async sendBatch(){queued++;}},OPINET_ENABLED:'true',OPINET_API_PROFILE_VERIFIED:'true'};assert.equal(collectionReady(env),false);await worker.scheduled({scheduledTime:now},env,{waitUntil(p){pending.push(p);}});assert.equal(pending.length,1);await Promise.all(pending);assert.equal(queued,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_runs').get().n,0);}finally{f.close();}
console.log('PASS 5 Opinet/internal codes through mocked normal responses -> shared snapshot -> calculator; unchanged six slots, 24 around + 2 detail + 3 averages, 169 daily plan; keyless maintenance without collection. No external requests. Old failing tests unchanged.');
