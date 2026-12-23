import {validateRum} from './rum-quality.js';
const DAY=86400000,source='public.performance',slot='1970-01-01';
const buckets=new Set(['new','same_day','day_1','days_2_7','days_8_30','days_31_plus']);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const day=ms=>new Date(ms+32400000).toISOString().slice(0,10);
const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const earliest=values=>values.filter(date).sort()[0]||null;
const total=rows=>rows.length?rows.reduce((n,r)=>n+r.value,0):null;

// Aggregate allowlist only. No identifiers, individual reports, searches or RUM dimensions escape.
export function buildPublicPerformance({observations,rum,participation,throughDay,now=Date.now()}){
 if(!date(throughDay)||throughDay>=day(now))throw Error('unfinished_reporting_day');
 const valid=observations.filter(r=>date(r.start)&&date(r.end)&&r.end<=throughDay&&count(r.value));
 const detail=valid.filter(r=>r.metric==='station_detail');
 const visits=rum.flatMap(r=>{try{const p=typeof r.payload==='string'?JSON.parse(r.payload):r.payload;return p.day===r.day&&r.day<=throughDay&&validateRum(p).valid?[{day:r.day,value:p.data.total[0].sum.visits}]:[];}catch{return [];}}).sort((a,b)=>a.day.localeCompare(b.day));
 const classes=valid.filter(r=>r.metric==='visit_classification'&&buckets.has(r.dimension)),classified=total(classes);
 const repeated=classified===null?null:classified-classes.filter(r=>r.dimension==='new').reduce((n,r)=>n+r.value,0);
 if(participation.length!==2||!['suggestions','feedback'].every(k=>participation.some(r=>r.kind===k&&count(r.value))))throw Error('participation_unavailable');
 const citizenStart=earliest(participation.filter(r=>Number.isFinite(r.first_created)).map(r=>day(r.first_created)));
 return {version:1,generatedAt:new Date(now).toISOString(),throughDay,
  visits:{value:total(visits),start:visits[0]?.day||null,observedDays:visits.length,expectedDays:visits.length?Math.round((Date.parse(throughDay)-Date.parse(visits[0].day))/DAY)+1:0},
  stationDetail:{value:total(detail),start:earliest(detail.map(r=>r.start))},
  returning:{value:classified>0?repeated/classified*100:null,start:earliest(classes.map(r=>r.start)),classified,repeated},
  citizen:{value:total(participation),start:citizenStart}};
}

export const observationSQL="SELECT metric,CASE WHEN metric='visit_classification' THEN dimension ELSE '' END dimension,MIN(day) start,MAX(day) end,SUM(value) value FROM metric_daily WHERE source='client' AND metric IN ('station_detail','visit_classification') AND day<=? AND value>=0 GROUP BY metric,CASE WHEN metric='visit_classification' THEN dimension ELSE '' END";
export const rumSQL="SELECT day,payload FROM ops_snapshots WHERE source='cloudflare.rum' AND day<=? ORDER BY day";
export const participationSQL="SELECT 'suggestions' kind,COUNT(*) value,MIN(created) first_created FROM citizen_suggestions WHERE created<? UNION ALL SELECT 'feedback' kind,COUNT(*) value,MIN(created) first_created FROM citizen_reports WHERE withdrawn=0 AND created<?";

// Called from the existing scheduled worker, not from an HTTP request. Exactly one slot, no new table.
export async function refreshPublicPerformance(env,now=Date.now()){
 if(!env.METRICS_DB||!env.DB)return {state:'unconfigured'};
 const throughDay=day(now-DAY),until=Date.parse(throughDay+'T00:00:00+09:00')+DAY;
 const previousRow=await env.METRICS_DB.prepare('SELECT payload FROM ops_snapshots WHERE source=? AND day=?').bind(source,slot).first();
 let previous=null;try{const p=JSON.parse(previousRow?.payload);if(checkSnapshot(p))previous=p;}catch{}
 if(previous&&previous.throughDay>=throughDay)return {state:'already_saved',throughDay:previous.throughDay};
 const observations=(await env.METRICS_DB.prepare(observationSQL).bind(throughDay).all()).results;
 const rum=(await env.METRICS_DB.prepare(rumSQL).bind(throughDay).all()).results;
 const participation=(await env.DB.prepare(participationSQL).bind(until,until).all()).results;
 const snapshot=buildPublicPerformance({observations,rum,participation,throughDay,now});
 // Reject an incomplete refresh. Preserve the last successful snapshot and its actual dates.
 if(snapshot.visits.value===null||snapshot.stationDetail.value===null||snapshot.returning.value===null)throw Error('performance_sources_incomplete');
 // Never advance the reporting date over missing or unfinished RUM source days.
 const completeRum=rum.filter(r=>{try{const p=JSON.parse(r.payload);return p.day===r.day&&validateRum(p).valid&&Date.parse(p.end)>=Date.parse(r.day+'T00:00:00+09:00')+DAY;}catch{return false;}});
 if(snapshot.visits.observedDays!==snapshot.visits.expectedDays||completeRum.length!==snapshot.visits.expectedDays||completeRum.at(-1)?.day!==throughDay)throw Error('performance_days_incomplete');
 if(previous){
  for(const key of ['visits','stationDetail','returning'])if(previous[key].start&&(!snapshot[key].start||snapshot[key].start>previous[key].start))throw Error('performance_history_incomplete');
  // The first preserved citizen submission date is an established service date.
  if(previous.citizen.start&&(!snapshot.citizen.start||snapshot.citizen.start>previous.citizen.start))snapshot.citizen.start=previous.citizen.start;
 }
 const payload=JSON.stringify(snapshot),fingerprint=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const result=await env.METRICS_DB.prepare("INSERT INTO ops_snapshots(source,day,timezone,payload,fingerprint,observed_at,state,definition_version) VALUES(?,?,'Asia/Seoul',?,?,?,'confirmed',1) ON CONFLICT(source,day) DO UPDATE SET payload=excluded.payload,fingerprint=excluded.fingerprint,observed_at=excluded.observed_at WHERE json_extract(excluded.payload,'$.throughDay')>json_extract(ops_snapshots.payload,'$.throughDay')").bind(source,slot,payload,fingerprint,now).run();
 return {state:result.meta?.changes===0?'already_saved':'saved',throughDay};
}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>count(n)?n.toLocaleString('ko-KR'):'—';
function checkSnapshot(p){
 if(p?.version!==1||!date(p.throughDay)||!Number.isFinite(Date.parse(p.generatedAt)))return false;
 for(const key of ['visits','stationDetail','returning','citizen'])if(!p[key]||(p[key].start!==null&&(!date(p[key].start)||p[key].start>p.throughDay)))return false;
 if(!['visits','stationDetail','citizen'].every(k=>p[k].value===null||count(p[k].value)))return false;
 const r=p.returning;
 return (r.classified===null&&r.repeated===null&&r.value===null)||(count(r.classified)&&count(r.repeated)&&r.repeated<=r.classified&&r.value===(r.classified>0?r.repeated/r.classified*100:null));
}
export function renderPublicPerformance(p){
 if(!checkSnapshot(p))throw Error('invalid_public_snapshot');
 const r=p.returning,ratio=r.value===null?'—':r.value.toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
 const icons=['<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-17a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 4v3"/>','<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>','<path d="M20 8a8 8 0 0 0-14-3L3 8m0-6v6h6m-5 8a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/>','<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/><path d="m8 10 3 3 5-5"/>'];
 const items=[['누적 방문',fmt(p.visits.value),'회',p.visits.start],['주유소 정보 조회',fmt(p.stationDetail.value),'회',p.stationDetail.start],['평균 재방문율',ratio,'',r.start],['시민 참여 제보',fmt(p.citizen.value),'건',p.citizen.start]];
 const cards=items.map(([label,value,unit],i)=>'<article class="service-performance-card"><svg class="service-performance-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[i]+'</svg><p class="service-performance-value">'+value+(value==='—'?'':'<small>'+unit+'</small>')+'</p><h3>'+label+'</h3></article>').join('');

 return '<section id="servicePerformance" class="service-performance" aria-labelledby="servicePerformanceTitle"><header class="service-performance-header"><span class="service-performance-sprout" aria-hidden="true">🌱</span><h2 id="servicePerformanceTitle">시민과 함께 성장하는 대전가스맵</h2><p class="service-performance-subtitle">우리 동네 주유소를 찾고, 정보를 나누고, 함께 만들어가는 지도</p><p class="service-performance-range">집계 기준: <time datetime="'+p.throughDay+'">'+p.throughDay+'</time>까지(KST) · 매일 오전 9시 10분 갱신</p></header><div class="service-performance-grid">'+cards+'</div><p class="service-performance-note">※ 서비스 이용 기록을 기준으로 집계한 통계입니다.</p></section>';
}

// Visitors read only a cached, already-computed public aggregate; never recompute statistics.
export async function performanceAbout(context,{cache=globalThis.caches?.default,rewriter=globalThis.HTMLRewriter,now=Date.now()}={}){
 if(!cache||!rewriter||!context.env.METRICS_DB)return context.next();
 const url=new URL(context.request.url),windowDay=day(now-9*3600000-10*60000);
 if(!['/','/index.html','/about','/about/'].includes(url.pathname))return context.next();
 // Cached HTML includes release-specific scripts; never serve a previous release's shell.
 const shell=encodeURIComponent(context.env.CF_PAGES_COMMIT_SHA||'20261223-final-three');
 const cacheKey=window=>new Request(url.origin+url.pathname+'?public-performance-window='+window+'&shell='+shell);
 const key=cacheKey(windowDay);
 const hit=await cache.match(key);
 if(hit){const headers=new Headers(hit.headers);headers.set('Cache-Control','public, max-age=300');return new Response(hit.body,{status:hit.status,headers});}
 // An asset ETag describes the static shell, not the current daily aggregate.
 const assetHeaders=new Headers(context.request.headers);
 for(const name of ['If-None-Match','If-Modified-Since','Range','If-Range'])assetHeaders.delete(name);
 const asset=await context.next(new Request(context.request,{headers:assetHeaders}));if(!asset.ok||!asset.headers.get('Content-Type')?.includes('text/html'))return asset;
 const fallback=async()=>{
  // A missing/failed source must not turn an outage into one D1 read per visitor.
  const previous=cacheKey(day(Date.parse(windowDay+'T00:00:00Z')-DAY));
  const response=await cache.match(previous)||asset;
  const headers=new Headers(response.headers);headers.set('Cache-Control','public, max-age=300');
  const safe=new Response(response.body,{status:response.status,headers});
  context.waitUntil(cache.put(key,safe.clone()));return safe;
 };
 try{
  const row=await context.env.METRICS_DB.prepare('SELECT payload FROM ops_snapshots WHERE source=? AND day=?').bind(source,slot).first();
  if(!row)return fallback();
  const snapshot=JSON.parse(row.payload),html=renderPublicPerformance(snapshot);
  const changed=new rewriter().on('#servicePerformance',{element(e){e.replace(html,{html:true});}}).transform(asset);
  const headers=new Headers(changed.headers);headers.delete('Content-Length');headers.delete('ETag');headers.delete('Last-Modified');
  const fresh=snapshot.throughDay>=day(now-DAY)&&day(Date.parse(snapshot.generatedAt))>=windowDay;
  headers.set('Cache-Control','public, max-age='+ (fresh?300:60));
  const result=new Response(changed.body,{status:changed.status,headers}),stored=result.clone();
  stored.headers.set('Cache-Control','public, max-age='+(fresh?86400:60));
  context.waitUntil(cache.put(key,stored));return result;
 }catch{return fallback();}
}
