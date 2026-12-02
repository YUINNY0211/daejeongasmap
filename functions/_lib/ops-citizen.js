import {body,fields,text,json,origin,fail,hmac} from './security.js';
import {suggestionDue,suggestionDueAt} from './retention.js';
import {validDay,kstDay} from './operations-store.js';
const DAY=86400000;
export async function handleOpsCitizen(request,env,actor,now=Date.now()){
 if(!env.DB)fail(503,'citizen_unlinked');const db=env.DB,url=new URL(request.url);
 if(request.method==='POST'){
  origin(request,env);if(env.OPS_ADMIN_WRITES_ENABLED!=='true')fail(403,'admin_writes_not_approved');
  const b=await body(request,2048);fields(b,['id','kind','status','expectedStatus','reason']);if(!Number.isSafeInteger(b.id)||b.id<1)fail(400,'invalid_id');const reason=text(b.reason,3,500);
  if(b.kind==='suggestion'){
   if(!['pending','completed','rejected'].includes(b.status)||!['received','pending','completed','rejected'].includes(b.expectedStatus))fail(400,'invalid_status');
   const current=await db.prepare('SELECT * FROM citizen_suggestions WHERE id=?').bind(b.id).first();if(!current)fail(404,'not_found');if(suggestionDue(current,now))fail(410,'suggestion_expired');
   if(current.status===b.status)return json({ok:true,duplicate:true});if(current.status!==b.expectedStatus)fail(409,'status_conflict');
   const mutation=db.prepare("UPDATE citizen_suggestions SET status=?,resolved=?,first_resolved_at=CASE WHEN retention_review=1 OR ?='pending' THEN first_resolved_at ELSE COALESCE(first_resolved_at,?) END WHERE id=? AND status=?").bind(b.status,b.status==='pending'?null:now,b.status,now,b.id,b.expectedStatus);
   const changed=await db.batch([mutation,db.prepare('INSERT INTO citizen_admin_log(actor,action,target,reason,created) SELECT ?,?,?,?,? WHERE changes()>0').bind(actor,'ops/suggestion/'+b.status,String(b.id),reason,now)]);
   if(!changed[0].meta.changes)fail(409,'status_conflict');return json({ok:true});
  }
  if(b.kind==='feedback'&&b.status==='reviewed'){
   const current=await db.prepare('SELECT id,created,updated FROM citizen_reports WHERE id=?').bind(b.id).first();if(!current)fail(404,'not_found');
   if(current.created+120*DAY<=now)fail(410,'feedback_expired');
   await db.prepare('INSERT INTO citizen_admin_log(actor,action,target,reason,created) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM citizen_admin_log WHERE action=? AND target=? AND created>=?)').bind(actor,'ops/feedback/reviewed',String(b.id),reason,now,'ops/feedback/reviewed',String(b.id),current.updated||current.created).run();return json({ok:true});
  }
  fail(400,'invalid_operation');
 }
 if(request.method!=='GET')fail(405,'method_not_allowed');
 const start=url.searchParams.get('start')||'2026-11-24',end=url.searchParams.get('end')||kstDay(now);
 if(!validDay(start)||!validDay(end)||start>end)fail(400,'invalid_range');
 const cursor=Number(url.searchParams.get('cursor')||Number.MAX_SAFE_INTEGER);if(!Number.isSafeInteger(cursor)||cursor<1)fail(400,'invalid_cursor');
 const filter=url.searchParams.get('status')||'',category=url.searchParams.get('category')||'';
 if(filter&&!['received','pending','completed','rejected'].includes(filter)||category&&!['cashback','location','other'].includes(category))fail(400,'invalid_filter');
 const kind=url.searchParams.get('kind')||'';if(!['','suggestion','feedback'].includes(kind))fail(400,'invalid_kind');
 const from=Date.parse(start+'T00:00:00+09:00'),to=Date.parse(end+'T00:00:00+09:00')+DAY;
 const items=kind==='feedback'?[]:(await db.prepare('SELECT c.id,c.station_id,s.display_name station_name,c.category,c.item,c.body,c.status,c.created,c.resolved,c.first_resolved_at,c.retention_review FROM citizen_suggestions c LEFT JOIN citizen_stations s ON c.station_id=s.id WHERE c.id<? AND c.created>=? AND c.created<? AND c.category IN (\'cashback\',\'location\',\'other\')'+(filter?' AND c.status=?':'')+(category?' AND c.category=?':'')+' ORDER BY c.id DESC LIMIT 51').bind(cursor,from,to,...(filter?[filter]:[]),...(category?[category]:[])).all()).results;
 const feedback=kind==='suggestion'?[]:(await db.prepare("SELECT r.id,r.station_id,s.display_name station_name,r.status,r.withdrawn,r.created,r.updated,EXISTS(SELECT 1 FROM citizen_admin_log a WHERE a.action='ops/feedback/reviewed' AND a.target=CAST(r.id AS TEXT) AND a.created>=COALESCE(r.updated,r.created)) reviewed FROM citizen_reports r LEFT JOIN citizen_stations s ON r.station_id=s.id WHERE r.id<? AND r.created>=? AND r.created<? ORDER BY r.id DESC LIMIT 51").bind(cursor,from,to).all()).results;
 const counts=(await db.prepare("SELECT status,COUNT(*) value FROM citizen_suggestions WHERE created>=? AND created<? AND category IN ('cashback','location','other') GROUP BY status").bind(from,to).all()).results;
 const feedbackCounts=await db.prepare("SELECT COUNT(*) total,COALESCE(SUM(CASE WHEN NOT EXISTS(SELECT 1 FROM citizen_admin_log a WHERE a.action='ops/feedback/reviewed' AND a.target=CAST(r.id AS TEXT) AND a.created>=COALESCE(r.updated,r.created)) THEN 1 ELSE 0 END),0) unreviewed FROM citizen_reports r WHERE r.created>=? AND r.created<?").bind(from,to).first();
 const ids=[...new Set([...items.slice(0,50),...feedback.slice(0,50)].map(r=>String(r.id)))];
 const history=ids.length?(await db.prepare("SELECT action,target,reason,created FROM citizen_admin_log WHERE target IN ("+ids.map(()=>'?').join(',')+") AND (action LIKE 'ops/suggestion/%' OR action='admin/suggestion' OR action='ops/feedback/reviewed' OR action='admin/hide') ORDER BY created DESC LIMIT 100").bind(...ids).all()).results:[];
 return json({localPreview:env.LOCAL_TEST_MODE==='true',writesEnabled:env.OPS_ADMIN_WRITES_ENABLED==='true',items:items.slice(0,50).map(r=>({...r,processingAllowed:!suggestionDue(r,now),retentionDueAt:suggestionDueAt(r)})),feedback:feedback.slice(0,50),counts,feedbackCounts,history,next:{suggestions:items.length>50?items[49].id:null,feedback:feedback.length>50?feedback[49].id:null},note:'현재 보존 자료. 처리 이력은 기존 보유기간 내 기록만 표시. 읽음 여부를 처리 상태로 간주하지 않음.'});
}
