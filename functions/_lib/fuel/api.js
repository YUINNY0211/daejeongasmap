import {authorize} from '../metrics.js';
import {origin,body,fields,json,Fault} from '../security.js';
import {publicSnapshot,fuelStatus,reconcileQuota,approveCapacity} from './store.js';
import {enqueueCollection,enqueueValidation} from './collector.js';
export async function handleFuel({request,env},now=Date.now()){
 const path=new URL(request.url).pathname;
 try{
  if(path==='/api/fuel/prices'){
   if(request.method!=='GET')return json({error:'method_not_allowed'},405);
   const result=await publicSnapshot(env,now);
   return Response.json(result,{headers:{'Cache-Control':'public, max-age=60, s-maxage=300','X-Content-Type-Options':'nosniff'}});
  }
  if(!['/ops/api/fuel/status','/ops/api/fuel/refresh','/ops/api/fuel/validate','/ops/api/fuel/quota','/ops/api/fuel/capacity'].includes(path))return json({error:'not_found'},404);
  await authorize(request,env);
  if(path.endsWith('/status'))return request.method==='GET'?json(await fuelStatus(env,now)):json({error:'method_not_allowed'},405);
  if(request.method!=='POST')return json({error:'method_not_allowed'},405);
  origin(request,env);const input=await body(request,1024);
  if(path.endsWith('/quota')){fields(input,['externalCalls','pause']);return json(await reconcileQuota(env,input,now));}
  if(path.endsWith('/capacity')){fields(input,['observedAt','maxAttempts','workerRequestsRemaining','d1ReadsRemaining','d1WritesRemaining','queueOperationsRemaining','storageBytesRemaining']);return json(await approveCapacity(env,input,now));}
  fields(input,[]);
  if(path.endsWith('/validate')){const result=await enqueueValidation(env,now);return json(result,result.state==='queued'?202:409);}
  if(env.OPS_FUEL_MANUAL_ENABLED!=='true')return json({error:'manual_refresh_disabled'},503);
  const result=await enqueueCollection(env,now,true);return json(result,result.state==='queued'?202:409);
 }catch(e){
  if(e instanceof Fault)return json({error:e.code},e.status);
  const allowed=['fuel_unconfigured','collection_disabled','quota_reset_unverified','quota_baseline_unverified','quota_exhausted','dispatch_failed','validation_disabled','invalid_quota_update','invalid_capacity_snapshot','capacity_headroom_insufficient','capacity_snapshot_replayed','capacity_unverified','quota_or_capacity_insufficient','operator_paused','external_usage_unverified'];
  return json({error:allowed.includes(e.message)?e.message:'fuel_unavailable'},503);
 }
}
