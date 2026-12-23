import {codes,approvedMapping} from './contract.js';
import {stationMovement,kstDay} from './history.js';
// Opinet card terminal updates end at 19:00. Reuse the existing 19:30 success, no new API job.
export const stationDailySlot='19:30';
export const stationDailyRetentionDays=90;
export const stationHistoryDisplayDays=7;
// At the next scheduled tick, retain yesterday's last actual successful observations
// before today's collection overwrites fuel_prices. Existing 19:30 rows always win.
export async function preservePreviousStationDay(db,now=Date.now()){
 const day=new Date(Date.parse(kstDay(now)+'T00:00:00Z')-86400000).toISOString().slice(0,10),marker='station_daily_finalized:'+day;
 if(await db.prepare('SELECT value FROM fuel_meta WHERE key=?').bind(marker).first())return {state:'already_saved',accepted:0};
 const start=Date.parse(day+'T00:00:00+09:00'),end=start+86400000;
 const rows=(await db.prepare("SELECT * FROM fuel_prices WHERE kind='station' AND collected_at>=? AND collected_at<?").bind(start,end).all()).results.filter(validStationRow);
 let accepted=0;
 for(let i=0;i<rows.length;i+=40){const payload=rows.slice(i,i+40).map(r=>({...r,day,ref:'fallback:last_success:scheduled:'+day+'T'+(r.observation_slot||'unknown')}));
 const out=await db.prepare("INSERT OR IGNORE INTO fuel_station_daily(key,uni_id,fuel,price,collected_at,observation_day,source_ref) SELECT json_extract(value,'$.key'),json_extract(value,'$.uni_id'),json_extract(value,'$.fuel'),json_extract(value,'$.price'),json_extract(value,'$.collected_at'),json_extract(value,'$.day'),json_extract(value,'$.ref') FROM json_each(?)").bind(JSON.stringify(payload)).run();accepted+=out.meta.changes;}
 if(accepted)await db.prepare("DELETE FROM fuel_meta WHERE key='station_comparison_v1'").run();
 await db.prepare('INSERT OR IGNORE INTO fuel_meta(key,value) VALUES(?,?)').bind(marker,JSON.stringify({day,accepted})).run();
 // Keep only the latest marker; no price or history deletion.
 await db.prepare("DELETE FROM fuel_meta WHERE key LIKE 'station_daily_finalized:%' AND key<?").bind(marker).run();
 return {state:'saved',accepted};
}
const allowed=new Set(approvedMapping.filter(s=>s.visible&&s.uniId).map(s=>s.uniId));
export function validStationRow(r){return (!r.state||['ok','observed'].includes(r.state))&&!r.reused&&!r.carriedForward&&r.kind==='station'&&allowed.has(r.uni_id)&&codes.includes(r.fuel)&&r.key===['station','17',r.uni_id,r.fuel].join(':')&&Number.isFinite(r.price)&&r.price>0&&Number.isSafeInteger(r.collected_at)&&r.collected_at>0;}
export function priorStationSample(sample,current){
 if(!sample||sample.key!==current.key)return null;const before=sample.collected_at<current.collected_at,price=before?sample.price:sample.previous_price,at=before?sample.collected_at:sample.previous_at;
 return Number.isFinite(price)&&price>0&&Number.isSafeInteger(at)&&at<current.collected_at?{key:sample.key,price,collected_at:at}:null;
}
export async function saveStationChanges(db,rows,{slot=null,archive=false}={}){
 const match=/^(\d{4}-\d{2}-\d{2})T19:30$/.exec(slot||'');if(!archive&&!match)return {state:'not_due',accepted:0};
 if(!archive)await saveStationDaily(db,rows,{slot});
 let accepted=0,part=[],keys=new Set();
 const get=name=>"json_extract(j.value,'$."+name+"')",key=get('key'),at=get('collected_at'),day=get('day');
 const condition="NOT EXISTS(SELECT 1 FROM fuel_station_sample_state s WHERE s.key="+key+" AND (s.collected_at>="+at+" OR ("+(archive?1:0)+"=0 AND s.daily_day>="+day+")))";
 async function flush(){if(!part.length)return;const payload=JSON.stringify(part),result=await db.batch([
  db.prepare("INSERT OR IGNORE INTO fuel_station_changes(key,uni_id,fuel,price,previous_price,collected_at,previous_at,registered_at,observation_day,source_basis) SELECT "+[key,get('uni_id'),get('fuel'),get('price'),'(SELECT price FROM fuel_station_sample_state WHERE key='+key+')',at,'(SELECT collected_at FROM fuel_station_sample_state WHERE key='+key+')',get('registered_at'),day,get('basis')].join(',')+" FROM json_each(?) j WHERE "+condition+" AND NOT EXISTS(SELECT 1 FROM fuel_station_sample_state s WHERE s.key="+key+" AND s.price="+get('price')+")").bind(payload),
  db.prepare("INSERT INTO fuel_station_sample_state(key,price,collected_at,observation_day,daily_day) SELECT "+[key,get('price'),at,day,archive?'NULL':day].join(',')+" FROM json_each(?) j WHERE "+condition+" ON CONFLICT(key) DO UPDATE SET previous_price=fuel_station_sample_state.price,previous_at=fuel_station_sample_state.collected_at,price=excluded.price,collected_at=excluded.collected_at,observation_day=excluded.observation_day,daily_day=COALESCE(excluded.daily_day,fuel_station_sample_state.daily_day) WHERE excluded.collected_at>fuel_station_sample_state.collected_at").bind(payload)
 ]);accepted+=result[0].meta.changes;part=[];keys.clear();}
 for(const r of rows.filter(validStationRow).sort((a,b)=>a.collected_at-b.collected_at)){
  const day=kstDay(r.collected_at);if(!archive&&(day!==match[1]||r.collected_at<Date.parse(match[1]+'T19:30:00+09:00')||r.collected_at>Date.parse(match[1]+'T19:50:00+09:00')))continue;
  // Unique keys per batch keep previous-observation comparisons chronological even for archives.
  if(part.length===40||keys.has(r.key))await flush();keys.add(r.key);part.push({...r,day,registered_at:r.registered_at||null,basis:archive?'archive_observation':'daily_19:30_observation'});
 }
 await flush();
 return {state:'saved',accepted};
}
export async function readStationChanges(env,{fuel='B027',stationId=null}={}){
 if(!codes.includes(fuel))throw Error('invalid_fuel');const mappings=approvedMapping.filter(s=>s.visible&&s.uniId&&(stationId===null||String(s.id)===String(stationId))),byUni=new Map(mappings.map(s=>[s.uniId,s.id]));
 const uni=mappings[0]?.uniId||'',current=(await (stationId===null?env.FUEL_DB.prepare("SELECT * FROM fuel_prices WHERE kind='station' AND fuel=?").bind(fuel):env.FUEL_DB.prepare("SELECT * FROM fuel_prices WHERE kind='station' AND fuel=? AND uni_id=?").bind(fuel,uni)).all()).results;
 const found=(await (stationId===null?env.FUEL_DB.prepare("SELECT c.* FROM fuel_prices p JOIN fuel_station_changes c ON c.key=p.key WHERE p.kind='station' AND p.fuel=? AND c.collected_at=(SELECT MAX(h.collected_at) FROM fuel_station_changes h WHERE h.key=p.key)").bind(fuel):env.FUEL_DB.prepare('SELECT * FROM fuel_station_changes WHERE uni_id=? AND fuel=? ORDER BY collected_at DESC LIMIT 1001').bind(uni,fuel)).all()).results;
 const truncated=stationId!==null&&found.length>1000,events=truncated?found.slice(0,1000):found;
 const samples=(await env.FUEL_DB.prepare('SELECT * FROM fuel_station_sample_state WHERE key IN (SELECT value FROM json_each(?))').bind(JSON.stringify(current.map(r=>r.key))).all()).results,sampleByKey=new Map(samples.map(s=>[s.key,s]));
 const grouped=new Map();for(const row of events)if(byUni.has(row.uni_id)){if(!grouped.has(row.uni_id))grouped.set(row.uni_id,[]);grouped.get(row.uni_id).push({price:row.price,previousPrice:row.previous_price,delta:row.previous_price===null?null:row.price-row.previous_price,observedAt:new Date(row.collected_at).toISOString(),previousAt:row.previous_at?new Date(row.previous_at).toISOString():null,registeredAt:row.registered_at,day:row.observation_day,basis:row.source_basis});}
 const items=current.filter(validStationRow).filter(r=>byUni.has(r.uni_id)).map(r=>{const history=grouped.get(r.uni_id)||[],last=history.find(h=>Date.parse(h.observedAt)<=r.collected_at);return {id:byUni.get(r.uni_id),uniId:r.uni_id,fuel,currentPrice:r.price,currentAt:new Date(r.collected_at).toISOString(),registeredAt:r.registered_at,movement:stationMovement(r,priorStationSample(sampleByKey.get(r.key),r)),history,latestChange:last?.previousPrice===null?null:last||null};});
 return {version:1,fuel,items,historyComplete:stationId!==null&&!truncated,truncated,collection:{slot:stationDailySlot,frequency:'daily',additionalOpinetCalls:0,mode:env.LOCAL_REVIEW==='true'?'local_review':'server_stored'},timestampMeaning:'observed_at_not_exact_price_change_time'};
}

export function validDailyStationRow(r,day){return validStationRow(r)&&(!r.state||['ok','observed'].includes(r.state))&&!r.reused&&!r.carriedForward&&kstDay(r.collected_at)===day&&r.collected_at>=Date.parse(day+'T19:30:00+09:00')&&r.collected_at<=Date.parse(day+'T19:50:00+09:00');}
export async function saveStationDaily(db,rows,{slot=null}={}){
 const match=/^(\d{4}-\d{2}-\d{2})T19:30$/.exec(slot||'');if(!match)return {state:'not_due',accepted:0};
 if(!await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='fuel_station_daily'").first())return {state:'schema_pending',accepted:0};
 const day=match[1],valid=rows.filter(r=>validDailyStationRow(r,day)).sort((a,b)=>a.collected_at-b.collected_at),payload=valid.map(r=>({key:r.key,uni:r.uni_id,fuel:r.fuel,price:r.price,at:r.collected_at,day,ref:'scheduled:'+slot}));
 let accepted=0;for(let i=0;i<payload.length;i+=40){const out=await db.prepare("INSERT OR IGNORE INTO fuel_station_daily(key,uni_id,fuel,price,collected_at,observation_day,source_ref) SELECT json_extract(value,'$.key'),json_extract(value,'$.uni'),json_extract(value,'$.fuel'),json_extract(value,'$.price'),json_extract(value,'$.at'),json_extract(value,'$.day'),json_extract(value,'$.ref') FROM json_each(?)").bind(JSON.stringify(payload.slice(i,i+40))).run();accepted+=out.meta.changes;}
 if(valid.length){const cutoff=new Date(Date.parse(day+'T00:00:00Z')-(stationDailyRetentionDays-1)*86400000).toISOString().slice(0,10);await db.prepare('DELETE FROM fuel_station_daily WHERE observation_day<?').bind(cutoff).run();}
 return {state:'saved',accepted};
}
export async function readStationDaily(env,{fuel='B027',stationId=null,now=Date.now()}={}){
 const legacy=await readStationChanges(env,{fuel,stationId}),today=kstDay(now),from=new Date(Date.parse(today+'T00:00:00Z')-(stationHistoryDisplayDays-1)*86400000).toISOString().slice(0,10),yesterday=new Date(Date.parse(today+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const uni=stationId===null?null:approvedMapping.find(s=>s.visible&&String(s.id)===String(stationId))?.uniId||'',stationKey=uni?'station:17:'+uni+':'+fuel:'';
 let rows=[],available=true;try{rows=(await (stationId===null?env.FUEL_DB.prepare("SELECT 'station' AS kind, * FROM fuel_station_daily WHERE fuel=? AND observation_day>=? AND observation_day<=? ORDER BY collected_at").bind(fuel,from,today):env.FUEL_DB.prepare("SELECT 'station' AS kind, * FROM fuel_station_daily WHERE key=? AND observation_day>=? AND observation_day<=? ORDER BY collected_at").bind(stationKey,from,today)).all()).results;}catch(e){if(!String(e.message).includes('no such table'))throw e;available=false;}
 const grouped=new Map();for(const row of rows.filter(r=>validStationRow(r)&&kstDay(r.collected_at)===r.observation_day&&r.collected_at<=now)){if(!grouped.has(row.uni_id))grouped.set(row.uni_id,[]);grouped.get(row.uni_id).push({day:row.observation_day,price:row.price,observedAt:new Date(row.collected_at).toISOString(),basis:row.source_ref==='scheduled:'+row.observation_day+'T19:30'?'daily_19:30_observation':'daily_last_success_observation',source:row.source_ref});}
 const start=Date.parse(from+'T00:00:00+09:00'),end=Date.parse(today+'T00:00:00+09:00')+86400000;
 const archived=(await (stationId===null?env.FUEL_DB.prepare("SELECT * FROM fuel_price_history WHERE kind='station' AND fuel=? AND collected_at>=? AND collected_at<? ORDER BY collected_at").bind(fuel,start,end):env.FUEL_DB.prepare("SELECT * FROM fuel_price_history WHERE key=? AND collected_at>=? AND collected_at<? ORDER BY collected_at").bind(stationKey,start,end)).all()).results;
 const observations=new Map();for(const r of archived.filter(r=>validStationRow(r)&&r.collected_at<=now)){if(!observations.has(r.uni_id))observations.set(r.uni_id,new Map());observations.get(r.uni_id).set(r.collected_at,{day:kstDay(r.collected_at),price:r.price,observedAt:new Date(r.collected_at).toISOString(),basis:'archive_observation'});}
 for(const item of legacy.items){if(!observations.has(item.uniId))observations.set(item.uniId,new Map());const map=observations.get(item.uniId);if(item.currentAt&&Date.parse(item.currentAt)<=now&&kstDay(Date.parse(item.currentAt))>=from&&kstDay(Date.parse(item.currentAt))<=today)map.set(Date.parse(item.currentAt),{day:kstDay(Date.parse(item.currentAt)),price:item.currentPrice,observedAt:item.currentAt,basis:'current_actual_observation'});for(const p of grouped.get(item.uniId)||[])map.set(Date.parse(p.observedAt),p);}
 const comparisonDay=legacy.items.filter(i=>Date.parse(i.currentAt)<=now).map(i=>kstDay(Date.parse(i.currentAt))).filter(d=>d<=today).sort().at(-1)||null,comparisonPreviousDay=comparisonDay?new Date(Date.parse(comparisonDay+'T00:00:00Z')-86400000).toISOString().slice(0,10):null;
 return {...legacy,comparison:{day:comparisonDay,previousDay:comparisonPreviousDay,isToday:comparisonDay===today},dailyAvailable:available,window:{today,from,to:today,yesterday},dailyRetentionDays:stationDailyRetentionDays,items:legacy.items.map(item=>{const daily=grouped.get(item.uniId)||[],previous=daily.find(p=>p.day===yesterday),todayObserved=kstDay(Date.parse(item.currentAt))===today,all=[...(observations.get(item.uniId)?.values()||[])].sort((a,b)=>Date.parse(a.observedAt)-Date.parse(b.observedAt)),byDay=new Map();for(const p of all)byDay.set(p.day,p);const referencePrevious=daily.find(p=>p.day===comparisonPreviousDay),referenceMovement=kstDay(Date.parse(item.currentAt))===comparisonDay&&referencePrevious?{previousPrice:referencePrevious.price,currentPrice:item.currentPrice,delta:Math.round((item.currentPrice-referencePrevious.price)*100)/100,previousAt:referencePrevious.observedAt,previousSlot:referencePrevious.source?.match(/scheduled:\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/)?.[1]||null,currentAt:item.currentAt,basis:referencePrevious.basis==='daily_19:30_observation'?'reference_previous_day_19:30':'reference_previous_day_last_success'}:null;return {...item,referenceMovement,daily,observations:all,series:[...byDay.values()],dayMovement:todayObserved&&previous?{previousPrice:previous.price,currentPrice:item.currentPrice,delta:Math.round((item.currentPrice-previous.price)*100)/100,previousAt:previous.observedAt,previousSlot:previous.source?.match(/scheduled:\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/)?.[1]||null,currentAt:item.currentAt,basis:previous.basis==='daily_19:30_observation'?'previous_day_19:30':'previous_day_last_success'}:null};})};
}
