import {serviceAchievements} from './service-achievements.js';
import {drainMetricOutbox} from './metrics-delivery.js';
import {buildOperatingReport} from './operations-report.js';
import {handleOpsCitizen} from './ops-citizen.js';
import {operationsSources} from './operations-sources.js';
import {dashboardDays,dashboardCsv,groupDashboardMonths} from '../../assets/ops-dashboard-model.js';
import {admin,body,fields,origin,json,Fault,fail} from './security.js';
import {validateMetric,CLIENT_METRICS} from '../../assets/metrics-contract.js';
import {visitFeatureEnabled} from './visit-observation-policy.js';
export const dayKST=ms=>new Date(ms+9*3600000).toISOString().slice(0,10);
const digest=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
export const configured=env=>env.METRICS_ENABLED==='true'&&!!env.METRICS_DB;
export async function ingest(env,{id,events,source='client',day:observedDay},now=Date.now()){
 if(!configured(env))throw Error('metrics_disabled');
 if(!Array.isArray(events)||!events.length||events.length>20)fail(400,'invalid_events');
 const grouped=new Map();
 for(const raw of events){let e;try{e=validateMetric(raw,source);}catch{fail(400,'invalid_metric');}if(['address_copy','phone_request'].includes(e.metric)||e.metric==='visit_classification'&&!visitFeatureEnabled(env,'METRICS_VISIT_CLASSIFICATION_ENABLED')||e.metric==='launch_mode'&&!visitFeatureEnabled(env,'METRICS_HOME_LAUNCH_ENABLED'))continue;const key=e.metric+'|'+e.dimension;const old=grouped.get(key);if(old)old.count+=e.count;else grouped.set(key,e);}
 if(!grouped.size)return {ok:true,ignored:true};
 const values=[...grouped.values()].sort((a,b)=>(a.metric+'|'+a.dimension).localeCompare(b.metric+'|'+b.dimension));
 const stationIds=source==='client'?[...new Set(values.filter(e=>CLIENT_METRICS[e.metric]?.[0]==='station').map(e=>Number(e.dimension)))]:[];
 if(stationIds.length){if(!env.DB)fail(503,'station_validation_unavailable');const found=(await env.DB.prepare('SELECT id FROM citizen_stations WHERE active=1 AND visible=1 AND id IN ('+stationIds.map(()=>'?').join(',')+')').bind(...stationIds).all()).results;if(found.length!==stationIds.length)fail(400,'unknown_station');}
 const fingerprint=await digest(JSON.stringify([source,values])),nonce=crypto.randomUUID(),db=env.METRICS_DB,day=source==='server'&&observedDay?observedDay:dayKST(now);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day>dayKST(now)||day<dayKST(now-7*86400000))fail(400,'invalid_observed_day');
 const budgetDay=dayKST(now);
 const receipt=db.prepare('INSERT OR IGNORE INTO metric_batches(id,fingerprint,nonce,accepted_at) SELECT ?,?,?,? WHERE COALESCE((SELECT batches FROM metric_budget WHERE day=?),0)<?').bind(id,fingerprint,nonce,now,budgetDay,source==='server'?2000:500);
 const exists='EXISTS(SELECT 1 FROM metric_batches WHERE id=? AND nonce=?)';
 const budget=db.prepare('INSERT INTO metric_budget(day,batches) SELECT ?,1 WHERE '+exists+' ON CONFLICT(day) DO UPDATE SET batches=batches+1').bind(budgetDay,id,nonce);
 const writes=values.map(e=>db.prepare('INSERT INTO metric_daily(day,source,metric,dimension,value,updated_at) SELECT ?,?,?,?,?,? WHERE '+exists+' ON CONFLICT(day,source,metric,dimension) DO UPDATE SET value=value+excluded.value,updated_at=excluded.updated_at').bind(day,source,e.metric,e.dimension,e.count,now,id,nonce));
 const out=await db.batch([receipt,budget,...writes]);
 if(!out[0].meta.changes){const previous=await db.prepare('SELECT fingerprint FROM metric_batches WHERE id=?').bind(id).first();if(!previous)fail(429,'daily_budget');if(previous.fingerprint!==fingerprint)fail(409,'batch_conflict');return {ok:true,duplicate:true};}
 return {ok:true,day,source};
}
// Best-effort, idempotent server-confirmed counts. Never blocks a citizen response.
export const flushCitizenMetrics=(env,now)=>drainMetricOutbox(env,ingest,now);
export function queueCitizenMetric(context,b,route,options={}){
 if(!configured(context.env))return;
 const metric=route==='reports'?(b.status==='received'?'feedback_received':'feedback_not_received'):route==='manage'?(b.operation==='cancel'?'feedback_cancel':'feedback_change'):'suggestion_'+b.category;
 const job=options.outboxStored?flushCitizenMetrics(context.env).catch(()=>console.warn('metrics_delivery_pending')):digest('citizen:'+route+':'+b.requestId).then(id=>ingest(context.env,{id:'s_'+id,source:'server',events:[{metric}]})).catch(()=>{console.warn('metrics_server_count_unavailable');});
 try{if(typeof context.waitUntil==='function')context.waitUntil(job);}catch{console.warn('metrics_background_unavailable');}
}
export async function authorize(request,env,{deriveActor=true}={}){
 const local=env.LOCAL_TEST_MODE==='true'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(env.PUBLIC_ORIGIN||'')&&new URL(request.url).origin===env.PUBLIC_ORIGIN;
 if(local&&env.LOCAL_ADMIN_TEST_TOKEN?.length>=32&&request.headers.get('X-Local-Admin')===env.LOCAL_ADMIN_TEST_TOKEN)return 'isolated_local_admin';
 if(env.LOCAL_TEST_MODE==='true')fail(403,'local_mode_host_denied');
 if(new URL(request.url).origin!=='https://daejeongasmap.kr')fail(403,'admin_host_denied');
 return await admin(request,env,fetch,{deriveActor});
}
export async function pruneDeliveryReceipts(env,now=Date.now()){
 if(!configured(env))return;
 // Metrics delivery receipts only; never touches citizen data or daily totals.
 await env.METRICS_DB.prepare("DELETE FROM metric_batches WHERE id IN (SELECT id FROM metric_batches WHERE (accepted_at<? AND substr(id,1,2)<>'o_') OR accepted_at<? LIMIT 500)").bind(now-86400000,now-14*86400000).run();
}
export function periodKey(day,period){
 if(period==='month')return day.slice(0,7);if(period==='year')return day.slice(0,4);if(period==='cumulative')return '전체';
 if(period==='week'){const date=new Date(day+'T00:00:00Z'),offset=(date.getUTCDay()+6)%7;date.setUTCDate(date.getUTCDate()-offset);return date.toISOString().slice(0,10);}
 return day;
}
export function aggregate(rows,period='day'){
 const map=new Map();for(const row of rows){const key=JSON.stringify([periodKey(row.day,period),row.source,row.metric,row.dimension]);const r=map.get(key);if(r)r.value+=row.value;else map.set(key,{period:periodKey(row.day,period),source:row.source,metric:row.metric,dimension:row.dimension,value:row.value});}return [...map.values()];
}
export const csv=rows=>'\ufeff'+[['기간','출처','지표','분류','합계','timezone','state','observed_at','definition_version'],...rows.map(r=>[r.period,r.source,r.metric,r.dimension,r.value,r.timezone||'',r.state||'observed_only',r.observed_at||'',r.definition_version||1])].map(row=>row.map(value=>'"'+String(value).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
export async function handleMetrics({request,env,operatorRoute=false},deps={}){
 try{
  const url=new URL(request.url),route=url.pathname.replace(/^\/api\/metrics\/?/,'');
  if(route==='refresh'){
   if(!operatorRoute)fail(404,'not_found');
   await authorize(request,env);if(request.method!=='POST')fail(405,'method_not_allowed');origin(request,env);
   if(!env.OPS_COLLECTOR)return json({error:'collector_unconfigured'},503);
   const u=new URL(request.url);u.pathname='/internal/ops-refresh';u.search='';
   const response=await env.OPS_COLLECTOR.fetch(new Request(u,{method:'POST',headers:request.headers}));
   // The caller already passed Access above. A downstream service denial is
   // a collector failure, not proof that the operator's browser session expired.
   if([401,403].includes(response.status))return json({error:'collector_authorization_failed'},503);
   return response;
  }
  if(route==='config'&&request.method==='GET')return json({enabled:configured(env),version:1,timezone:'Asia/Seoul',visitor_tracking:false,visitClassificationEnabled:configured(env)&&visitFeatureEnabled(env,'METRICS_VISIT_CLASSIFICATION_ENABLED'),homeLaunchEnabled:configured(env)&&visitFeatureEnabled(env,'METRICS_HOME_LAUNCH_ENABLED')});
  if(['daily-report','reports'].includes(route)){
   await authorize(request,env);if(request.method!=='GET')fail(405,'method_not_allowed');
   const day=url.searchParams.get('day')||dayKST(Date.now()-86400000);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||Number.isNaN(Date.parse(day))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)fail(400,'invalid_day');
   if(route==='daily-report')return json(await buildOperatingReport(env,day));
   const db=env.OPS_ARCHIVE_DB||env.METRICS_DB;if(!db)return json({reports:[],status:'미연동'});
   const rows=(await db.prepare('SELECT day,generated_at,status FROM ops_reports ORDER BY day DESC LIMIT 31').all()).results;
   const report=await db.prepare('SELECT payload FROM ops_reports WHERE day=?').bind(day).first();
   return json({reports:rows,report:report?JSON.parse(report.payload):null});
  }
  if(route==='citizen'){const actor=await authorize(request,env);const test=url.searchParams.get('scope')==='local_test'&&env.LOCAL_TEST_MODE==='true';const citizenEnv=env.OPS_CITIZEN_READ_DB&&!test?{...env,DB:env.OPS_CITIZEN_READ_DB,LOCAL_TEST_MODE:'false',OPS_ADMIN_WRITES_ENABLED:'false'}:env;return await handleOpsCitizen(request,citizenEnv,actor,deps.now??Date.now());}
  if(route==='achievements'){await authorize(request,env);if(request.method!=='GET')fail(405,'method_not_allowed');return json(await serviceAchievements(env,dayKST(Date.now())));}
  if(route==='integrations'){
   await authorize(request,env);if(request.method!=='GET')fail(405,'method_not_allowed');
   const start=url.searchParams.get('start')||dayKST(Date.now()),end=url.searchParams.get('end')||start;
   const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
   if(!valid(start)||!valid(end)||start>end||Date.parse(end)-Date.parse(start)>366*5*86400000)fail(400,'invalid_range');
   const period=url.searchParams.get('period')||'day';if(!['day','week','month','year','cumulative'].includes(period))fail(400,'invalid_period');return json(await operationsSources({...env,OPS_PERIOD:period},start,end,url.searchParams.get('contextStart')||start));
  }
  if(route==='batch'){
   if(!configured(env))return json({error:'metrics_disabled'},503);
   if(request.method!=='POST')fail(405,'method_not_allowed');origin(request,env);const b=await body(request,4096);fields(b,['batchId','createdAt','events']);
   const anonymousObservation=b.createdAt===undefined&&Array.isArray(b.events)&&b.events.length>0&&b.events.every(e=>['visit_classification','launch_mode'].includes(e?.metric));
   if(typeof b.batchId!=='string'||!/^\w[\w-]{15,63}$/.test(b.batchId)||!anonymousObservation&&(!Number.isSafeInteger(b.createdAt)||Math.abs((deps.now??Date.now())-b.createdAt)>600000))fail(400,'invalid_batch');
   return json(await ingest(env,{id:b.batchId,events:b.events},deps.now??Date.now()));
  }
  await authorize(request,env);
  if(!configured(env))return json({error:'metrics_disabled'},503);
  if(request.method!=='GET')fail(405,'method_not_allowed');
  const end=url.searchParams.get('end')||dayKST(Date.now()),start=url.searchParams.get('start')||end,period=url.searchParams.get('period')||'day';
  const valid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
  if(!valid(start)||!valid(end)||start>end||Date.parse(end)-Date.parse(start)>366*5*86400000||!['day','week','month','year','cumulative'].includes(period))fail(400,'invalid_range');
  const contextStart=url.searchParams.get('contextStart')||start;if(!valid(contextStart)||contextStart>start||Date.parse(start)-Date.parse(contextStart)>31*86400000)fail(400,'invalid_context_range');
  const localTest=url.searchParams.get('scope')==='local_test'&&env.LOCAL_TEST_MODE==='true';
  const realOnly=env.LOCAL_DASHBOARD_REAL_ONLY==='true'&&!localTest;
  const featureDB=realOnly?env.OPS_METRICS_READ_DB:env.METRICS_DB;
  const rows=featureDB?(await featureDB.prepare("SELECT day,source,metric,dimension,value FROM metric_daily WHERE day>=? AND day<=? AND metric<>'suggestion_site' ORDER BY day,source,metric,dimension LIMIT 20001").bind(contextStart,end).all()).results:[];
  const observationDB=realOnly?env.LOCAL_VISIT_OBSERVATION_DB:featureDB;
  if(realOnly&&observationDB){const local=(await observationDB.prepare("SELECT day,source,metric,dimension,value FROM metric_daily WHERE day>=? AND day<=? AND metric IN ('visit_classification','launch_mode') ORDER BY day").bind(contextStart,end).all()).results;rows.push(...local);}
  const collection={scope:realOnly&&observationDB?'local_browser_observations':'stored_observations'};
  for(const [key,metric]of [['returningStart','visit_classification'],['homeStart','launch_mode']])collection[key]=observationDB?(await observationDB.prepare('SELECT MIN(day) value FROM metric_daily WHERE metric=?').bind(metric).first())?.value:null;
  if(rows.length>20000)fail(413,'range_too_large');const summary=aggregate(rows.filter(r=>r.day>=start&&r.day<=end),period);
  const stationIds=[...new Set(rows.filter(r=>r.metric==='station_detail'&&/^[1-9]\d{0,5}$/.test(r.dimension)).map(r=>Number(r.dimension)))];
  const stations={},queryWarnings=[];if(stationIds.length){
   // Optional station names must not discard successfully read feature/visit totals.
   try{if(!env.DB)throw Error('station_db_unavailable');for(let i=0;i<stationIds.length;i+=80){const part=stationIds.slice(i,i+80),found=(await env.DB.prepare('SELECT id,display_name FROM citizen_stations WHERE id IN ('+part.map(()=>'?').join(',')+')').bind(...part).all()).results;for(const r of found)stations[r.id]=r.display_name;}}
   catch{queryWarnings.push('station_names_unavailable');}
  }
  // CSV needs complete name lookup; report the failure instead of a silent partial export.
  if(route==='csv'&&queryWarnings.length)fail(503,'station_names_unavailable');
  if(route==='csv'){const kind=url.searchParams.get('kind')||'summary';if(!['summary','details'].includes(kind))fail(400,'invalid_csv_kind');const external=localTest?{}:await operationsSources({...env,OPS_PERIOD:period},start,end);return new Response(dashboardCsv(url.searchParams.get('interval')==='month'?groupDashboardMonths(dashboardDays(start,end,external.traffic,rows,stations,collection)):dashboardDays(start,end,external.traffic,rows,stations,collection),kind),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="gasmap-'+kind+'-'+start+'-'+end+'.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
  if(!['summary','report'].includes(route))fail(404,'not_found');
  const baseline=await env.METRICS_DB.prepare('SELECT payload FROM source_snapshots WHERE id=?').bind('opening-operator-transcription').first();
  let comparisons=null;
  if(route==='report'&&start===end){const previous=new Date(Date.parse(start)-86400000).toISOString().slice(0,10);const prior=(await env.METRICS_DB.prepare('SELECT source,metric,dimension,value FROM metric_daily WHERE day=?').bind(previous).all()).results;comparisons=summary.map(r=>{const old=prior.find(p=>p.source===r.source&&p.metric===r.metric&&p.dimension===r.dimension);return {metric:r.metric,dimension:r.dimension,source:r.source,previous_day:previous,previous:old?.value??null,change:old?r.value-old.value:null,note:'관측 합계 비교; 이전 자료 없음은 0건이 아님'};});}
  const latest=featureDB?await featureDB.prepare('SELECT MAX(updated_at) AS value FROM metric_daily').first():null;
  return json({title:'⛽ 대전가스맵 일일 운영 보고',localPreview:env.LOCAL_TEST_MODE==='true',start,end,timezone:'Asia/Seoul',period,rows:summary,daily_rows:rows,stations,collection,query_warnings:queryWarnings,external_observations:route==='report'?await operationsSources(env,start,end):undefined,comparisons,last_observed_at:latest?.value??null,queried_at:Date.now(),visits:null,page_views:null,referrers:null,devices:null,visit_trend:null,retention_evidence:{observed_at:'2026-11-30T04:00:02.268+09:00',general:'success',security:'success',live_status:'미확인',source:'기존 운영 API 읽기 검증 기록'},analysis:{status:'AI 미연동',note:'수치와 누락 상태만 제공. 자동 개선 판단·메일 발송·일정 등록 없음'},coverage:{status:'observed_only',note:'행 없음은 사용 0건의 증명이 아닙니다. 수집 비활성·실패·미방문 구간은 구분되지 않으며 서버 확정 집계도 전송 장애 시 누락될 수 있습니다.'},baseline:baseline?JSON.parse(baseline.payload):null,baseline_added:false,external:{cloudflare:'미연동',gmail:'미연동',google:'미연동',naver:'미연동',returning:'미수집',site_uptime:'미연동'},server_counts:'best_effort; no durable outbox yet'});
 }catch(e){return json({error:e instanceof Fault?e.code:'metrics_unavailable'},e instanceof Fault?e.status:503);}
}
