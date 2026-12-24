import {refreshPublicPerformance} from '../../functions/_lib/public-performance.js';
import {flushCitizenMetrics,pruneDeliveryReceipts,configured} from '../../functions/_lib/metrics.js';
import {collectOperations,pruneOperations} from '../../functions/_lib/operations-schedule.js';
import {authorize} from '../../functions/_lib/metrics.js';
import {origin,json} from '../../functions/_lib/security.js';
import {saveDailyReport} from '../../functions/_lib/operations-report.js';
import {kstDay} from '../../functions/_lib/operations-store.js';
export async function scheduledRun(env,event){
 if(env.OPS_COLLECTOR_ENABLED!=='true')return {status:'disabled'};
 const now=event.scheduledTime??Date.now();let result;
 try{result=await collectOperations(env,{now,scheduled:true});}catch{result={status:'partial',results:{collector:'failed'}};}
 const clock=new Date(now+32400000);
 // First attempt 09:10 KST; later existing ticks recover failures/missed triggers.
 // refreshPublicPerformance returns before aggregation once yesterday is saved.
 if(clock.getUTCHours()*60+clock.getUTCMinutes()>=550){
  try{result.public_performance=await refreshPublicPerformance(env,now);if(result.public_performance.state==='unconfigured')result.status='partial';}catch(error){
   const reason=/^performance_[a-z_]+$/.test(error.message||'')?error.message:'refresh_failed';
   result.public_performance={state:'failed_previous_preserved',reason};result.status='partial';
  }
 }
 if(clock.getUTCMinutes()===10)try{await pruneOperations(env.METRICS_DB,now);}catch{result.cleanup='deferred';}
 try{result.delivery=await flushCitizenMetrics(env,now);}catch{result.delivery={state:'pending_or_unconfigured'};}
 if(configured(env)){try{await pruneDeliveryReceipts(env,now);result.receipt_cleanup='ok';}catch{result.receipt_cleanup='failed';}}else result.receipt_cleanup='disabled';
 if(env.OPS_REPORTS_ENABLED==='true'){
  const yesterday=kstDay(now-86400000),existing=await env.METRICS_DB.prepare('SELECT generated_at FROM ops_reports WHERE day=?').bind(yesterday).first();
  if(clock.getUTCHours()>=9&&!existing){await saveDailyReport(env,kstDay(now-86400000),now);result.report='saved';}
 }
 if(result.run_id){
  if(['partial','pending_or_unconfigured'].includes(result.delivery?.state)||result.receipt_cleanup==='failed')result.status='partial';
  await env.METRICS_DB.prepare('UPDATE ops_runs SET finished_at=?,status=?,result=? WHERE id=?').bind(Date.now(),result.status,JSON.stringify({...result.results,public_performance:result.public_performance,delivery:result.delivery,receipt_cleanup:result.receipt_cleanup}),result.run_id).run();
 }
 return result;
}
export default {scheduled(event,env,context){context.waitUntil(scheduledRun(env,event));},async fetch(request,env){
 if(new URL(request.url).pathname!=='/internal/ops-refresh'||request.method!=='POST')return new Response('Not found',{status:404});
 try{await authorize(request,env,{deriveActor:false});origin(request,env);return json(await collectOperations(env));}catch(error){return json({error:error.code||'collection_failed'},error.status||503);}
}};
