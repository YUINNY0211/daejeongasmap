import {storedSources,kstDay,trafficRollup} from './operations-store.js';
import {validateRum,latestTime} from './rum-quality.js';
// Aggregate-only read models. Production records and local test metrics never merge.
const number=value=>Number.isFinite(value)&&value>=0?value:null;
const sum=values=>values.length&&values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0):null;
export function trafficSnapshot(rum,start,end){
 if(!rum?.days)return {status:'미연동',days:[],total:null};
 const selected=rum.days.filter(d=>d.day>=start&&d.day<=end);
 const attempts=(rum.attempts||[]).filter(d=>d.day>=start&&d.day<=end);
 const lastQuery=latestTime([...selected.map(d=>d.queried_at),...attempts.map(d=>d.queried_at)]);
 const lastSuccess=latestTime(selected.filter(d=>validateRum(d).valid).map(d=>d.queried_at));
 const queryTime=d=>latestTime([d.queried_at,...(rum.attempts||[]).filter(a=>a.day===d.day).map(a=>a.queried_at)]);
 const retained=d=>validateRum(d).valid&&Date.parse(queryTime(d))>Date.parse(d.queried_at);
 const normalize=d=>({day:d.day,last_query_at:queryTime(d),last_success_at:validateRum(d).valid?d.queried_at:null,retaining_previous:retained(d),devices:Array.isArray(d.data.devices)?d.data.devices.map(r=>({name:r.dimensions.deviceType,visits:number(r.sum?.visits)})):null,referrers:Array.isArray(d.data.referrers)?d.data.referrers.map(r=>({name:r.dimensions.refererHost,visits:number(r.sum?.visits)})):null,visits:number(d.data.total?.[0]?.sum?.visits),page_views:number(d.data.total?.[0]?.count),mobile_share:d.data.total?.[0]?.sum?.visits>0?((d.data.devices||[]).filter(r=>r.dimensions.deviceType==='mobile').reduce((n,r)=>n+r.sum.visits,0)/d.data.total[0].sum.visits*100).toFixed(1)+'%':null,partial:d.partial,queried_at:d.queried_at,collection_state:d.collection_state||'provisional',sampled:Object.values(d.data).flat().some(r=>r?.avg?.sampleInterval>1),truncated:d.truncated_dimensions||[]});
 const days=selected.map(normalize),wanted=(Date.parse(end)-Date.parse(start))/86400000+1;
 const dimension=(key,field)=>{const map=new Map();for(const day of selected)for(const row of day.data[key]||[]){const name=row.dimensions[field];if(!map.has(name))map.set(name,{name,visits:0,page_views:0});const value=map.get(name);value.visits+=row.sum.visits;value.page_views+=row.count;}return [...map.values()].sort((a,b)=>b.visits-a.visits);};
 return {status:days.length?'조회 완료':'미연동',source:rum.source,queried_at:rum.queried_at,last_query_at:lastQuery,last_success_at:lastSuccess,query_attempts:attempts,retaining_previous:selected.some(retained),timezone:rum.timezone,bot:rum.bot,days,coverage_complete:days.length===wanted,observed_total:{visits:sum(days.map(d=>d.visits)),page_views:sum(days.map(d=>d.page_views))},total:days.length===wanted?{visits:sum(days.map(d=>d.visits)),page_views:sum(days.map(d=>d.page_views))}:null,referrers:dimension('referrers','refererHost'),devices:dimension('devices','deviceType'),browsers:dimension('browsers','userAgentBrowser'),pages:dimension('pages','requestPath'),all_days:rum.days.map(normalize),note:'단일 사이트·봇 제외 API 관측. 운영자 접속 포함 가능, 표본 추출 및 오늘/첫날 부분 집계. 최초 전사본과 합산하지 않음.'};
}
export function citizenSnapshot(cf,start,end){
 const pick=name=>{const response=cf?.citizen?.[name];const result=response?.body?.result?.[0];return response?.http===200&&result?.success&&result.meta?.rows_written===0&&result.meta?.changed_db===false?result.results:null;};
 const suggestions=pick('suggestion_daily'),feedback=pick('feedback_daily');
 if(start<'2026-11-24'||end>new Date(Date.parse(cf?.queried_at||0)+9*3600000).toISOString().slice(0,10))return {status:'미연동',note:'공식 집계 시작 이전 또는 조회 스냅샷 이후 날짜 포함'};
 if(suggestions===null||feedback===null)return {status:'미연동',queried_at:cf?.queried_at};
 const range=rows=>rows.filter(r=>r.day>=start&&r.day<=end);
 return {status:'읽기 조회',queried_at:cf.queried_at,suggestions:range(suggestions),feedback:range(feedback),source:'운영 D1 SELECT',note:'접수일 기준 현재 보존 레코드/처리 상태. 삭제·변경 전 원래 이벤트 총수나 처리 이력 아님. 이메일과 합산하지 않음.'};
}
export async function operationsSources(env,start,end,contextStart=start){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(contextStart||'')||contextStart>start||Date.parse(start)-Date.parse(contextStart)>31*86400000)throw Error('invalid_context_range');
 let files;
 try{files=env.OPS_SOURCE_LOADER?await env.OPS_SOURCE_LOADER(contextStart,end):await storedSources(env.METRICS_DB,contextStart,end);}catch{files={};}
 const gmail=files.gmail?.days?.filter(d=>d.day>=start&&d.day<=end)||[];
 const traffic=trafficSnapshot(files.rum,start,end);
 traffic.cumulative=await trafficRollup(env.OPS_ARCHIVE_DB||env.METRICS_DB,end);
 traffic.periods=periodizeTraffic(traffic.days,env.OPS_PERIOD||'day');
 traffic.period_name=env.OPS_PERIOD||'day';
 return {mode:env.LOCAL_TEST_MODE==='true'?'실제 운영 원자료의 로컬 읽기 스냅샷':'승인된 운영 수집 DB',traffic,citizen:citizenSnapshot(files.cloudflare,start,end),gmail:{status:gmail.length?'읽기 조회':'미연동',days:gmail,note:'수신 일치 건수와 문의 분류를 구분. 시민 DB와 합산 금지. 미처리는 안읽음과 다름.'},google:files.google||{status:'미연동',required:'Search Console 읽기 OAuth 권한'},naver:{status:'미연동',required:'공식 통계 조회 API 미확인. 운영자 화면 내보내기 대안'},system:{queried_at:files.cloudflare?.queried_at,global_status:files.cloudflare?.cloudflare_global_status?.status||null,d1:files.cloudflare?.d1_info?.body?.result?{file_size:files.cloudflare.d1_info.body.result.file_size}:null,retention:files.cloudflare?.citizen?.retention_recent?.body?.result?.[0]?.results||[],usage:files.usage||null,last_run:files.last_run||null}};
}
export function periodizeTraffic(days,period='day'){
 const groups=new Map();
 for(const day of days){let key=day.day;if(period==='week'){const date=new Date(day.day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);key=date.toISOString().slice(0,10);}else if(period==='month')key=key.slice(0,7);else if(period==='year')key=key.slice(0,4);else if(period==='cumulative')key='선택 기간 누적';
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(day);
 }
 return [...groups].map(([period,rows])=>({period,visits:sum(rows.map(r=>r.visits)),page_views:sum(rows.map(r=>r.page_views)),days:rows.length,partial:rows.some(r=>r.partial),state:rows.every(r=>r.collection_state==='confirmed')?'confirmed':'provisional'}));
}
export function sourceMetricRows(sources,start,end){
 const rows=[],add=(period,source,metric,dimension,value,metadata={})=>{if(Number.isFinite(value))rows.push({period,source,metric,dimension,value,...metadata});};
 const grouped=sources.traffic?.period_name&&sources.traffic.period_name!=='day';
 const available=new Set();for(const day of sources.traffic?.days||[]){available.add(day.day);const metadata={timezone:'Asia/Seoul',state:day.partial?'partial':day.collection_state,observed_at:day.queried_at,definition_version:1};if(!grouped){add(day.day,'Cloudflare Web Analytics','visits','',day.visits,metadata);add(day.day,'Cloudflare Web Analytics','page_views','',day.page_views,metadata);}}
 if(grouped)for(const row of sources.traffic.periods){const metadata={timezone:'Asia/Seoul',state:sources.traffic.coverage_complete?(row.partial?'partial':row.state):'missing_dates',observed_at:sources.traffic.queried_at,definition_version:1};add(row.period,'Cloudflare Web Analytics','visits','observed_days='+row.days,row.visits,metadata);add(row.period,'Cloudflare Web Analytics','page_views','observed_days='+row.days,row.page_views,metadata);}
 for(let ms=Date.parse(start);ms<=Date.parse(end);ms+=86400000){const day=new Date(ms).toISOString().slice(0,10);if(!available.has(day))rows.push({period:day,source:'Cloudflare Web Analytics',metric:'visits/page_views',dimension:'',value:'',timezone:'Asia/Seoul',state:day<'2026-11-24'?'before_opening':'missing'});}
 for(const key of ['devices','referrers','browsers','pages'])for(const row of sources.traffic?.[key]||[]){add(start+'~'+end,'Cloudflare Web Analytics',key+'_visits',row.name,row.visits);add(start+'~'+end,'Cloudflare Web Analytics',key+'_page_views',row.name,row.page_views);}
 for(const row of sources.citizen?.feedback||[])add(row.day,'production D1 retained records','feedback_rows',row.status+':withdrawn='+row.withdrawn,row.value);
 for(const row of sources.citizen?.suggestions||[])add(row.day,'production D1 retained records','suggestion_rows',row.category+':'+row.status,row.value);
 for(const row of sources.gmail?.days||[])add(row.day,'Gmail manual search','received_search_matches','inquiry classification pending',row.matched_received);
 return rows;
}
