import {queryPlan,slotAt,slots,normalizeResponse,collectionReady,dispatchReady} from './contract.js';
import {ensureBudget,reserveAttempt,savePrices,finishJob,quotaState,pruneFuel} from './store.js';
export const enabled=collectionReady;
export async function enqueueCollection(env,now=Date.now(),manual=false,validation=false){
 if(!dispatchReady(env))throw Error('collection_disabled');const period=await ensureBudget(env,now);
 const budget=await env.FUEL_DB.prepare('SELECT used,blocked FROM fuel_budget WHERE period=?').bind(period).first();if(!budget||budget.blocked||budget.used>=300)throw Error('quota_exhausted');
 const quota=await quotaState(env,now);if(quota.reason)throw Error(quota.reason);await pruneFuel(env.FUEL_DB,now);
 const {day,time}=slotAt(now);if(!manual&&!validation&&!slots.includes(time))return {state:'not_due'};
 const slot=validation?'validation:daejeon-average':manual?'manual:'+Math.floor(now/600000):day+'T'+time,id=crypto.randomUUID(),db=env.FUEL_DB;
 // National current once daily; no recent/history API in the operational plan.
 const national=!manual&&time==='01:30',indices=validation?[-1]:queryPlan.map((_,i)=>i).filter(i=>national||i<28);
 if(quota.remaining<indices.length||quota.capacityRemaining<indices.length)throw Error('quota_or_capacity_insufficient');
 await db.batch([db.prepare("UPDATE fuel_jobs SET state='blocked',error='lease_expired' WHERE run_id IN (SELECT id FROM fuel_runs WHERE state='running' AND lease_until<=?) AND state NOT IN ('success','failed','blocked')").bind(now),db.prepare("UPDATE fuel_runs SET state='expired',finished_at=? WHERE state='running' AND lease_until<=?").bind(now,now)]);
 const setup=[db.prepare('INSERT INTO fuel_lock VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET run_id=excluded.run_id,lease_until=excluded.lease_until WHERE fuel_lock.lease_until<=?').bind(id,now+20*60000,now),db.prepare("INSERT OR IGNORE INTO fuel_runs(id,slot,started_at,lease_until,state,expected) SELECT ?,?,?,?,'running',? WHERE EXISTS(SELECT 1 FROM fuel_lock WHERE id=1 AND run_id=?)").bind(id,slot,now,now+20*60000,indices.length,id)];
 for(const i of indices)setup.push(db.prepare("INSERT OR IGNORE INTO fuel_jobs(id,run_id,query_id,query_json,state) SELECT ?,?,?,?,'pending' WHERE EXISTS(SELECT 1 FROM fuel_runs WHERE id=?)").bind(id+':'+i,id,i,JSON.stringify(i===-1?{api:'avgSidoPrice',params:{sido:'17'}}:queryPlan[i]),id));
 const out=await db.batch(setup);
 if(!out[1].meta.changes){await db.prepare('DELETE FROM fuel_lock WHERE run_id=?').bind(id).run();return {state:'duplicate_or_busy'};}
 try{await env.FUEL_QUEUE.sendBatch(indices.map(i=>({body:{jobId:id+':'+i}})));}
 catch{await db.batch([db.prepare("UPDATE fuel_jobs SET state='blocked',error='dispatch_failed' WHERE run_id=?").bind(id),db.prepare("UPDATE fuel_runs SET state='dispatch_failed',finished_at=? WHERE id=?").bind(now,id),db.prepare('DELETE FROM fuel_lock WHERE run_id=?').bind(id)]);throw Error('dispatch_failed');}
 return {state:'queued',runId:id,jobs:indices.length};
}
export async function consumeJob(env,message,{now=Date.now(),fetcher=fetch}={}){
 if(!enabled(env)){message.ack();return;}
 const db=env.FUEL_DB,job=await db.prepare('SELECT * FROM fuel_jobs WHERE id=?').bind(message.body?.jobId||'').first();
 if(!job){message.ack();return;}
 if(job.query_id===-1&&env.FUEL_VALIDATION_DISCARD_PRICES==='true'&&(await db.prepare("SELECT value FROM fuel_meta WHERE key='validation_closed'").first())?.value==='true'){message.ack();return;}
 let reservation;try{reservation=await reserveAttempt(env,job.id,now);}catch{await finishJob(db,job,null,'blocked','quota_unverified',now);message.ack();return;}
 if(!reservation){await finishJob(db,job,null,'blocked','quota_or_duplicate_or_expired',now);message.ack();return;}
 const query=JSON.parse(job.query_json);let error=null,rows,validationInfo=null;
 if(job.query_id===-1&&env.FUEL_VALIDATION_DISCARD_PRICES==='true')await db.prepare("INSERT INTO fuel_meta VALUES('validation_closed','true') ON CONFLICT(key) DO UPDATE SET value='true'").run();
 try{
  if(!queryPlan.some(q=>q.api===query.api&&JSON.stringify(q.params)===JSON.stringify(query.params)))throw Error('invalid_query');
  const keyParam=env.OPINET_AUTH_PARAM||'certkey';if(!['certkey','code'].includes(keyParam))throw Error('invalid_profile');
  const url=new URL('https://www.opinet.co.kr/api/'+query.api+'.do');url.search=new URLSearchParams({...query.params,out:'json',[keyParam]:env.OPINET_API_KEY}).toString();
  const response=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(response.status===429){await db.prepare('UPDATE fuel_budget SET blocked=1 WHERE period=?').bind(reservation.period).run();throw Error('upstream_limit');}
  if(!response.ok)throw Error('upstream_http');
  const text=await response.text();if(text.length>2*1024*1024)throw Error('response_too_large');
  rows=normalizeResponse(query,JSON.parse(text),now);if(job.query_id===-1&&new Set(rows.map(r=>r.fuel)).size!==5)throw Error('incomplete_fuels');if(job.query_id===-1&&env.FUEL_VALIDATION_DISCARD_PRICES==='true'){validationInfo={state:'success',httpStatus:response.status,fuelCount:rows.length,fuelCodes:[...new Set(rows.map(r=>r.fuel))],responseBytes:new TextEncoder().encode(text).length,pricesPersisted:false,receivedAt:new Date(now).toISOString()};}else {const run=await db.prepare('SELECT slot FROM fuel_runs WHERE id=?').bind(job.run_id).first();await savePrices(db,rows,{slot:run?.slot,historySlots:env.FUEL_HISTORY_SLOTS||'09:30,19:30',stationHistory:env.FUEL_STATION_HISTORY_ENABLED==='true'});}
 }catch(e){error=['upstream_limit','upstream_http','response_too_large','no_valid_prices','region_mismatch','identity_mismatch','invalid_response','date_missing','invalid_query','invalid_profile','incomplete_fuels'].includes(e.message)?e.message:'upstream_or_storage_failed';}
 if(job.query_id===-1&&env.FUEL_VALIDATION_DISCARD_PRICES==='true')await db.prepare("INSERT INTO fuel_meta VALUES('validation_result',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify(validationInfo||{state:'failed',reason:error,pricesPersisted:false,receivedAt:new Date(now).toISOString()})).run();
 if(error){const retry=job.query_id!==-1&&job.attempts===0&&error!=='upstream_limit';await finishJob(db,job,reservation.id,retry?'retry':'failed',error,Date.now());if(retry)message.retry({delaySeconds:60});else message.ack();return;}
 await finishJob(db,job,reservation.id,'success',null,Date.now());message.ack();
}

export async function enqueueValidation(env,now=Date.now()){if(env.OPS_FUEL_VALIDATION_ENABLED!=='true')throw Error('validation_disabled');return enqueueCollection(env,now,false,true);}
