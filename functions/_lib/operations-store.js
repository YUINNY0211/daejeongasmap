import {requireValidRum,validateRum} from './rum-quality.js';
export const kstDay=ms=>new Date(ms+32400000).toISOString().slice(0,10);
export const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&!Number.isNaN(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
export const officialStart=Date.parse('2026-11-24T18:50:00+09:00');
const hash=async text=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(n=>n.toString(16).padStart(2,'0')).join('');
function canonical(value){
 if(Array.isArray(value)){const values=value.map(canonical);return values.every(v=>v&&typeof v==='object')?values.map(value=>({value,key:JSON.stringify(value)})).sort((a,b)=>a.key.localeCompare(b.key)).map(entry=>entry.value):values;}
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(key=>!['queried_at','observed_at'].includes(key)).map(key=>[key,canonical(value[key])]));
 return value;
}
export async function storeSnapshot(db,{source,day,payload,timezone='Asia/Seoul',state='provisional'},now=Date.now()){
 if(!/^[a-z][a-z0-9_.-]{0,63}$/.test(source)||!validDay(day)||!['partial','provisional','confirmed'].includes(state))throw Error('invalid_snapshot');
 if(source==='cloudflare.rum'){if(payload?.day!==day)throw Error('rum_day_mismatch');requireValidRum(payload);}
 const serialized=JSON.stringify(payload);if(serialized.length>300000)throw Error('snapshot_too_large');
 const identity={...payload};if(source==='cloudflare.rum')delete identity.end;
 const fingerprint=await hash(JSON.stringify(canonical(identity)));
 // A delayed fetch must not replace a newer observation. Revision history is append-only.
 const insert=db.prepare('INSERT OR IGNORE INTO ops_snapshot_versions(source,day,fingerprint,payload,observed_at,state,definition_version) VALUES(?,?,?,?,?,?,1)').bind(source,day,fingerprint,serialized,now,state);
 const current=db.prepare('INSERT INTO ops_snapshots(source,day,timezone,payload,fingerprint,observed_at,state,definition_version) VALUES(?,?,?,?,?,?,?,1) ON CONFLICT(source,day) DO UPDATE SET timezone=excluded.timezone,payload=excluded.payload,fingerprint=excluded.fingerprint,observed_at=excluded.observed_at,state=excluded.state WHERE excluded.observed_at>=ops_snapshots.observed_at').bind(source,day,timezone,serialized,fingerprint,now,state);
 await db.batch([insert,current]);return fingerprint;
}
export async function storedSources(db,start,end){
 if(!db)return {};
 const rows=(await db.prepare('SELECT source,day,payload,state,observed_at FROM ops_snapshots a WHERE (day>=? AND day<=?) OR (source IN (\'system\',\'citizen\') AND day=(SELECT MAX(day) FROM ops_snapshots b WHERE b.source=a.source)) OR (source=\'cloudflare.rum\' AND day>=?) ORDER BY day').bind(start,end,kstDay(Date.now()-86400000)).all()).results;
 const files={};for(const row of rows){const data=JSON.parse(row.payload);
  if(row.source==='cloudflare.rum'){files.rum??={source:'Cloudflare Web Analytics GraphQL',timezone:'Asia/Seoul',bot:0,days:[]};files.rum.days.push({...data,collection_state:row.state,last_success_at:validateRum(data).valid?data.queried_at:null});files.rum.queried_at=new Date(Math.max(Date.parse(files.rum.queried_at)||0,row.observed_at)).toISOString();}
  else if(row.source==='gmail'){files.gmail??={days:[]};files.gmail.days.push(data);}
  else if(row.source==='google'){files.google??={status:'조회 완료',timezone:'America/Los_Angeles',days:[]};files.google.days.push(data);}
  else if(row.source==='citizen'){files.cloudflare={...(files.cloudflare||{}),...data};}
  else if(row.source==='system'){files.cloudflare={...(files.cloudflare||{}),...data.cloudflare};files.usage=data.usage;}
 }
 // Existing run records retain query attempts even when a snapshot is rejected.
 const attempts=(await db.prepare("SELECT day,queried_at,query_state FROM (SELECT substr(j.key,5) day,r.started_at queried_at,j.value query_state,ROW_NUMBER() OVER (PARTITION BY j.key ORDER BY r.started_at DESC,r.finished_at DESC) rank FROM ops_runs r,json_each(r.result) j WHERE j.key GLOB 'rum:????-??-??' AND substr(j.key,5)>=? AND substr(j.key,5)<=?) WHERE rank=1").bind(start,end).all()).results;
 if(files.rum||attempts.length){files.rum??={source:'Cloudflare Web Analytics GraphQL',timezone:'Asia/Seoul',bot:0,days:[]};files.rum.attempts=attempts.map(r=>({...r,queried_at:new Date(r.queried_at).toISOString()}));}
 const run=await db.prepare('SELECT started_at,finished_at,status,result FROM ops_runs ORDER BY started_at DESC LIMIT 1').first();files.last_run=run?{...run,result:JSON.parse(run.result)}:null;return files;
}
export async function trafficRollup(db,end){
 if(!db||!validDay(end)||end<'2026-11-24')return {complete:false,total:null};
 try{const row=await db.prepare("SELECT COUNT(*) days,COUNT(json_extract(payload,'$.data.total[0].sum.visits')) valid_days,SUM(json_extract(payload,'$.data.total[0].sum.visits')) visits,SUM(json_extract(payload,'$.data.total[0].count')) page_views,MAX(observed_at) observed_at FROM ops_snapshots WHERE source='cloudflare.rum' AND day>=? AND day<=?").bind('2026-11-24',end).first();
  const expected=(Date.parse(end)-Date.parse('2026-11-24'))/86400000+1,complete=row?.days===expected&&row.valid_days===expected;
  return {through_day:end,complete,covered_days:row?.days||0,expected_days:expected,total:complete?{visits:row.visits,page_views:row.page_views}:null,observed_total:row?.valid_days?{visits:row.visits,page_views:row.page_views}:null,queried_at:row?.observed_at?new Date(row.observed_at).toISOString():null,baseline_added:false};
 }catch{return {complete:false,total:null};}
}
