import {flushCitizenMetrics,pruneDeliveryReceipts,configured} from '../../functions/_lib/metrics.js';
import {runCollector} from '../../functions/_lib/operations-collector.js';
import {saveDailyReport} from '../../functions/_lib/operations-report.js';
import {kstDay} from '../../functions/_lib/operations-store.js';
export async function scheduledRun(env,event){
 if(env.OPS_COLLECTOR_ENABLED!=='true')return {status:'disabled'};
 const now=event.scheduledTime??Date.now(),result=await runCollector(env,{now});
 const clock=new Date(now+32400000);
 try{result.delivery=await flushCitizenMetrics(env,now);}catch{result.delivery={state:'pending_or_unconfigured'};}
 if(configured(env)){try{await pruneDeliveryReceipts(env,now);result.receipt_cleanup='ok';}catch{result.receipt_cleanup='failed';}}else result.receipt_cleanup='disabled';
 if(env.OPS_REPORTS_ENABLED==='true'){
  const yesterday=kstDay(now-86400000),existing=await env.METRICS_DB.prepare('SELECT generated_at FROM ops_reports WHERE day=?').bind(yesterday).first();
  if(clock.getUTCHours()>=9&&(!existing||clock.getUTCMinutes()===0)){await saveDailyReport(env,kstDay(now-86400000),now);result.report='saved';}
 }
 if(result.run_id){
  if(['partial','pending_or_unconfigured'].includes(result.delivery?.state)||result.receipt_cleanup==='failed')result.status='partial';
  await env.METRICS_DB.prepare('UPDATE ops_runs SET finished_at=?,status=?,result=? WHERE id=?').bind(Date.now(),result.status,JSON.stringify({...result.results,delivery:result.delivery,receipt_cleanup:result.receipt_cleanup}),result.run_id).run();
 }
 return result;
}
export default {scheduled(event,env,context){context.waitUntil(scheduledRun(env,event));},fetch(){return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});}};
