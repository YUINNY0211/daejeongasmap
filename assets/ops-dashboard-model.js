// Shared read model for the authenticated dashboard and its CSV exports.
// Missing rows never imply zero. No visitor identifiers or free-text searches.
export const features=[['station_detail','주유소 상세정보'],['search','검색 실행'],['district_filter','지역구 필터'],['cashback_filter','캐시백 필터'],['route_request','길찾기 요청'],['nearby_request','현재 위치 확인'],['favorite_add','관심 주유소 등록'],['settings_save','설정 저장'],['coupang_click','쿠팡 현황']];
export const coupangProducts=[["deicer","성에제거제"],["antifog","김서림 방지제"],["washer","발수코팅 워셔액"],["chains","스노우체인"],["wax","코팅 물왁스"],["gloves","세차 장갑"],["wipes","세정티슈"],["cushion","틈새 쿠션"]];
export function productCounts(events){return coupangProducts.map(([id,name])=>{const found=events.filter(r=>r.metric==='coupang_click'&&r.dimension===id&&finite(r.value));return {id,name,value:found.length?sum(found.map(r=>r.value)):null};});}
export const applications=[['naver','네이버 지도','#00b86b','N'],['kakao','카카오맵','#f4d52c','K'],['tmap','티맵','#5089ed','T'],['kakaonavi','카카오내비','#f4d52c','N']];
export const refNames=['직접 접속·출처 미확인','네이버','구글','기타'];
export const colors=['#168653','#63c493','#659df0','#b8c2c8'];
export const kstToday=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
export const finite=n=>Number.isFinite(n)&&n>=0;
export const sum=values=>values.length&&values.every(finite)?values.reduce((a,b)=>a+b,0):null;
export const pct=(n,total)=>finite(n)&&total>0?n/total*100:null;
export const visitClasses=[['new','신규'],['same_day','당일 재방문'],['day_1','1일 후'],['days_2_7','2~7일'],['days_8_30','8~30일'],['days_31_plus','31일 이상']];
export function observationModel(events,collection={}){
 const valid=events.filter(r=>r.metric==='visit_classification'&&visitClasses.some(([id])=>id===r.dimension)&&finite(r.value));
 const classified=valid.length?valid.reduce((n,r)=>n+r.value,0):null;
 const classifications=Object.fromEntries(visitClasses.map(([id])=>[id,classified!==null?valid.filter(r=>r.dimension===id).reduce((n,r)=>n+r.value,0):null]));
 const returningCount=classified===null?null:classified-classifications.new;
 const launches=events.filter(r=>r.metric==='launch_mode'&&['standalone','browser'].includes(r.dimension)&&finite(r.value));
 const home=launches.length?launches.filter(r=>r.dimension==='standalone').reduce((n,r)=>n+r.value,0):null;
 return {classified,classifications,returningCount,returning:pct(returningCount,classified),home,launchSamples:launches.length?launches.reduce((n,r)=>n+r.value,0):null,returningStart:collection.returningStart||null,homeStart:collection.homeStart||null,observationScope:collection.scope||'stored_observations',sampleState:classified===null?'미수집/미관측':classified<30?'표본 적음 (30건 미만)':'관측 표본'};
}
export function dates(start,end){const out=[];for(let ms=Date.parse(start+'T00:00:00Z');ms<=Date.parse(end+'T00:00:00Z');ms+=86400000)out.push(new Date(ms).toISOString().slice(0,10));return out;}
function groups(rows,names,kind,total){
 if(!Array.isArray(rows)||!finite(total))return names.map(name=>({name,value:null,percent:null}));
 const counts=names.map(()=>0);for(const row of rows){let i=kind==='device'?names.indexOf(row.name):!row.name?0:/(^|\.)naver\.com$/i.test(row.name)?1:/(^|\.)google\.[a-z.]+$/i.test(row.name)?2:3;if(i<0)return names.map(name=>({name,value:null,percent:null}));if(!finite(row.visits))return names.map(name=>({name,value:null,percent:null}));counts[i]+=row.visits;}
 // Missing/truncated dimensions must not be turned into fabricated zeros.
 const complete=sum(counts)===total;
 return names.map((name,i)=>({name,value:complete?counts[i]:null,percent:complete?pct(counts[i],total):null}));
}
export function dayModel(day,traffic,rows=[],stations={},collection={}){
 const t=traffic?.all_days?.find(r=>r.day===day)||traffic?.days?.find(r=>r.day===day),events=rows.filter(r=>r.day===day&&r.source==='client');
 const count=metric=>{const found=events.filter(r=>r.metric===metric&&finite(r.value));return found.length?sum(found.map(r=>r.value)):null;};
 const visits=t?.visits??null,pages=t?.page_views??null,devices=groups(t?.devices,['mobile','desktop','tablet'],'device',visits),refs=groups(t?.referrers,refNames,'ref',visits);
 const apps=applications.map(([id,name,color,icon])=>({id,name,color,icon,value:events.some(r=>r.metric==='route_request'&&r.dimension===id)?sum(events.filter(r=>r.metric==='route_request'&&r.dimension===id).map(r=>r.value)):null}));
 const observed=apps.filter(a=>finite(a.value)),routeTotal=observed.length?sum(observed.map(a=>a.value)):null;
 apps.forEach(a=>a.percent=pct(a.value,routeTotal));
 const detail=[];for(const [metric,label] of features){if(metric==='nearby_request')continue;for(const row of events.filter(r=>r.metric===metric)){
  const dimension=String(row.dimension||'');let target='',stationId='',stationName='',district='',cashback='',app='';
  if(metric==='station_detail'&&/^[1-9]\d{0,5}$/.test(dimension)){stationId=dimension;stationName=stations[dimension]||'주유소명 미연결';target=stationName;}
  if(metric==='district_filter'&&['전체','동구','중구','서구','유성구','대덕구'].includes(dimension)){district=dimension;target=dimension;}
  if(metric==='cashback_filter'&&['on','off'].includes(dimension)){cashback=dimension==='on'?'사용':'해제';target=cashback;}
  if(metric==='route_request'&&applications.some(a=>a[0]===dimension)){app=applications.find(a=>a[0]===dimension)[1];target=app+' · 대상 주유소 미수집';}
  if(metric==='favorite_add'||metric==='settings_save')target='성공 횟수 · 개인 설정/주유소 미수집';
  if(metric==='coupang_click')target=coupangProducts.find(([id])=>id===dimension)?.[1]||'';
  if(target)detail.push({day,metric,feature:label,target,stationId,stationName,district,cashback,app,value:row.value});
 }}
 return {day,visits,pages,...observationModel(events,collection),devices,refs,apps,routeTotal,products:productCounts(events),features:Object.fromEntries(features.map(([m])=>[m,count(m)])),detail,partial:day===kstToday()||!!t?.partial,state:t?(t.collection_state||'provisional'):'미수집',observedAt:t?.queried_at||null};
}
export function periodModel(days){
 const result={visits:sum(days.map(d=>d.visits)),pages:sum(days.map(d=>d.pages)),home:null,returning:null,features:{},partial:days.some(d=>d.partial),state:!days.length?'수집 시작 전/미수집':days.some(d=>d.state==='미수집')?'일부 날짜 미수집':'관측 합계'};
 Object.assign(result,observationModel(days.flatMap(d=>[...visitClasses.filter(([id])=>finite(d.classifications[id])).map(([id])=>({metric:'visit_classification',dimension:id,value:d.classifications[id]})),...(finite(d.home)?[{metric:'launch_mode',dimension:'standalone',value:d.home},{metric:'launch_mode',dimension:'browser',value:d.launchSamples-d.home}]:[])]),{returningStart:days[0]?.returningStart,homeStart:days[0]?.homeStart,scope:days[0]?.observationScope}));
 result.products=coupangProducts.map(([id,name],i)=>{const found=days.map(d=>d.products[i].value).filter(finite);return {id,name,value:found.length?sum(found):null};});
 result.devices=['mobile','desktop','tablet'].map((name,i)=>{const value=sum(days.map(d=>d.devices[i].value));return {name,value,percent:pct(value,result.visits)};});
 result.refs=refNames.map((name,i)=>{const value=sum(days.map(d=>d.refs[i].value));return {name,value,percent:pct(value,result.visits)};});
 features.forEach(([m])=>{const observed=days.map(d=>d.features[m]).filter(finite);result.features[m]=observed.length?sum(observed):null;});
 result.apps=applications.map(([id,name,color,icon],i)=>{const observed=days.map(d=>d.apps[i].value).filter(finite);return {id,name,color,icon,value:observed.length?sum(observed):null};});
 const known=result.apps.map(a=>a.value).filter(finite);result.routeTotal=known.length?sum(known):null;result.apps.forEach(a=>a.percent=pct(a.value,result.routeTotal));return result;
}
export function dashboardDays(start,end,traffic,rows,stations,collection){return dates(start,end).map(day=>dayModel(day,traffic,rows,stations,collection));}
export function groupDashboardMonths(days){
 const groups=new Map();for(const d of days){const key=d.day.slice(0,7);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);}
 return [...groups].map(([key,items])=>{const rows=items.filter(d=>d.day>='2026-11-24'),model=periodModel(rows),detail=new Map();for(const d of rows)for(const r of d.detail){const id=JSON.stringify([r.metric,r.target,r.stationId,r.district,r.cashback,r.app]);if(!detail.has(id))detail.set(id,{...r,day:key,value:0});detail.get(id).value+=r.value;}return {...model,day:key,start:items[0].day,end:items.at(-1).day,detail:[...detail.values()],observedAt:rows.map(r=>r.observedAt).filter(Boolean).sort().at(-1)||null};});
}
const safe=value=>{let s=String(value??'미수집');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export const encodeCsv=rows=>'\ufeff'+rows.map(row=>row.map(safe).join(',')).join('\r\n');
const extraCsvHeaders=['관심 주유소 등록 횟수','설정 저장 횟수','쿠팡 총 클릭 횟수',...coupangProducts.map(([,name])=>'쿠팡 '+name+' 클릭 횟수'),...['모바일','PC','태블릿',...refNames].flatMap(name=>[name+' 원본 건수',name+' 비율(%)']),'재방문 집계 건수','재방문 비율(%)','신규 기능 수집 상태'];
const extraCsvValues=d=>[d.features.favorite_add,d.features.settings_save,d.features.coupang_click,...d.products.map(p=>p.value),...[...d.devices,...d.refs].flatMap(v=>[v.value,v.percent]),d.returningCount,d.returning,'미수집/미관측은 빈 값 대신 미수집으로 표시; 실제 저장 0건과 구분'];
// Summary already contains device/referrer/returning counts and rates. Keep them once.
const summaryExtraHeaders=[...extraCsvHeaders.slice(0,11),extraCsvHeaders.at(-1)];
const summaryExtraValues=d=>{const values=extraCsvValues(d);return [...values.slice(0,11),values.at(-1)];};
export function dashboardCsv(days,kind='summary'){
 if(kind==='details')return encodeCsv([['날짜','기능명','이용 대상 또는 분류','주유소 ID','주유소명','선택 지역구','캐시백 필터 상태','길찾기 앱','대상별 이용 횟수','관측 상태',...extraCsvHeaders],...days.flatMap(d=>features.filter(([m])=>m!=='nearby_request').flatMap(([metric,label])=>{const found=d.detail.filter(r=>r.metric===metric);return found.length?found.map(r=>[r.day,r.feature,r.target,r.stationId,r.stationName,r.district,r.cashback,r.app,r.value,'저장된 대상별 관측',...extraCsvValues(d)]):[[d.day,label,'대상별 상세 미수집/미관측','','','','','',null,'관측 행 없음 · 0건 미확정',...extraCsvValues(d)]];}))]);
 return encodeCsv([['날짜','방문수','페이지 조회수','홈 화면 실행 관측 세션수','재방문 비율(자체 세션, %)',...['모바일','PC','태블릿',...refNames].flatMap(n=>[n+' 이용 건수',n+' 비율(%)']),...features.slice(0,5).map(f=>f[1]),...applications.flatMap(a=>[a[1]+' 요청수',a[1]+' 비율(%)']),'현재 위치 확인','자체 분류 세션수','재방문 세션수',...visitClasses.map(([,label])=>label+' 분류수'),'실행 모드 관측 세션수','재방문 수집 시작일','홈 실행 수집 시작일','재방문 표본 상태','관측 자료 구분','집계 상태','기능 관측 상태','홈 실행 상태','재방문 상태','마지막 저장 관측 시각(KST)',...summaryExtraHeaders],...days.map(d=>[d.day,d.visits,d.pages,d.home,d.returning,...[...d.devices,...d.refs].flatMap(v=>[v.value,v.percent==null?null:Math.round(v.percent*100)/100]),...features.slice(0,5).map(([m])=>d.features[m]),...d.apps.flatMap(a=>[a.value,a.percent==null?null:Math.round(a.percent*100)/100]),d.features.nearby_request,d.classified,d.returningCount,...visitClasses.map(([id])=>d.classifications[id]),d.launchSamples,d.returningStart,d.homeStart,d.sampleState,d.observationScope,d.partial?'부분 집계':d.state,'행 없음은 0건 미확정; 관측 합계',finite(d.home)?'감지 가능한 독립실행 모드 관측':'미수집/미관측',d.sampleState,d.observedAt?new Date(Date.parse(d.observedAt)+32400000).toISOString().slice(0,19).replace('T',' '):null,...summaryExtraValues(d)])]);
}
