export const citizenMetric=(b,route)=>route==='reports'?(b.status==='received'?'feedback_received':'feedback_not_received'):route==='manage'?(b.operation==='cancel'?'feedback_cancel':'feedback_change'):'suggestion_'+b.category;
export function outboxMutation(db,env,b,route,now){
 if(env.METRICS_OUTBOX_ENABLED!=='true'||env.METRICS_ENABLED!=='true'||!env.METRICS_DB)return null;
 // Fresh random delivery key, never a citizen/client/manage identifier.
 const day=new Date(now+32400000).toISOString().slice(0,10),bucket=Date.parse(day+'T00:00:00+09:00');
 return db.prepare('INSERT INTO ops_metric_outbox(delivery_id,day,metric,created_at) VALUES(?,?,?,?)').bind(crypto.randomUUID(),day,citizenMetric(b,route),bucket);
}
export async function drainMetricOutbox(env,ingest,now=Date.now()){
 if(env.METRICS_OUTBOX_ENABLED!=='true'||!env.DB||!env.METRICS_DB)return {state:'disabled'};
 const rows=(await env.DB.prepare("SELECT delivery_id,day,metric,created_at FROM ops_metric_outbox WHERE state='pending' ORDER BY created_at LIMIT 50").all()).results;
 let delivered=0,failed=0,expired=0;
 for(const row of rows){if(row.created_at<now-7*86400000){await env.DB.prepare("UPDATE ops_metric_outbox SET state='expired' WHERE delivery_id=? AND state='pending'").bind(row.delivery_id).run();expired++;continue;}
  try{await ingest(env,{id:'o_'+row.delivery_id,source:'server',day:row.day,events:[{metric:row.metric}]},now);await env.DB.prepare("UPDATE ops_metric_outbox SET state='delivered',delivered_at=? WHERE delivery_id=? AND state='pending'").bind(Date.parse(new Date(now+32400000).toISOString().slice(0,10)+'T00:00:00+09:00'),row.delivery_id).run();delivered++;}catch{failed++;}
 }
 // Only this delivery table; original retention Worker and citizen records untouched.
 await env.DB.prepare("DELETE FROM ops_metric_outbox WHERE delivery_id IN (SELECT delivery_id FROM ops_metric_outbox WHERE state<>'pending' AND created_at<? LIMIT 500)").bind(now-14*86400000).run();
 return {state:failed||expired?'partial':'ok',delivered,failed,expired};
}
