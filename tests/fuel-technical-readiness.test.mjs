import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import {createDatabase,origin} from './helpers/local-api.mjs';
import {handleFuel} from '../functions/_lib/fuel/api.js';
import {enqueueValidation,enqueueCollection,consumeJob} from '../functions/_lib/fuel/collector.js';
import {ensureBudget,quotaState,reserveAttempt,reconcileQuota,approveCapacity,pruneFuel,savePrices} from '../functions/_lib/fuel/store.js';
import {codes,periodFor} from '../functions/_lib/fuel/contract.js';
const now=Date.parse('2026-12-01T14:58:00Z');
function fixture(extra={}){
 const f=createDatabase();f.sql.exec(fs.readFileSync('migrations/fuel-001.sql','utf8'));f.sql.exec(fs.readFileSync('migrations/fuel-002.sql','utf8'));
 const messages=[];const env={FUEL_DB:f.DB,FUEL_QUEUE:{async sendBatch(m){messages.push(...m);}},OPINET_ENABLED:'true',OPINET_API_PROFILE_VERIFIED:'true',OPS_FUEL_VALIDATION_ENABLED:'true',OPINET_CONSERVATIVE_QUOTA:'true',OPINET_RESET_VERIFIED:'false',OPINET_KEY_EXCLUSIVE:'true',OPINET_BOOTSTRAP_PERIOD:'2026-12-01',OPINET_BOOTSTRAP_USED:'0',OPINET_BASELINE_AT:String(now),OPINET_BASELINE_ROLLING_USED:'148',LOCAL_TEST_MODE:'true',PUBLIC_ORIGIN:origin,LOCAL_ADMIN_TEST_TOKEN:'test-only-'.repeat(8),...extra};
 const capacity=(at=now,maxAttempts=60)=>approveCapacity(env,{observedAt:at,maxAttempts,workerRequestsRemaining:10000,d1ReadsRemaining:4000000,d1WritesRemaining:100000,queueOperationsRemaining:9000,storageBytesRemaining:100000000},at);
 const request=(path,body={},auth=true)=>({env,request:new Request(origin+'/ops/api/fuel/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(auth?{'X-Local-Admin':env.LOCAL_ADMIN_TEST_TOKEN}:{})},body:JSON.stringify(body)})});
 return {...f,env,messages,capacity,request};
}
const response=()=>Response.json({RESULT:{OIL:codes.map(PRODCD=>({SIDOCD:'17',PRODCD,PRICE:1835.81}))}});
function message(jobId){return {body:{jobId},acks:0,retries:0,ack(){this.acks++;},retry(){this.retries++;}};}

test('authenticated validation dispatches exactly one fixed query; Worker alone fetches, precharges, stores all five fuels',async()=>{
 const f=fixture();try{
  assert.equal((await handleFuel(f.request('validate',{},false),now)).status,403);assert.equal(f.messages.length,0);
  await f.capacity();const r=await handleFuel(f.request('validate'),now);assert.equal(r.status,202);assert.equal(f.messages.length,1);assert.equal(f.env.OPINET_API_KEY,undefined);
  assert.equal((await handleFuel(f.request('validate'),now)).status,409);
  const m=message(f.messages[0].body.jobId);let calls=0;
  await consumeJob({...f.env,OPINET_API_KEY:'test-only-fake-key'},m,{now,fetcher:async url=>{calls++;assert.equal(url.pathname,'/api/avgSidoPrice.do');assert.equal(url.searchParams.get('sido'),'17');assert.equal(url.searchParams.has('prodcd'),false);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,1);return response();}});
  await consumeJob({...f.env,OPINET_API_KEY:'test-only-fake-key'},m,{now:now+1000,fetcher:async()=>{throw Error('duplicate network forbidden');}});
  assert.equal(calls,1);assert.equal(m.retries,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_prices').get().n,5);
 }finally{f.close();}
});
for(const failure of ['http','timeout','incomplete'])test('single validation '+failure+' stops with no retry and preserves existing prices',async()=>{
 const f=fixture();try{await f.capacity();await enqueueValidation(f.env,now);const row={key:'daejeon:17::B027',kind:'daejeon',region:'17',uni_id:'',fuel:'B027',price:1700,registered_at:null,collected_at:now-1000};await savePrices(f.DB,[row]);
 let calls=0;const m=message(f.messages[0].body.jobId);await consumeJob({...f.env,OPINET_API_KEY:'test-only-fake-key'},m,{now,fetcher:async()=>{calls++;if(failure==='timeout')throw Error('mock timeout');if(failure==='http')return new Response('',{status:503});return Response.json({RESULT:{OIL:[{SIDOCD:'17',PRODCD:'B027',PRICE:1800}]}});}});
 assert.equal(calls,1);assert.equal(m.retries,0);assert.equal(f.sql.prepare('SELECT used FROM fuel_budget').get().used,1);assert.equal(f.sql.prepare('SELECT price FROM fuel_prices').get().price,1700);assert.equal(f.sql.prepare('SELECT state FROM fuel_jobs').get().state,'failed');
 }finally{f.close();}
});
test('concurrent atomic reservations cannot cross daily or rolling 300; external usage remains in rolling window after KST midnight',async()=>{
 const f=fixture({OPINET_BASELINE_ROLLING_USED:'299'});try{await f.capacity();await enqueueValidation(f.env,now);const id=f.messages[0].body.jobId;
 // A second eligible job in the same run models two concurrent queue consumers.
 f.sql.prepare("INSERT INTO fuel_jobs(id,run_id,query_id,query_json,state) SELECT 'second',run_id,0,query_json,'pending' FROM fuel_jobs WHERE id=?").run(id);
 const reservations=await Promise.all([reserveAttempt(f.env,id,now),reserveAttempt(f.env,'second',now)]);assert.equal(reservations.filter(Boolean).length,1);
 assert.equal((await quotaState(f.env,now)).rollingUsed,300);
 const tomorrow=now+3*60000;assert.equal(periodFor(f.env,tomorrow),'2026-12-02');await ensureBudget(f.env,tomorrow);assert.equal((await quotaState(f.env,tomorrow)).used,0);assert.equal((await quotaState(f.env,tomorrow)).remaining,0);assert.equal(await reserveAttempt(f.env,'second',tomorrow),null);
 }finally{f.close();}
});
test('provider-day 299->300 and known reset are independent of rolling guard',async()=>{
 const f=fixture({OPINET_BOOTSTRAP_USED:'299',OPINET_BASELINE_ROLLING_USED:'299',OPINET_RESET_VERIFIED:'true',OPINET_RESET_ZONE:'Asia/Seoul',OPINET_RESET_TIME:'00:00'});try{await f.capacity();await enqueueValidation(f.env,now);assert.ok(await reserveAttempt(f.env,f.messages[0].body.jobId,now));assert.equal((await quotaState(f.env,now)).used,300);await assert.rejects(enqueueCollection(f.env,now,true),/quota_exhausted/);}finally{f.close();}
});
test('external unknown use pauses queued work; reconciliation charges both budgets; entire run requires sufficient balance',async()=>{
 const f=fixture();try{await f.capacity();await enqueueValidation(f.env,now);await reconcileQuota(f.env,{externalCalls:20,pause:true},now);
 assert.equal((await quotaState(f.env,now)).reason,'external_usage_unverified');assert.equal(await reserveAttempt(f.env,f.messages[0].body.jobId,now),null);
 await reconcileQuota(f.env,{externalCalls:0,pause:false},now);assert.equal((await quotaState(f.env,now)).rollingUsed,168);
 await reconcileQuota(f.env,{externalCalls:120,pause:false},now);await assert.rejects(enqueueCollection(f.env,now,true),/quota_or_capacity_insufficient/);
 }finally{f.close();}
});
test('fresh measured capacity is required, expires, cannot be replayed or over-allocated',async()=>{
 const f=fixture();try{await assert.rejects(enqueueValidation(f.env,now),/capacity_unverified/);await f.capacity(now,1);await assert.rejects(f.capacity(now,1),/capacity_snapshot_replayed/);await enqueueValidation(f.env,now);assert.equal(await reserveAttempt(f.env,f.messages[0].body.jobId,now+16*60000),null);
 const r=await handleFuel(f.request('capacity',{observedAt:now+1000,maxAttempts:1,workerRequestsRemaining:1,d1ReadsRemaining:1,d1WritesRemaining:1,queueOperationsRemaining:1,storageBytesRemaining:1}),now+1000);assert.equal(r.status,503);
 }finally{f.close();}
});
test('recent-price rows are excluded; technical cleanup retains live quota evidence',async()=>{
 const f=fixture();try{
 const make=(day,fuel='B027')=>({key:'national_recent:'+day+'::'+fuel,kind:'national_recent',region:day,uni_id:'',fuel,price:1800,registered_at:day,collected_at:now});
 await savePrices(f.DB,[make('20261101','D047')]);for(let d=10;d<=20;d++)await savePrices(f.DB,[make('202611'+d)]);
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_prices WHERE fuel='B027'").get().n,0);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_prices WHERE fuel='D047'").get().n,0);
 await ensureBudget(f.env,now);f.sql.prepare('INSERT INTO fuel_attempts VALUES(?,?,?,?)').run('old','gone','2026-11-20',now-3*86400000);f.sql.prepare('INSERT INTO fuel_attempts VALUES(?,?,?,?)').run('needed','gone','2026-11-30',now-23*3600000);
 f.sql.prepare("INSERT INTO fuel_runs VALUES('old','old',?,0,'failed',1,1,1,?)").run(now-8*86400000,now-8*86400000);
 await pruneFuel(f.DB,now);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_attempts WHERE id='old'").get().n,0);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_attempts WHERE id='needed'").get().n,1);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_runs').get().n,0);
 }finally{f.close();}
});
test('status GET is read-only and all new controls require admin authentication',async()=>{
 const f=fixture();try{for(const path of ['quota','capacity','validate'])assert.equal((await handleFuel(f.request(path,{},false),now)).status,403);
 const changes=f.sql.prepare('SELECT total_changes() n').get().n;const r=await handleFuel({env:f.env,request:new Request(origin+'/ops/api/fuel/status',{headers:{'X-Local-Admin':f.env.LOCAL_ADMIN_TEST_TOKEN}})},now);assert.equal(r.status,200);assert.equal(f.sql.prepare('SELECT total_changes() n').get().n,changes);
 assert.equal((await r.json()).stopReason,'quota_baseline_unverified');
 }finally{f.close();}
});

test('normal manual28/first-slot29 plan unchanged; no admission if an entire run cannot fit',async()=>{
 for(const [time,manual,expected] of [['2026-12-01T03:30:00Z',true,28],['2026-11-30T16:30:00Z',false,29]]){
  const at=Date.parse(time),f=fixture({OPINET_BASELINE_AT:String(at),OPINET_BASELINE_ROLLING_USED:'0'});try{await f.capacity(at);assert.equal((await enqueueCollection(f.env,at,manual)).jobs,expected);assert.equal(f.messages.length,expected);}finally{f.close();}
 }
});
import {FuelCalculator} from '../assets/fuel-calculator-model.js';
import {prepareStationCalculatorSelection,applyStationCalculatorSelection} from '../assets/fuel-calculator-bridge.js';
test('future station/fuel contract uses shared verified prices; manual input wins and non-cashback calculator survives policy expiry',()=>{
 const model=new FuelCalculator(),snapshot={version:1,averages:{daejeon:{}},stations:{222:{name:'fixture',fuels:{D047:{price:1735.81,lastSuccessAt:new Date(now).toISOString(),state:'observed'}}}}};model.update(snapshot);
 const selection=prepareStationCalculatorSelection(snapshot,{id:222,fuel:'D047'});assert.equal(selection.price,1735.81);assert.equal(prepareStationCalculatorSelection(snapshot,{id:222,fuel:'B027'}),null);
 applyStationCalculatorSelection(model,selection);assert.equal(model.price().price,1735.81);model.manual.set('D047',1800);assert.equal(model.price().price,1800);
 model.type='none';const result=model.result(Date.parse('2027-01-01T00:00:00+09:00'));assert.equal(result.rate,0);assert.equal(result.cashback,0);assert.equal(result.effectiveCost,50000);
});
