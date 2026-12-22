// One account analytics query per collection window; failures revoke only fuel capacity.
import {approveCapacity,capacityPolicy} from './store.js';
export async function refreshFuelCapacity(env,now=Date.now(),fetcher=fetch){
 if(env.FUEL_CAPACITY_AUTO_ENABLED!=='true'||!env.CF_ANALYTICS_READ_TOKEN||!/^[a-f0-9]{32}$/.test(env.CF_ACCOUNT_ID||''))return false;
 const db=env.FUEL_DB;
 try{
  const policy=capacityPolicy(env),control=await db.prepare('SELECT * FROM fuel_controls WHERE id=1').first();
  const prior=await db.prepare("SELECT value FROM fuel_meta WHERE key='capacity_snapshot'").first();
  const currentPolicy=prior&&JSON.parse(prior.value).policy===policy.id;
  if(currentPolicy&&control?.capacity_until>now&&control.capacity_remaining>=30)return true;
  const poll=await db.prepare("SELECT value FROM fuel_meta WHERE key='capacity_poll'").first();
  if(currentPolicy&&poll&&Number(poll.value)>now-600000)return !!(control?.capacity_until>now&&control.capacity_remaining>0);
  await db.prepare("INSERT INTO fuel_meta VALUES('capacity_poll',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(now)).run();
  const day=new Date(now).toISOString().slice(0,10),end=new Date(now).toISOString(),filter=`datetime_geq:"${day}T00:00:00Z",datetime_lt:"${end}"`;
  const query=`{viewer{accounts(filter:{accountTag:"${env.CF_ACCOUNT_ID}"}){d1:d1AnalyticsAdaptiveGroups(limit:1,filter:{date_geq:"${day}",date_leq:"${day}"}){sum{rowsRead rowsWritten}} storage:d1StorageAdaptiveGroups(limit:100,filter:{date_geq:"${day}",date_leq:"${day}"}){dimensions{databaseId} max{databaseSizeBytes}} workers:workersInvocationsAdaptive(limit:1,filter:{${filter}}){sum{requests errors}} pages:pagesFunctionsInvocationsAdaptiveGroups(limit:1,filter:{${filter}}){sum{requests errors}} queue:queueMessageOperationsAdaptiveGroups(limit:1,filter:{${filter}}){sum{billableOperations}}}}}`;
  const r=await fetcher('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+env.CF_ANALYTICS_READ_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('metrics_unavailable');const result=await r.json();const accounts=result.data?.viewer?.accounts;
  if(result.errors?.length||accounts?.length!==1)throw Error('metrics_unavailable');const data=accounts[0];
  function sum(name,field){const rows=data[name];if(!Array.isArray(rows))throw Error('metrics_unavailable');return rows.reduce((total,row)=>{const n=row.sum?.[field];if(!Number.isSafeInteger(n)||n<0)throw Error('metrics_unavailable');return total+n;},0);}
  const sizes=data.storage;if(!Array.isArray(sizes)||sizes.length<Number(env.CF_EXPECTED_D1_COUNT||3)||sizes.length>=100)throw Error('storage_unobserved');
  const ids=new Set(),bytes=sizes.reduce((total,row)=>{const id=row.dimensions?.databaseId,n=row.max?.databaseSizeBytes;if(!id||ids.has(id)||!Number.isSafeInteger(n)||n<0)throw Error('storage_unobserved');ids.add(id);return total+n;},0);
  const own=sizes.find(row=>row.dimensions.databaseId===env.CF_FUEL_DATABASE_ID);if(!own)throw Error('storage_unobserved');
  // Default free protection is unchanged; paid mode uses bounded operational budgets.
  const remaining={workerRequestsRemaining:Math.max(0,policy.requests-sum('workers','requests')-sum('pages','requests')),d1ReadsRemaining:Math.max(0,policy.reads-sum('d1','rowsRead')),d1WritesRemaining:Math.max(0,policy.writes-sum('d1','rowsWritten')),queueOperationsRemaining:Math.max(0,policy.queue-sum('queue','billableOperations')),storageBytesRemaining:Math.max(0,Math.min(500*1024*1024-own.max.databaseSizeBytes,5*1024*1024*1024-bytes))};
  const maxAttempts=Math.min(60,Math.floor(remaining.workerRequestsRemaining/3),Math.floor(remaining.d1ReadsRemaining/10000),Math.floor(remaining.d1WritesRemaining/1500),Math.floor(remaining.queueOperationsRemaining/6));
  await approveCapacity(env,{observedAt:now,maxAttempts,...remaining},now);
  const storageWarning=own.max.databaseSizeBytes>=400*1024*1024||bytes>=4*1024*1024*1024;
  await db.batch([
   db.prepare("INSERT INTO fuel_meta VALUES('capacity_health',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(storageWarning?'storage_warning':'ok'),
   db.prepare("INSERT INTO fuel_meta VALUES('history_storage',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify({observedAt:now,ownBytes:own.max.databaseSizeBytes,accountBytes:bytes,warning:storageWarning,autoReduction:false,autoDeletion:false}))
  ]);return true;
 }catch(error){
  const reason=['metrics_unavailable','storage_unobserved','capacity_headroom_insufficient','capacity_snapshot_replayed','invalid_capacity_snapshot','invalid_capacity_mode'].includes(error.message)?error.message:'capacity_guard_failed';
  await db.batch([db.prepare('UPDATE fuel_controls SET capacity_until=0,capacity_remaining=0 WHERE id=1'),db.prepare("INSERT INTO fuel_meta VALUES('capacity_health',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(reason)]);return false;
 }
}
