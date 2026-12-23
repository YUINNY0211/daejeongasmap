import {runCollector} from './operations-collector.js';
import {kstDay} from './operations-store.js';
const slot='1970-01-01';
async function state(db,source){const r=await db.prepare('SELECT payload FROM ops_snapshots WHERE source=? AND day=?').bind(source,slot).first();return r?JSON.parse(r.payload):{};}
async function save(db,source,value,now){await db.prepare("INSERT INTO ops_snapshots VALUES(?,?,'Asia/Seoul',?,?,?,'partial',1) ON CONFLICT(source,day) DO UPDATE SET payload=excluded.payload,fingerprint=excluded.fingerprint,observed_at=excluded.observed_at").bind(source,slot,JSON.stringify(value),crypto.randomUUID(),now).run();}
// Shared D1 compare-and-set lease prevents concurrent Pages/Worker collections.
export async function collectOperations(env,{now=Date.now(),scheduled=false,fetcher=fetch,collector=runCollector}={}){
 if(env.OPS_COLLECTOR_ENABLED!=='true'||!env.METRICS_DB)return {status:'disabled'};
 const db=env.METRICS_DB,today=kstDay(now),minute=new Date(now+32400000).getUTCHours()*60+new Date(now+32400000).getUTCMinutes();
 let schedule={};if(scheduled){if(minute<540)return {status:'not_due'};schedule=await state(db,'internal.ops-schedule');if(schedule.day===today&&(schedule.done||schedule.attempts>=3||now-schedule.at<600000))return {status:'already_attempted'};}
 const token=crypto.randomUUID(),payload=JSON.stringify({leaseUntil:now+300000});
 const claim=await db.prepare("INSERT INTO ops_snapshots VALUES('internal.ops-lease',?,'Asia/Seoul',?,?,?,'partial',1) ON CONFLICT(source,day) DO UPDATE SET payload=excluded.payload,fingerprint=excluded.fingerprint,observed_at=excluded.observed_at WHERE ops_snapshots.observed_at<=? AND json_extract(ops_snapshots.payload,'$.leaseUntil')<=?").bind(slot,payload,token,now,now-120000,now).run();
 if(!claim.meta?.changes)return {status:'deduplicated'};
 try{
  if(scheduled){schedule={day:today,attempts:(schedule.day===today?schedule.attempts:0)+1,at:now,done:false};await save(db,'internal.ops-schedule',schedule,now);}
  const result=await collector(env,{now,fetcher});
  if(scheduled){schedule.done=result.status==='success';await save(db,'internal.ops-schedule',schedule,now);}
  else if(minute>=540&&result.status==='success')await save(db,'internal.ops-schedule',{day:today,attempts:1,at:now,done:true},now);
  return result;
 }finally{await db.prepare("UPDATE ops_snapshots SET payload=? WHERE source='internal.ops-lease' AND day=? AND fingerprint=?").bind(JSON.stringify({leaseUntil:0}),slot,token).run();}
}

// Never deletes daily snapshots, totals, reports or citizen data. Primary-key
// cursors bound each tick's work without a new index or an age-column scan.
export async function pruneOperations(db,now=Date.now()){
 const cursor=await state(db,'internal.ops-retention');
 let versions=(await db.prepare('SELECT rowid AS rid,day,fingerprint,observed_at FROM ops_snapshot_versions WHERE rowid>? ORDER BY rowid LIMIT 16').bind(cursor.versionRow||0).all()).results;
 for(const r of versions)if(r.observed_at<now-7*86400000)await db.prepare('DELETE FROM ops_snapshot_versions WHERE rowid=? AND observed_at<? AND NOT EXISTS(SELECT 1 FROM ops_snapshots s WHERE s.source=ops_snapshot_versions.source AND s.day=ops_snapshot_versions.day AND s.fingerprint=ops_snapshot_versions.fingerprint)').bind(r.rid,now-7*86400000).run();
 const runs=(await db.prepare('SELECT rowid AS rid,started_at,finished_at,status FROM ops_runs WHERE rowid>? ORDER BY rowid LIMIT 16').bind(cursor.runRow||0).all()).results;
 for(const r of runs)if(r.status!=='running'&&Number.isFinite(r.finished_at)&&r.finished_at<now-14*86400000)await db.prepare("DELETE FROM ops_runs WHERE rowid=? AND status<>'running' AND finished_at<?").bind(r.rid,now-14*86400000).run();
 await save(db,'internal.ops-retention',{versionRow:versions.length===16?versions.at(-1).rid:0,runRow:runs.length===16?runs.at(-1).rid:0},now);
 return {versionsExamined:versions.length,runsExamined:runs.length};
}
