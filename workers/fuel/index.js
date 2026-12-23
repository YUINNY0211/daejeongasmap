import {preservePreviousStationDay} from '../../functions/_lib/fuel/station-history.js';
import {handleValidation} from '../../functions/_lib/fuel/validation-control.js';
import {enqueueCollection,consumeJob,enabled} from '../../functions/_lib/fuel/collector.js';
import {pruneFuel} from '../../functions/_lib/fuel/store.js';
import {refreshFuelCapacity} from '../../functions/_lib/fuel/capacity.js';
export default {
 async scheduled(event,env,ctx){if(env.FUEL_DB)ctx.waitUntil((async()=>{if(env.FUEL_CAPACITY_CHECK_ONLY==='true'){await refreshFuelCapacity(env,Date.now());return;}try{await preservePreviousStationDay(env.FUEL_DB,event.scheduledTime);}catch{console.warn('station_daily_fallback_failed');}await pruneFuel(env.FUEL_DB,event.scheduledTime);if(env.FUEL_VALIDATION_ONLY!=='true'&&enabled(env)&&await refreshFuelCapacity(env,event.scheduledTime))await enqueueCollection(env,event.scheduledTime);})());},
 async queue(batch,env){
  if(env.FUEL_CONSUMER_ENABLED!=='true'){batch.retryAll({delaySeconds:60});return;}
  if(!enabled(env))return;
  if(!await refreshFuelCapacity(env)){batch.retryAll({delaySeconds:60});return;}
  for(const message of batch.messages){if(env.FUEL_VALIDATION_ONLY==='true'){const job=await env.FUEL_DB.prepare('SELECT query_id FROM fuel_jobs WHERE id=?').bind(message.body?.jobId||'').first();if(job?.query_id!==-1){message.ack();continue;}}await consumeJob(env,message);}
 },
 fetch(request,env){return handleValidation(request,env);}
};
