import {applyMembershipReviews} from '../../assets/membership-review-model.js';
import {stations} from '../../assets/lowest-stations-data.js';
import {membershipReviews} from '../../assets/membership-reviews.js';
const ids=new Set(stations.map(s=>s.id)),day=at=>new Date(at+32400000).toISOString().slice(0,10);
const err=(code,message)=>{throw Object.assign(Error(message),{status:code});};
export async function readMembership(db,{admin=false,attempt=0}={}){
 const start=await db.prepare('SELECT revision FROM membership_meta WHERE id=1').first();
 const state=(await db.prepare('SELECT * FROM membership_states ORDER BY station_id').all()).results;
 if(state.filter(r=>ids.has(r.station_id)).length!==ids.size)err(503,'membership_baseline_uninitialized');
 const checks=(await db.prepare('SELECT id,kind,verified_at,verified_day FROM membership_verifications ORDER BY verified_day,verified_at,id').all()).results;
 const changes=(await db.prepare('SELECT station_id,previous_state,next_state,confirmed_at,confirmed_day FROM membership_changes ORDER BY confirmed_day DESC,confirmed_at DESC,id DESC').all()).results.filter(r=>ids.has(r.station_id));
 const snapshots=(await db.prepare("SELECT v.id,v.verified_day,v.verified_at,COUNT(*) AS total,SUM(s.cashback) AS confirmed FROM membership_verifications v JOIN membership_snapshots s ON s.verification_id=v.id WHERE v.kind='full' GROUP BY v.id ORDER BY v.verified_day,v.verified_at").all()).results;
 const aggregates=(await db.prepare('SELECT verified_day,confirmed FROM membership_aggregate_history ORDER BY verified_day').all()).results;
 const historyByDay=new Map(aggregates.map(r=>[r.verified_day,{...r,basis:'approved_aggregate'}]));for(const row of snapshots)historyByDay.set(row.verified_day,{...row,basis:'full_snapshot'});
 const reviews=membershipReviews.filter(r=>r.day<=day(Date.now()));for(const r of reviews)if(!historyByDay.has(r.day))historyByDay.set(r.day,{verified_day:r.day,confirmed:r.confirmed,basis:'approved_review',result:r.result,source:r.source});const history=[...historyByDay.values()].sort((a,b)=>a.verified_day.localeCompare(b.verified_day));
 const meta=await db.prepare('SELECT revision FROM membership_meta WHERE id=1').first();
 if(meta.revision!==start.revision){if(attempt>=2)err(503,'membership_changed_retry');return readMembership(db,{admin,attempt:attempt+1});}
 const out={version:1,revision:meta.revision,states:state.filter(r=>ids.has(r.station_id)).map(r=>({id:r.station_id,cashback:r.cashback===1,verifiedDay:r.verified_day,revision:r.revision})),checks,changes,snapshots,aggregates,history,reviews,latestConfirmedDay:history.at(-1)?.verified_day||null,latestFullDay:snapshots.at(-1)?.verified_day||null};
 if(admin){out.registry=stations.map(s=>({id:s.id,name:s.name,district:s.district}));out.verificationRecords=(await db.prepare('SELECT kind,verified_day,source_ref,operator_ref FROM membership_verifications ORDER BY verified_day DESC,verified_at DESC LIMIT 50').all()).results;}
 return applyMembershipReviews(out);
}
export async function verifyMembership(db,input,actor,now=Date.now()){
 if(!input||!['full','individual'].includes(input.kind)||!Number.isSafeInteger(input.revision)||input.revision<0||!Array.isArray(input.states))err(400,'invalid_verification');
 if(!/^[a-zA-Z0-9-]{12,80}$/.test(input.requestId||''))err(400,'invalid_request_id');
 if(typeof input.source!=='string'||input.source.trim().length<3||input.source.length>500)err(400,'verification_source_required');
 const at=Date.parse(input.verifiedAt);if(!Number.isSafeInteger(at)||at>now||at<0)err(400,'invalid_verification_time');
 const rows=[...input.states].sort((a,b)=>a.id-b.id);if(rows.length!==(input.kind==='full'?ids.size:1)||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!ids.has(r.id)||typeof r.cashback!=='boolean'))err(400,'invalid_station_scope');
 const canonical=JSON.stringify({kind:input.kind,at,source:input.source.trim(),rows}),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const old=await db.prepare('SELECT request_hash FROM membership_verifications WHERE id=? OR request_hash=? ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END LIMIT 1').bind(input.requestId,hash,input.requestId).first();if(old){if(old.request_hash!==hash)err(409,'request_conflict');return {ok:true,duplicate:true};}
 const meta=await db.prepare('SELECT revision FROM membership_meta WHERE id=1').first();if(meta.revision!==input.revision)err(409,'revision_conflict');
 const scope=JSON.stringify(rows.map(r=>r.id));
 const latest=await db.prepare("SELECT MAX(at) AS at,MAX(day) AS day FROM(SELECT verified_at AS at,verified_day AS day FROM membership_states WHERE station_id IN(SELECT value FROM json_each(?)) UNION ALL SELECT confirmed_at AS at,confirmed_day AS day FROM membership_changes WHERE station_id IN(SELECT value FROM json_each(?)))").bind(scope,scope).first();
 if(latest&&(latest.at!==null&&at<latest.at||latest.day&&day(at)<latest.day))err(409,'older_verification_requires_separate_import');
 const id=input.requestId,source=input.source.trim(),verifiedDay=day(at),gate=" EXISTS(SELECT 1 FROM membership_meta WHERE id=1 AND revision=? AND last_request=?) AND EXISTS(SELECT 1 FROM membership_verifications WHERE id=? AND request_hash=?)",g=[input.revision+1,id,id,hash];
 const batch=[db.prepare('UPDATE membership_meta SET revision=revision+1,last_request=? WHERE id=1 AND revision=?').bind(id,input.revision),db.prepare('INSERT OR IGNORE INTO membership_verifications SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM membership_meta WHERE id=1 AND revision=? AND last_request=?)').bind(id,input.kind,at,verifiedDay,source,actor,hash,input.revision+1,id)];
 const payload=JSON.stringify(rows);
 batch.push(db.prepare("INSERT OR IGNORE INTO membership_changes(verification_id,station_id,previous_state,next_state,confirmed_at,confirmed_day,evidence_ref) SELECT ?,s.station_id,s.cashback,json_extract(j.value,'$.cashback'),?,?,? FROM membership_states s JOIN json_each(?) j ON json_extract(j.value,'$.id')=s.station_id WHERE s.cashback<>json_extract(j.value,'$.cashback') AND"+gate).bind(id,at,verifiedDay,source,payload,...g));
 batch.push(db.prepare("UPDATE membership_states SET cashback=(SELECT json_extract(value,'$.cashback') FROM json_each(?) WHERE json_extract(value,'$.id')=station_id),verified_at=?,verified_day=?,source_ref=?,revision=revision+1 WHERE station_id IN(SELECT json_extract(value,'$.id') FROM json_each(?)) AND"+gate).bind(payload,at,verifiedDay,source,payload,...g));
 batch.push(db.prepare('INSERT OR IGNORE INTO membership_snapshots SELECT ?,station_id,cashback FROM membership_states WHERE'+gate+' AND station_id IN(SELECT value FROM json_each(?))').bind(id,...g,JSON.stringify([...ids])));
 const result=await db.batch(batch);if(!result[0].meta.changes){const existing=await db.prepare('SELECT request_hash FROM membership_verifications WHERE id=?').bind(id).first();if(existing?.request_hash===hash)return {ok:true,duplicate:true};err(409,'revision_conflict');}
 return {ok:true,duplicate:false};
}
