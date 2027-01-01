import {coupangBreakdown} from './ops-dashboard-view.js?v=20270101-navi-metrics';
import {periodModel,dashboardDays} from './ops-dashboard-model.js?v=20270101-navi-metrics';
import {setupPeriods,periodRange} from './ops-period.js';
import {renderPerformance} from './ops-performance.js';
import {setupFuelPanel} from './ops-fuel.js';
import {formatOperatingReport} from './ops-report-format.js?v=20270101-navi-metrics';
import {citizenControls,setupCitizenFilters,citizenQuery} from './ops-citizen.js';
import {renderSources} from './ops-traffic.js?v=20270101-navi-metrics';
import {observedTotal,routeStats,formatCount} from './ops-model.js?v=20270101-navi-metrics';
const $=id=>document.getElementById(id),today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const paths={home:'<path d="m3 11 9-8 9 8v10H4V11m5 10v-7h6v7"/>',chart:'<path d="M4 20V12h3v8m4 0V5h3v15m4 0V9h3v11"/>',cursor:'<path d="m4 3 15 10-7 1-3 7z"/>',message:'<path d="M3 4h18v13H9l-6 4zM7 8h10M7 12h7"/>',file:'<path d="M5 2h9l5 5v15H5zM13 2v6h6M8 12h8M8 16h8"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',pulse:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',settings:'<path d="m10 2-1 3-3 1-3-1-1 4 2 2v3l-2 2 2 4 3-1 3 1 1 3 4-1 1-3 3-1 3 1 1-4-2-2v-3l2-2-2-4-3 1-3-1-1-3z"/><circle cx="12" cy="12" r="3"/>',users:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3zM17 3a4 4 0 0 1 0 8m1 4a6 6 0 0 1 4 6"/>',return:'<path d="m9 4-6 5 6 5M3 9h11a6 6 0 0 1 0 12H5"/>',mobile:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',monitor:'<rect x="2" y="3" width="20" height="14" rx="1"/><path d="M8 21h8M12 17v4"/>',tablet:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M11 18h2"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/>',sliders:'<path d="M2 5h20M2 12h20M2 19h20"/><circle cx="8" cy="5" r="2" fill="white"/><circle cx="16" cy="12" r="2" fill="white"/><circle cx="8" cy="19" r="2" fill="white"/>',card:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 15h4"/>',route:'<path d="m3 20 5-9 5 3 7-11m-7 0h7v7"/>',phone:'<path d="m5 3 4 1 1 5-3 2c2 3 3 4 6 6l2-3 5 1 1 4c-1 5-8 3-13-2S1 4 5 3Z"/>',copy:'<rect x="8" y="3" width="12" height="14" rx="2"/><path d="M5 8H3v13h12v-2"/>',fuel:'<path d="M4 22V3h11v19M2 22h15M4 10h11m0-5 5 4v9c0 3-3 3-3 0v-6h-2"/>',alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16h.01"/>',bell:'<path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 21h4"/>'};
const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.file)+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
const views=[['dashboard','운영 대시보드','home'],['statistics','이용 통계','chart'],['functions','기능별 이용 현황','cursor'],['citizen','시민 제보 관리','message'],['reports','운영 보고서','file'],['performance','서비스 성과','users'],['membership','가맹 현황 검수','database'],['data','데이터 관리','database'],['system','시스템 상태','pulse'],['settings','설정','settings']];
let defaultDashboard=true,applied=null;
let currentView='dashboard',lastData=null,lastSources=null,sourcesRange='',version=0,collectionNotice='';
const dashboardRequests=new Map();
for(const [id,label,kind] of views){const button=document.createElement('button');button.type='button';button.className='nav-button';button.dataset.view=id;button.innerHTML=icon(kind);const text=document.createElement('span');text.textContent=label;button.append(text);button.onclick=()=>showView(id);$('opsNav').append(button);}
function closeMenu(){$('opsSidebar').classList.remove('is-open');$('sidebarShade').classList.remove('is-open');$('sidebarShade').hidden=true;$('menuButton').setAttribute('aria-expanded','false');}
$('menuButton').onclick=()=>{const open=!$('opsSidebar').classList.contains('is-open');$('opsSidebar').classList.toggle('is-open',open);$('sidebarShade').classList.toggle('is-open',open);$('sidebarShade').hidden=!open;$('menuButton').setAttribute('aria-expanded',String(open));};$('sidebarShade').onclick=closeMenu;
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
function showView(id){
 if(!views.some(v=>v[0]===id))id='dashboard';currentView=id;
 document.querySelectorAll('[data-views]').forEach(el=>{el.hidden=!el.dataset.views.split(' ').includes(id);});
 document.querySelectorAll('[data-subviews]').forEach(el=>{el.hidden=!el.dataset.subviews.split(' ').includes(id);});
 document.querySelectorAll('.middle-grid,.bottom-grid').forEach(el=>el.classList.toggle('single-panel',[...el.children].filter(c=>!c.hidden).length===1));
 document.querySelectorAll('[data-view]').forEach(el=>{const active=el.dataset.view===id;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
 $('viewTitle').textContent=id==='dashboard'?'대전가스맵 운영 대시보드':'대전가스맵 '+views.find(v=>v[0]===id)[1];closeMenu();
 if(id==='citizen')loadCitizen();if(id==='performance')loadPerformance();
}
document.querySelectorAll('[data-view-link]').forEach(el=>el.onclick=()=>showView(el.dataset.viewLink));
applied=periodRange('today');
const params=()=>{const p=new URLSearchParams({start:applied.start,end:applied.end,period:applied.period,interval:applied.period});if(applied.defaultDashboard)p.set('contextStart',applied.tableStart);return p;};
const dashboardQuery=()=>({...applied,defaultDashboard:applied.defaultDashboard});
const dateText=raw=>raw?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(raw))+' KST':'미수집';
const labels={favorite_add:'관심 주유소 등록',settings_save:'설정 저장',coupang_click:'쿠팡 현황',station_detail:'주유소 상세정보',search:'검색 실행',district_filter:'지역구 필터',cashback_filter:'캐시백 필터',route_request:'길찾기 요청',route_choice:'지도 앱 선택',address_copy:'주소 복사 성공',phone_request:'전화 연결 요청',nearby_request:'현재 위치 확인',guide_view:'이용 가이드',faq_view:'FAQ 열람',faq_item:'FAQ 항목 펼침',info_page:'안내 페이지',overview_popup:'한눈에 보기',menu_open:'전체 메뉴',opinet_request:'오피넷 이동',install_guide:'바로가기 안내',feedback_lookup:'캐시백 피드백 조회',feedback_received:'받았어요 등록',feedback_not_received:'못 받았어요 등록',feedback_change:'피드백 변경',feedback_cancel:'피드백 취소',suggestion_cashback:'캐시백 정보 제보',suggestion_location:'위치·주소 제보',suggestion_other:'기타 제보 (정보 오류 및 개선사항)'};
function renderFeatures(rows){
 $('featureCards').replaceChildren();for(const [metric,kind] of [['station_detail','pin'],['search','search'],['district_filter','sliders'],['cashback_filter','card'],['route_request','route'],['nearby_request','pin'],['favorite_add','users'],['settings_save','settings'],['coupang_click','card']]){const box=document.createElement('div');box.className='feature-item';box.innerHTML=icon(kind);const text=document.createElement('div'),label=document.createElement('strong'),value=document.createElement('b'),count=observedTotal(rows,metric,'client');label.textContent=labels[metric];value.textContent=lastData?formatCount(count):'조회 실패';if(count===null)value.className='no-observation';text.append(label,value);box.append(text);if(metric==='coupang_click'){const button=document.createElement('button');button.type='button';button.className='text-button';button.textContent='상세 보기';button.setAttribute('aria-expanded','false');button.onclick=()=>{const panel=$('coupangPeriodDetails');panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));};box.append(button);}$('featureCards').append(box);}
 let panel=$('coupangPeriodDetails');if(!panel){panel=document.createElement('div');panel.id='coupangPeriodDetails';panel.hidden=true;$('featureCards').after(panel);}const model=periodModel(dashboardDays(applied.start,applied.end,null,lastData?.daily_rows||[]));panel.innerHTML=coupangBreakdown(model);
 $('citizenCards').replaceChildren();for(const [name,metrics,kind] of [['주유소 정보 제보',['suggestion_cashback','suggestion_location'],'fuel'],['캐시백 피드백',['feedback_received','feedback_not_received'],'message'],['정보 오류 및 개선사항',['suggestion_other'],'alert']]){const box=document.createElement('div');box.className='citizen-row';box.innerHTML=icon(kind);const label=document.createElement('span'),value=document.createElement('b'),badge=document.createElement('small');const n=observedTotal(rows,metrics,'server');label.textContent=name;value.textContent=n===null?(lastData?'미관측':'조회 실패'):n.toLocaleString('ko-KR')+' 건';badge.className='citizen-badge';badge.textContent='접수 관측';box.append(label,value,badge);$('citizenCards').append(box);}
}
function renderTable(rows){$('opsRows').replaceChildren();if(!rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.className='empty-cell';td.textContent='선택 기간 관측 자료 없음 (실제 0건 확정 아님)';tr.append(td);$('opsRows').append(tr);}for(const r of rows){const tr=document.createElement('tr');for(const value of [r.period,r.source==='server'?'서버 접수 확인':'브라우저 관측',labels[r.metric]||r.metric,r.dimension,r.value]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}$('opsRows').append(tr);}}
function renderSystem(data){$('systemRows').replaceChildren();const statuses=[['사이트 가용성 실시간 감시','미연동'],['무료 기준 (사용량과 별도)','D1 읽기500만행·쓰기10만행 / Workers·Functions 합계10만요청, UTC 일별'],['기능별 수집',data?(data.localPreview?'로컬 검증용':'관측 자료 연결'):'연결 실패'],['Google / 네이버','미연동'],['자동정리 최근 확인','2026.11.30 04:00 성공 기록'],['자동정리 현재 상태','실시간 미확인'],['09시 보고 / AI','준비 중 / 미연동']];for(const [name,status] of statuses){const box=document.createElement('div');box.className='system-item';const label=document.createElement('strong'),text=document.createElement('span');label.textContent=name;text.textContent=status;box.append(label,text);$('systemRows').append(box);}}
function observationTimes(){
 const source=sourcesRange===params().toString()?lastSources:null,feature=lastData?.last_observed_at;
 const query=Date.parse(source?.traffic?.last_query_at||''),success=Date.parse(source?.traffic?.last_success_at||'');
 $('collectionState').textContent='기능 관측 '+dateText(feature)+' · 운영통계 수집 조회 '+(Number.isFinite(query)?dateText(query):'미연동')+' · 마지막 정상 갱신 '+(Number.isFinite(success)?dateText(success):'정상 저장본 없음')+(source?.traffic?.retaining_previous?' · 이전 정상값 유지':'')+(collectionNotice?' · '+collectionNotice:'');
}
function render(data){
 const rows=(data?.rows||[]).filter(r=>r.metric!=='suggestion_site'&&!['address_copy','phone_request'].includes(r.metric));renderFeatures(rows);renderTable(rows);renderSystem(data);
 $('queryUpdated').textContent=data?'통계 조회 중…':'데이터 연결 확인 필요';
 $('opsBaseline').textContent=data?.baseline?'운영자 화면 전사본: 방문 '+data.baseline.summary.visits+'회 / 페이지 조회 '+data.baseline.summary.page_views+'회 (최초 별도 증빙)':'최초 기준 전사본 미연결';
 $('collectionState').textContent=data?(data.localPreview?'로컬 검증 자료 · 운영 실적 아님':dateText(data.last_observed_at)):'연결 실패';$('collectionBadge').textContent=data?(data.localPreview?'로컬':'관측'):'미연동';
 $('opsCoverage').textContent=data?.coverage?.note||'미수집·수집 실패·실제 0건을 구분할 수 없는 항목은 수치로 표시하지 않습니다.';
 renderSources(sourcesRange===params().toString()?lastSources:null,lastData,dashboardQuery());observationTimes();
 // First-party test metrics stay separate from actual traffic sources.
 // Never use the separate opening snapshot or feature events for these cards.
}
function expired(showNotice=true){version++;for(const request of dashboardRequests.values())request.controller.abort();dashboardRequests.clear();citizenVersion++;lastSources=null;lastData=null;render(null);$('sessionNotice').hidden=!showNotice;$('citizenRows').replaceChildren();$('reportContent').textContent='관리자 재인증 후 다시 조회해 주세요.';}
async function read(route){const response=await fetch('/ops/api/metrics/'+route,{cache:'no-store',credentials:'same-origin'});if(response.status===401||response.status===403){expired();throw Error('인증 필요 또는 만료');}const data=await response.json();if(!response.ok)throw Error(data.error||'조회 실패');return data;}
function dashboardRequest(route,range){
 const key=route+'?'+range,existing=dashboardRequests.get(key);if(existing)return existing.promise;
 const request={controller:new AbortController()};dashboardRequests.set(key,request);
 request.promise=(async()=>{try{const response=await fetch('/ops/api/metrics/'+key,{signal:request.controller.signal,cache:'no-store',credentials:'same-origin'});const data=[401,403].includes(response.status)?null:await response.json();return {response,data};}finally{if(dashboardRequests.get(key)===request)dashboardRequests.delete(key);}})();
 return request.promise;
}
async function load(){
 const ticket=++version;$('opsStatus').textContent='조회 중…';
 const range=params().toString();lastData=null;lastSources=null;sourcesRange='';render(null);const sourcesTask=loadSources(ticket,range);
 try{const {response,data}=await dashboardRequest('summary',range);if(ticket!==version)return;if([401,403].includes(response.status)){expired();throw Error('인증 필요 또는 만료');}if(!response.ok)throw Error(data.error||'조회 실패');lastData=data;render(data);$('sessionNotice').hidden=true;$('opsStatus').textContent=(data.localPreview?'기능별 집계는 로컬 시험 자료 — 운영 실적 아님. ':'')+(data.query_warnings?.includes('station_names_unavailable')?'주유소 이름 조회 실패 · 저장된 기능 통계는 표시하며 상세 대상은 ID로 확인해 주세요. ':'')+'외부 원자료는 출처 및 실제 조회 시각을 별도로 표시합니다.';}
 catch(error){if(error.name==='AbortError'||ticket!==version)return;lastData=null;render(null);$('opsStatus').textContent='조회하지 못했습니다: '+error.message;}
 await sourcesTask;
 if(ticket===version)$('queryUpdated').textContent=lastData&&sourcesRange===range&&!lastData.query_warnings?.length?'대시보드 조회 시각 '+dateText(Date.now()):'일부 통계 조회 실패';
}

async function loadSources(ticket,range){
 try{const {response,data}=await dashboardRequest('integrations',range);if(ticket!==version)return;if([401,403].includes(response.status)){expired();return;}if(!response.ok)throw Error('실제 원자료 조회 실패');lastSources=data;sourcesRange=range;renderSources(data,lastData,dashboardQuery());observationTimes();}
 catch(error){if(error.name==='AbortError'||ticket!==version)return;lastSources=null;sourcesRange='';renderSources(null,lastData,dashboardQuery());observationTimes();}
}

let citizenVersion=0;
async function loadCitizen(){
 const ticket=++citizenVersion,range=citizenQuery(params());
 $('citizenRows').replaceChildren();$('citizenStatus').textContent='인증된 제보 조회 중…';
 try{const data=await read('citizen?'+range);if(ticket!==citizenVersion||range!==citizenQuery(params()))return;$('citizenStatus').textContent=(data.localPreview?'로컬 시험 데이터 · 운영 제보 아님. ':'')+data.note;const rows=[...data.items.filter(r=>r.category!=='site').map(r=>({...r,type:r.category==='other'?'기타 (정보 오류 및 개선사항)':r.category==='location'?'위치·주소':'캐시백 정보',content:r.body})),...data.feedback.map(r=>({...r,type:'캐시백 피드백',content:r.withdrawn?'취소됨':r.status==='received'?'받았어요':'못 받았어요'}))].sort((a,b)=>b.created-a.created);if(!rows.length)$('citizenStatus').textContent+=' 선택 기간 자료 없음.';
  for(const r of rows){const tr=document.createElement('tr');for(const value of [dateText(r.created),r.type,r.station_name||'주유소 미선택']){const td=document.createElement('td');td.textContent=value;tr.append(td);}const cell=document.createElement('td'),details=document.createElement('details'),label=document.createElement('summary'),body=document.createElement('p');label.textContent='내용 보기';body.textContent=r.content||'';details.append(label,body);cell.append(details);tr.append(cell);const status=document.createElement('td');status.textContent=({received:'신규 접수',pending:'처리 중',completed:'완료',rejected:'반려'})[r.status]||'상태 별도 확인';tr.append(status);$('citizenRows').append(tr);}
 citizenControls(data,rows,loadCitizen,range);
 }catch(error){if(ticket!==citizenVersion||range!==citizenQuery(params()))return;$('citizenStatus').textContent='미연동 또는 인증 필요: '+error.message;}
}
setupCitizenFilters(loadCitizen);$('loadCitizen').onclick=loadCitizen;$('loadReport').onclick=async()=>{try{const day=$('opsEnd').value===today?new Date(Date.parse(today)-86400000).toISOString().slice(0,10):$('opsEnd').value;const saved=await read('reports?day='+day);const data=saved.report||await read('daily-report?day='+day);$('reportContent').textContent=formatOperatingReport(data);}catch(error){$('reportContent').textContent=error.message;}};
const periods=setupPeriods({getApplied:()=>applied,onApply:value=>{applied=value;defaultDashboard=value.defaultDashboard;load();if(currentView==='citizen')loadCitizen();}});
let collectionPending;
async function refreshCollection(){
 if(collectionPending)return collectionPending;const ticket=version;
 collectionNotice='';$('opsRefresh').disabled=true;
 collectionPending=(async()=>{try{
  const r=await fetch('/ops/api/metrics/refresh',{method:'POST',credentials:'same-origin',cache:'no-store'});
  if(ticket!==version)return false;
  if([401,403].includes(r.status)){expired();return false;}
  if(!r.ok)throw Error();const result=await r.json(),day=new Date(Date.now()+32400000).toISOString().slice(0,10);
  if(result.status==='disabled'||result.status==='not_due')throw Error();
  if(result.status==='deduplicated')collectionNotice='최근 수집 결과 확인 · 중복 수집 생략';
  else if(result.results?.['rum:'+day]!=='ok')collectionNotice='오늘 방문 통계 갱신 실패 · 마지막 정상 저장본 기준';
  return true;
 }catch{if(ticket!==version)return false;collectionNotice='최신 통계 수집 실패 · 마지막 정상 저장본 기준';return true;}finally{collectionPending=null;$('opsRefresh').disabled=false;}})();return collectionPending;
}
$('opsRefresh').onclick=async()=>{if(!await refreshCollection())return;load();if(currentView==='citizen')loadCitizen();if(currentView==='performance')loadPerformance();};$('opsCsv').onclick=()=>{const query=params();query.set('kind',$('opsCsvKind').value);location.href='/ops/api/metrics/csv?'+query;};
let performanceVersion=0;async function loadPerformance(){const ticket=++performanceVersion;try{const data=await read('achievements');if(ticket===performanceVersion)renderPerformance(data);}catch(error){if(ticket===performanceVersion)$('performanceCoverage').textContent='조회하지 못했습니다: '+error.message;}}
if(location.hostname==='127.0.0.1')$('opsLogout').href='/ops/logout';$('opsLogout').addEventListener('click',()=>expired());
window.addEventListener('pagehide',()=>expired(false));
window.addEventListener('pageshow',event=>{if(event.persisted){$('sessionNotice').hidden=true;refreshCollection().then(ok=>{if(ok)load();});}});
setupFuelPanel();showView('dashboard');render(null);refreshCollection().then(ok=>{if(ok)load();});
