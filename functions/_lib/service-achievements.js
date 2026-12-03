import {operationsSources,citizenSnapshot} from './operations-sources.js';
const total=(rows,metric)=>{const found=rows.filter(r=>r.metric===metric);return found.length?found.reduce((n,r)=>n+r.value,0):null;};
export async function serviceAchievements(env,today){
 const start='2026-11-24',sources=await operationsSources(env,start,today),db=env.LOCAL_DASHBOARD_REAL_ONLY==='true'?env.OPS_METRICS_READ_DB:env.METRICS_DB;
 const rows=db?(await db.prepare("SELECT day,metric,value FROM metric_daily WHERE source='client' AND day>=? AND day<=? AND metric IN ('station_detail','route_request') ORDER BY day").bind(start,today).all()).results:[];
 let participation=null,participationSource='미관측',participationAsOf=null;
 if(env.LOCAL_DASHBOARD_REAL_ONLY==='true'){
  const stored=await env.OPS_SOURCE_LOADER?.(start,today),asOf=stored?.cloudflare?.queried_at;const end=asOf?new Date(Date.parse(asOf)+32400000).toISOString().slice(0,10):today;const c=stored?citizenSnapshot(stored.cloudflare,start,end):sources.citizen;if(c.status==='읽기 조회'){participation=c.suggestions.reduce((n,r)=>n+r.value,0)+c.feedback.filter(r=>!r.withdrawn).reduce((n,r)=>n+r.value,0);participationSource='실제 운영 보관 스냅샷 · 취소 제외';participationAsOf=c.queried_at;}
 }else if(env.DB){
  const from=Date.parse(start+'T00:00:00+09:00'),until=Date.parse(today+'T00:00:00+09:00')+86400000;
  const [suggestions,feedback]=await Promise.all([env.DB.prepare('SELECT COUNT(*) value FROM citizen_suggestions WHERE created>=? AND created<?').bind(from,until).first(),env.DB.prepare('SELECT COUNT(*) value FROM citizen_reports WHERE created>=? AND created<? AND withdrawn=0').bind(from,until).first()]);
  participation=Number(suggestions.value)+Number(feedback.value);participationSource='현재 보존된 정상 등록 제보·피드백, 취소 제외';participationAsOf=new Date().toISOString();
 }
 const traffic=sources.traffic,months=new Map();for(const d of traffic.days||[]){if(!Number.isFinite(d.visits))continue;const key=d.day.slice(0,7);if(!months.has(key))months.set(key,{month:key,visits:0,days:0});const m=months.get(key);m.visits+=d.visits;m.days++;}
 let cumulative=0;const growth=[];for(let month=start.slice(0,7);month<=today.slice(0,7);){const m=months.get(month);if(m)cumulative+=m.visits;growth.push({month,cumulative:m?cumulative:null,observedDays:m?.days||0});const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);month=d.toISOString().slice(0,7);}
 const first=metric=>rows.find(r=>r.metric===metric)?.day||null;
 return {start,end:today,queriedAt:new Date().toISOString(),scope:env.LOCAL_TEST_MODE==='true'?'실제 운영 원자료 보관본':'실제 운영 저장 자료',metrics:[{key:'visits',label:'누적 방문',unit:'회',value:traffic.total?.visits??traffic.observed_total?.visits??null,start:traffic.days?.[0]?.day||null,note:traffic.coverage_complete?'조회 기간 확보':'확보 '+(traffic.days?.length||0)+'일의 관측 합계 · 일부 미수집'},{key:'station_detail',label:'주유소 정보 조회',unit:'회',value:total(rows,'station_detail'),start:first('station_detail'),note:'수집 시작 이후 저장된 상세정보 조회 관측'},{key:'route_request',label:'길찾기 이용 요청',unit:'회',value:total(rows,'route_request'),start:first('route_request'),note:'네이버·카카오·티맵 요청 합계 · 실행 성공 아님'},{key:'citizen',label:'시민 참여 제보',unit:'건',value:participation,start,asOf:participationAsOf,note:participationSource}],growth,retention:{permanentParticipationExact:false,note:'제보 원본 보유기간 만료 삭제와 실제 취소를 삭제 후에는 구분할 수 없어 시민 참여는 현재 보존분이다. 기술적 재전송만 기존 등록 중복 방지로 제한하고 정상 반복 등록은 각각 센다. 운영자 지도에서 실제 등록된 제보도 포함한다. 로컬 가상 제보 DB는 포함하지 않는다.'},collectionNote:'확인 가능한 최초 저장일을 지표별로 표시한다. 2026-12-03 이전 재방문·홈 실행 자료는 생성하지 않는다.'};
}
