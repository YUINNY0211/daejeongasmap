import {readStationPrevious,refreshStationComparison} from './station-comparison.js';
import {saveStationChanges,saveStationDaily,priorStationSample} from './station-history.js';
import {historyContext,historyRows,stationMovement,kstDay} from './history.js';
import {periodFor,makeSnapshot,nextCollection,codes,slots,slotAt,dispatchReady} from './contract.js';
export async function ensureBudget(env,now){
 const period=periodFor(env,now),start=env.OPINET_BOOTSTRAP_PERIOD,used=Number(env.OPINET_BOOTSTRAP_USED);
 const at=Number(env.OPINET_BASELINE_AT),rolling=Number(env.OPINET_BASELINE_ROLLING_USED);
 if(env.OPINET_KEY_EXCLUSIVE!=='true'||!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||period<start||!Number.isInteger(used)||used<0||used>300||!Number.isSafeInteger(at)||at<=0||at>now||!Number.isInteger(rolling)||rolling<used||rolling>300)throw Error('quota_baseline_unverified');
 await env.FUEL_DB.batch([
  env.FUEL_DB.prepare('INSERT OR IGNORE INTO fuel_budget(period,used,verified,updated_at) VALUES(?,?,1,?)').bind(period,period===start?used:0,now),
  env.FUEL_DB.prepare("INSERT OR IGNORE INTO fuel_external_usage VALUES('bootstrap',?,?,?)").bind(start,at,rolling)
 ]);return period;
}
export async function quotaState(env,now){
 const period=periodFor(env,now),db=env.FUEL_DB;
 const budget=await db.prepare('SELECT * FROM fuel_budget WHERE period=?').bind(period).first();
 const rolling=await db.prepare('SELECT (SELECT COUNT(*) FROM fuel_attempts WHERE started_at>?) + (SELECT COALESCE(SUM(calls),0) FROM fuel_external_usage WHERE started_at>?) value').bind(now-86400000,now-86400000).first();
 const control=await db.prepare('SELECT * FROM fuel_controls WHERE id=1').first();
 if(!budget)throw Error('quota_baseline_unverified');
 const remaining=Math.max(0,Math.min(300-budget.used,300-rolling.value));
 const reason=control.paused?(control.reason||'operator_paused'):budget.blocked?'upstream_limit':remaining===0?'quota_exhausted':control.capacity_until<=now||control.capacity_remaining<=0?'capacity_unverified':null;
 return {period,used:budget.used,rollingUsed:rolling.value,remaining,reason,capacityUntil:control.capacity_until,capacityRemaining:control.capacity_remaining,mode:env.OPINET_RESET_VERIFIED==='true'?'provider_day_and_rolling24h':'kst_day_and_rolling24h_conservative'};
}
export async function reserveAttempt(env,jobId,now){
 const db=env.FUEL_DB,period=await ensureBudget(env,now),id=crypto.randomUUID();
 const insert=db.prepare("INSERT INTO fuel_attempts SELECT ?,j.id,?,? FROM fuel_jobs j JOIN fuel_runs r ON r.id=j.run_id WHERE j.id=? AND j.state IN ('pending','retry','running') AND j.attempts<CASE WHEN j.query_id=-1 THEN 1 ELSE 2 END AND j.lease_until<=? AND r.state='running' AND r.lease_until>? AND EXISTS(SELECT 1 FROM fuel_budget WHERE period=? AND verified=1 AND blocked=0 AND used<300) AND (SELECT COUNT(*) FROM fuel_attempts WHERE started_at>?) + (SELECT COALESCE(SUM(calls),0) FROM fuel_external_usage WHERE started_at>?)<300 AND EXISTS(SELECT 1 FROM fuel_controls WHERE id=1 AND paused=0 AND capacity_until>? AND capacity_remaining>0)").bind(id,period,now,jobId,now,now,period,now-86400000,now-86400000,now);
 const out=await db.batch([insert,db.prepare("UPDATE fuel_jobs SET state='running',attempts=attempts+1,lease_until=?,active_attempt=? WHERE id=? AND EXISTS(SELECT 1 FROM fuel_attempts WHERE id=?)").bind(now+120000,id,jobId,id),db.prepare('UPDATE fuel_budget SET used=used+1,updated_at=? WHERE period=? AND EXISTS(SELECT 1 FROM fuel_attempts WHERE id=?)').bind(now,period,id),db.prepare('UPDATE fuel_controls SET capacity_remaining=capacity_remaining-1 WHERE id=1 AND EXISTS(SELECT 1 FROM fuel_attempts WHERE id=?)').bind(id)]);
 return out[0].meta.changes?{id,period}:null;
}
// Called only by the authenticated admin API; unknown external use pauses intake.
export async function reconcileQuota(env,{externalCalls,pause},now){
 if(!Number.isInteger(externalCalls)||externalCalls<0||externalCalls>300||typeof pause!=='boolean')throw Error('invalid_quota_update');
 const period=await ensureBudget(env,now),db=env.FUEL_DB;
 await db.batch([db.prepare('INSERT INTO fuel_external_usage VALUES(?,?,?,?)').bind(crypto.randomUUID(),period,now,externalCalls),db.prepare('UPDATE fuel_budget SET used=used+?,updated_at=? WHERE period=?').bind(externalCalls,now,period),db.prepare('UPDATE fuel_controls SET paused=?,reason=? WHERE id=1').bind(pause?1:0,pause?'external_usage_unverified':null)]);
 return quotaState(env,now);
}
// Short-lived clearance issued after account metrics are measured, never inferred from local SQLite.
// Explicit bounded operating budgets, not the paid plan's included allowance.
// Paid: observed account reads reached 5M/day; reserve 1.69M reads and
// 253,500 writes for the 169-call daily plan at existing conservative costs.
// 12M reads / 300k writes are operational stop limits; actual usage is rechecked.
export function capacityPolicy(env){
 const mode=env.FUEL_CAPACITY_MODE||'free';
 if(!['free','paid'].includes(mode))throw Error('invalid_capacity_mode');
 return mode==='paid'
  ?{id:'20261223:paid',requests:160000,reads:12000000,writes:300000,queue:16000,approvalRequests:160000,approvalReads:12000000,approvalWrites:300000,approvalQueue:16000}
  :{id:'20261223:free',requests:80000,reads:4000000,writes:80000,queue:8000,approvalRequests:100000,approvalReads:5000000,approvalWrites:100000,approvalQueue:10000};
}
export async function approveCapacity(env,input,now){
 const policy=capacityPolicy(env);
 const keys=['observedAt','maxAttempts','workerRequestsRemaining','d1ReadsRemaining','d1WritesRemaining','queueOperationsRemaining','storageBytesRemaining'];
 if(keys.some(k=>!Number.isSafeInteger(input[k])||input[k]<0)||input.observedAt>now||now-input.observedAt>300000||input.maxAttempts<1||input.maxAttempts>300)throw Error('invalid_capacity_snapshot');
 if(input.workerRequestsRemaining>policy.approvalRequests||input.d1ReadsRemaining>policy.approvalReads||input.d1WritesRemaining>policy.approvalWrites||input.queueOperationsRemaining>policy.approvalQueue||input.storageBytesRemaining>500*1024*1024)throw Error('invalid_capacity_snapshot');
 const safe=Math.min(Math.floor(input.workerRequestsRemaining/3),Math.floor(input.d1ReadsRemaining/10000),Math.floor(input.d1WritesRemaining/1500),Math.floor(input.queueOperationsRemaining/6));
 if(input.storageBytesRemaining<10*1024*1024||input.maxAttempts>safe)throw Error('capacity_headroom_insufficient');
 const out=await env.FUEL_DB.batch([env.FUEL_DB.prepare("UPDATE fuel_controls SET capacity_until=?,capacity_remaining=? WHERE id=1 AND ?>COALESCE((SELECT json_extract(value,'$.observedAt') FROM fuel_meta WHERE key='capacity_snapshot'),0)").bind(input.observedAt+900000,input.maxAttempts,input.observedAt),env.FUEL_DB.prepare("INSERT INTO fuel_meta SELECT 'capacity_snapshot',? WHERE changes()>0 ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify({...input,policy:policy.id}))]);
 if(!out[0].meta.changes)throw Error('capacity_snapshot_replayed');
 return {capacityUntil:input.observedAt+900000,capacityRemaining:input.maxAttempts};
}
// General station observations: bounded indexed cleanup after a completed run.
export async function pruneStationObservations(db,now){
 for(const fuel of codes){
  const rows=(await db.prepare("SELECT h.key,h.collected_at FROM fuel_price_history h WHERE h.kind='station' AND h.fuel=? AND h.collected_at<? AND h.collected_at<COALESCE((SELECT MAX(b.collected_at) FROM fuel_price_history b WHERE b.key=h.key AND b.collected_at<(SELECT p.collected_at FROM fuel_prices p WHERE p.key=h.key)),h.collected_at) ORDER BY h.collected_at LIMIT 72").bind(fuel,now-30*86400000).all()).results;
  if(rows.length)await db.batch(rows.map(r=>db.prepare("DELETE FROM fuel_price_history WHERE key=? AND collected_at=? AND kind='station'").bind(r.key,r.collected_at)));
 }
}
// Finished execution logs 3 days; quota evidence 48h; no price history.
export async function pruneFuel(db,now){
 await db.batch([
  db.prepare("DELETE FROM fuel_attempts WHERE started_at<?").bind(now-2*86400000),
  db.prepare('DELETE FROM fuel_external_usage WHERE started_at<?').bind(now-2*86400000),
  db.prepare("DELETE FROM fuel_jobs WHERE run_id IN (SELECT id FROM fuel_runs WHERE state<>'running' AND COALESCE(finished_at,started_at)<?)").bind(now-3*86400000),
  db.prepare("DELETE FROM fuel_runs WHERE state<>'running' AND COALESCE(finished_at,started_at)<?").bind(now-3*86400000),
  db.prepare('DELETE FROM fuel_budget WHERE updated_at<?').bind(now-2*86400000)
 ]);
}
export async function savePrices(db,rows,{slot=null,historySlots=['09:30','19:30'],stationHistory=false}={}){
 const context=historyContext(slot,historySlots);
 const observationDays=new Map();
 const current=rows.filter(r=>['station','daejeon','district','national'].includes(r.kind)&&codes.includes(r.fuel)&&Number.isFinite(r.price)&&r.price>0&&r.price<=Number.MAX_SAFE_INTEGER&&Number.isSafeInteger(r.collected_at)&&r.collected_at>0).map(r=>{if(!observationDays.has(r.collected_at))observationDays.set(r.collected_at,kstDay(r.collected_at));const day=observationDays.get(r.collected_at);return {...r,observation_day:day,observation_slot:context&&day===context.day&&(r.kind!=='national'||context.slot==='01:30')?context.slot:null};});
 const fields=['key','kind','region','uni_id','fuel','price','registered_at','collected_at','official_diff','diff_basis','observation_day','observation_slot'];
 const select=names=>names.map(n=>"json_extract(value,'$."+n+"')").join(',');
 for(let i=0;i<current.length;i+=40){const part=current.slice(i,i+40),payload=JSON.stringify(part),history=historyRows(part.filter(r=>!stationHistory||r.kind!=='station'),context),batch=[db.prepare('INSERT INTO fuel_prices('+fields.join(',')+') SELECT '+select(fields)+" FROM json_each(?) WHERE 1 ON CONFLICT(key) DO UPDATE SET price=excluded.price,registered_at=excluded.registered_at,collected_at=excluded.collected_at,official_diff=excluded.official_diff,diff_basis=excluded.diff_basis,observation_day=excluded.observation_day,observation_slot=excluded.observation_slot WHERE excluded.collected_at>=fuel_prices.collected_at").bind(payload)];
  if(history.length){const hf=[...fields,'series_basis','source_api','source_ref'];batch.push(db.prepare('INSERT OR IGNORE INTO fuel_price_history('+hf.join(',')+') SELECT '+select(hf)+' FROM json_each(?)').bind(JSON.stringify(history)));}
  await db.batch(batch);
 }
 if(stationHistory)await saveStationChanges(db,current,{slot});else await saveStationDaily(db,current,{slot});
}
export async function finishJob(db,job,attempt,state,error,now){
 const final=['success','failed','blocked'].includes(state),where=attempt?'active_attempt=?':'lease_until<=?';
 await db.batch([db.prepare('UPDATE fuel_jobs SET state=?,error=?,lease_until=0,finished_at=? WHERE id=? AND state NOT IN (\'success\',\'failed\',\'blocked\') AND '+where).bind(state,error||null,final?now:null,job.id,attempt||now),db.prepare('UPDATE fuel_runs SET completed=completed+?,failed=failed+? WHERE id=? AND changes()>0').bind(final?1:0,state==='success'||!final?0:1,job.run_id)]);
 const run=await db.prepare('SELECT * FROM fuel_runs WHERE id=?').bind(job.run_id).first();
 if(run?.completed>=run?.expected){
  const completed=await db.batch([db.prepare("UPDATE fuel_runs SET state=?,finished_at=? WHERE id=? AND state='running'").bind(run.failed===run.expected?'failed':run.failed?'partial':'success',now,run.id),db.prepare('DELETE FROM fuel_lock WHERE run_id=?').bind(run.id)]);
  if(completed[0].meta.changes){
   try{const clearance=await db.prepare('UPDATE fuel_controls SET capacity_remaining=capacity_remaining-1 WHERE id=1 AND capacity_until>? AND capacity_remaining>0').bind(now).run();if(clearance.meta?.changes)await pruneStationObservations(db,now);}catch{console.warn('station_observation_cleanup_deferred');}
   try{await refreshStationComparison(db);}catch{console.warn('station_comparison_refresh_failed');}
   try{await db.prepare("INSERT INTO fuel_meta(key,value) VALUES('trend_generation_v1',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(now)).run();}catch{console.warn('trend_generation_refresh_failed');}
  }
 }
}
export async function publicSnapshot(env,now=Date.now()){
 if(!env.FUEL_DB)throw Error('fuel_unconfigured');
 const rows=(await env.FUEL_DB.prepare("SELECT * FROM fuel_prices WHERE kind<>'national_recent'").all()).results;
 const run=await env.FUEL_DB.prepare('SELECT * FROM fuel_runs ORDER BY started_at DESC LIMIT 1').first();
 const day=slotAt(now).day;let due=0;
 for(let n=-1;n<=0;n++)for(const slot of slots){const date=new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10),t=Date.parse(date+'T'+slot+':00+09:00');if(t<=now)due=Math.max(due,t);}
 const previous=await readStationPrevious(env.FUEL_DB,rows);
 const prior=new Map(previous.filter(r=>r.previous).map(r=>[r.key,JSON.parse(r.previous)]));
 for(const r of previous)if(r.daily_previous){const daily=JSON.parse(r.daily_previous);if(!prior.has(r.key)||daily.collected_at>prior.get(r.key).collected_at)prior.set(r.key,daily);}
 if(env.FUEL_STATION_HISTORY_ENABLED==='true'||env.LOCAL_REVIEW==='true'){
  const samples=(await env.FUEL_DB.prepare('SELECT * FROM fuel_station_sample_state').all()).results;
  for(const sample of samples){const current=rows.find(r=>r.key===sample.key);if(!current)continue;const previous=priorStationSample(sample,current);if(previous&&(!prior.has(sample.key)||previous.collected_at>prior.get(sample.key).collected_at))prior.set(sample.key,previous);}
 }

 for(const row of rows)if(row.kind==='station')row.movement=stationMovement(row,prior.get(row.key));
 const snapshot=makeSnapshot(rows,{now,local:env.FUEL_LOCAL_IMPORT==='true'});
 for(const collection of [snapshot.averages.daejeon,...Object.values(snapshot.averages.districts),...Object.values(snapshot.stations).map(s=>s.fuels)])for(const p of Object.values(collection))if(Date.parse(p.lastSuccessAt)<due)p.state='stale';
 const daily=Date.parse(day+'T01:30:00+09:00'),nationalDue=daily<=now?daily:daily-86400000;
 for(const p of [...Object.values(snapshot.averages.national),...snapshot.recent])if(Date.parse(p.lastSuccessAt)<nationalDue)p.state='stale';
 snapshot.lastRun=run?{state:run.state,startedAt:new Date(run.started_at).toISOString(),finishedAt:run.finished_at?new Date(run.finished_at).toISOString():null}:null;return snapshot;
}
export async function fuelStatus(env,now=Date.now()){
 if(!env.FUEL_DB)return {configured:false,state:'unconfigured',enabled:false,used:null,remaining:null};
 let period=null;try{period=periodFor(env,now);}catch{}
 const budget=period?await env.FUEL_DB.prepare('SELECT used,verified,blocked FROM fuel_budget WHERE period=?').bind(period).first():null;
 const runs=(await env.FUEL_DB.prepare('SELECT * FROM fuel_runs ORDER BY started_at DESC LIMIT 20').all()).results;
 const latestSuccess=await env.FUEL_DB.prepare("SELECT MAX(finished_at) value FROM fuel_runs WHERE state='success'").first();
 const jobs=(await env.FUEL_DB.prepare('SELECT query_id,query_json,state,error,attempts FROM fuel_jobs WHERE run_id=?').bind(runs[0]?.id||'').all()).results;
 let quota=null;try{quota=await quotaState(env,now);}catch{}
 const capacityHealth=await env.FUEL_DB.prepare("SELECT value FROM fuel_meta WHERE key='capacity_health'").first();
 const storage=await env.FUEL_DB.prepare("SELECT value FROM fuel_meta WHERE key='history_storage'").first();
 const snapshot=await publicSnapshot(env,now);
 const missingStationIds=Object.entries(snapshot.stations).filter(([,s])=>!Object.keys(s.fuels).length).map(([id])=>Number(id));
 const fuelCoverage=Object.fromEntries(codes.map(code=>[code,Object.values(snapshot.stations).filter(s=>s.fuels[code]).length]));
 const lastPriceAt=await env.FUEL_DB.prepare('SELECT MAX(collected_at) value FROM fuel_prices').first();
 return {configured:true,quota,capacityHealth:capacityHealth?.value||'not_measured',stopReason:quota?.reason||(!quota?'quota_baseline_unverified':null),localImport:env.FUEL_LOCAL_IMPORT==='true',coverage:snapshot.coverage,fuelCoverage,missingStationIds,lastPriceAt:lastPriceAt?.value||null,enabled:dispatchReady(env),manualEnabled:env.OPS_FUEL_MANUAL_ENABLED==='true',state:budget?.blocked?'upstream_limit_blocked':runs[0]?.state||'not_collected',nextCollectionAt:nextCollection(now),lastSuccessAt:latestSuccess?.value||null,period,used:budget?.verified?budget.used:null,remaining:quota?quota.remaining:null,limit:300,plannedDaily:169,jobs:jobs.map(j=>{const q=JSON.parse(j.query_json);return {query_id:j.query_id,state:j.state,error:j.error,attempts:j.attempts,api:q.api,fuel:q.params.prodcd||'all'};}),runs,historySlots:(env.FUEL_HISTORY_SLOTS||'09:30,19:30').split(',').map(s=>s.trim()),historyStorage:storage?JSON.parse(storage.value):null,historyStorageWarning:capacityHealth?.value==='storage_warning',rawResponseRetention:'local archive only; upstream terms pending',lastGoodPreserved:true};
}
