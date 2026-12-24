import {storeSnapshot,kstDay,officialStart} from './operations-store.js';
import {countGmail,collectGoogleSearch} from './operations-google.js';
const ISO=ms=>new Date(ms).toISOString();
async function cf(env,query,fetcher){
 if(!env.OPS_CF_READ_TOKEN||!/^[a-f0-9]{32}$/.test(env.OPS_CF_ACCOUNT||''))throw Error('cloudflare_read_auth_missing');
 const response=await fetcher('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+env.OPS_CF_READ_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query}),redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('cloudflare_http_'+response.status);const result=await response.json();if(result.errors?.length)throw Error('cloudflare_graphql_failed');
 const accounts=result.data?.viewer?.accounts;if(accounts?.length!==1)throw Error('cloudflare_account_ambiguous');return accounts[0];
}
export async function collectRumDay(env,day,now=Date.now(),fetcher=fetch){
 const start=Math.max(officialStart,Date.parse(day+'T00:00:00+09:00')),end=Math.min(now,Date.parse(day+'T00:00:00+09:00')+86400000);
 if(!Number.isFinite(start)||start>=end)throw Error('rum_day_unavailable');
 if(!/^[a-f0-9]{32}$/.test(env.OPS_RUM_SITE_TAG||''))throw Error('rum_site_missing');
 const filter=`datetime_geq:"${ISO(start)}",datetime_lt:"${ISO(end)}",requestHost:"daejeongasmap.kr",siteTag:"${env.OPS_RUM_SITE_TAG}",bot:0,requestPath_neq:"/ops",requestPath_notlike:"/ops/%"`;
 const groups=[['total',null],['devices','deviceType'],['referrers','refererHost'],['browsers','userAgentBrowser'],['pages','requestPath']];
 const fields=groups.map(([name,dim])=>`${name}:rumPageloadEventsAdaptiveGroups(limit:100,filter:{${filter}}){count sum{visits} avg{sampleInterval}${dim?' dimensions{'+dim+'}':''}}`).join(' ');
 const data=await cf(env,`{viewer{accounts(filter:{accountTag:"${env.OPS_CF_ACCOUNT}"}){${fields}}}}`,fetcher);
 return {day,start:ISO(start),end:ISO(end),partial:end===now||start===officialStart,queried_at:ISO(now),scope:'citizen_paths',operatorPathsExcluded:true,data,truncated_dimensions:groups.filter(([n,d])=>d&&data[n]?.length===100).map(([n])=>n)};
}
export async function collectCitizen(env,now=Date.now()){
 if(!env.DB)throw Error('citizen_binding_missing');
 const queries={suggestion_daily:"SELECT date(created/1000,'unixepoch','+9 hours') day,category,status,COUNT(*) value FROM citizen_suggestions WHERE created>=? GROUP BY day,category,status",feedback_daily:"SELECT date(created/1000,'unixepoch','+9 hours') day,status,withdrawn,COUNT(*) value FROM citizen_reports WHERE created>=? GROUP BY day,status,withdrawn",retention_recent:'SELECT created,kind,status,deleted,remaining FROM citizen_retention_log ORDER BY created DESC LIMIT 4'};
 const citizen={};for(const [name,query] of Object.entries(queries)){const stmt=env.DB.prepare(query);const result=await (name==='retention_recent'?stmt:stmt.bind(officialStart)).all();citizen[name]={http:200,body:{result:[{success:true,results:result.results,meta:{rows_written:0,changed_db:false}}]}};}
 return {queried_at:ISO(now),citizen};
}
export async function runCollector(env,{now=Date.now(),fetcher=fetch}={}){
 if(env.OPS_COLLECTOR_ENABLED!=='true'||!env.METRICS_DB)return {status:'disabled'};
 const db=env.METRICS_DB,id=crypto.randomUUID(),today=kstDay(now),yesterday=kstDay(now-86400000),results={};
 await db.prepare('INSERT INTO ops_runs VALUES(?,?,NULL,?,?)').bind(id,now,'running','{}').run();
 // Independent sources: one denied API must not stop all collection.
 for(const day of [today,yesterday]){try{const payload=await collectRumDay(env,day,now,fetcher);await storeSnapshot(db,{source:'cloudflare.rum',day,payload,state:day===today?'partial':'provisional'},now);results['rum:'+day]='ok';}catch(error){results['rum:'+day]=error.code==='rum_invalid_response'?'rejected_invalid_response':'failed_or_unconfigured';if(error.issues)results['rum_validation:'+day]=error.issues;}}
 try{await storeSnapshot(db,{source:'citizen',day:today,payload:await collectCitizen(env,now),state:'partial'},now);results.citizen='ok';}catch{results.citizen='failed_or_unconfigured';}
 if(env.OPS_GMAIL_COLLECTION_ENABLED==='true')for(const day of [yesterday]){
  try{const payload=await countGmail(env,day,fetcher,now);await storeSnapshot(db,{source:'gmail',day,payload,state:'provisional'},now);results.gmail='ok';}catch{results.gmail='failed_or_unconfigured';}
 }
 // Search Console final data may arrive late; revisit three native PT dates.
 if(env.OPS_GSC_COLLECTION_ENABLED==='true')for(let offset=1;offset<=3;offset++){const day=kstDay(now-offset*86400000);try{const payload=await collectGoogleSearch(env,day,fetcher,now);if(payload.status!=='조회 완료')throw Error();await storeSnapshot(db,{source:'google',day,payload,timezone:'America/Los_Angeles',state:'provisional'},now);results['google:'+day]='ok';}catch{results['google:'+day]='failed_or_unconfigured';}}
 try{const response=await fetcher('https://www.cloudflarestatus.com/api/v2/status.json',{redirect:'error',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();const status=await response.json();const day=ISO(now).slice(0,10),filter=`datetime_geq:"${day}T00:00:00Z",datetime_lt:"${ISO(now)}"`;
  let usage=null;try{const data=await cf(env,`{viewer{accounts(filter:{accountTag:"${env.OPS_CF_ACCOUNT}"}){d1:d1AnalyticsAdaptiveGroups(limit:1,filter:{date_geq:"${day}",date_leq:"${day}"}){sum{rowsRead rowsWritten}} storage:d1StorageAdaptiveGroups(limit:1,filter:{date_geq:"${day}",date_leq:"${day}"}){max{databaseSizeBytes}} pages:pagesFunctionsInvocationsAdaptiveGroups(limit:1,filter:{${filter}}){sum{requests errors}} workers:workersInvocationsAdaptive(limit:1,filter:{${filter}}){sum{requests errors}}}}}`,fetcher);usage={day,queried_at:ISO(now),timezone:'UTC',scope:'account',data};}catch{results.usage='failed_or_unconfigured';}
  await storeSnapshot(db,{source:'system',day:today,payload:{cloudflare:{queried_at:ISO(now),cloudflare_global_status:{status:status.status}},usage},state:'partial'},now);results.system='ok';}catch{results.system='failed';}
 const state=Object.values(results).every(v=>v==='ok')?'success':'partial';
 await db.prepare('UPDATE ops_runs SET finished_at=?,status=?,result=? WHERE id=?').bind(Date.now(),state,JSON.stringify(results),id).run();return {status:state,results,run_id:id};
}
