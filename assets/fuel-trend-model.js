export const FUELS=[['B027','휘발유'],['D047','경유'],['B034','고급유'],['K015','LPG'],['C004','등유']];
export const PERIODS=[['today','오늘'],['7d','7일'],['1m','1개월'],['3m','3개월'],['1y','1년'],['all','전체']];
export const DAY=86400000;
export const kstDay=ms=>new Date(ms+32400000).toISOString().slice(0,10);
export const money=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ko-KR'):'—';
export const exact=at=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(at));
export function startFor(period,now){const midnight=Date.parse(kstDay(now)+'T00:00:00+09:00');return period==='all'?0:midnight-({today:0,'7d':6,'1m':29,'3m':89,'1y':364}[period]??6)*DAY;}
export function mergePoints(...lists){const map=new Map();for(const point of lists.flat()){if(!point||!Number.isFinite(point.price)||point.price<=0||!Number.isFinite(Date.parse(point.at)))continue;const basis=point.basis||'observation',day=point.day||kstDay(Date.parse(point.at)),at=new Date(point.at).toISOString(),key=basis==='official_daily'?basis+':'+day:'observation:'+at;if(map.get(key)?.basis==='observation'&&basis==='archive_observation')continue;map.set(key,{...point,basis,day,at});}return [...map.values()].sort((a,b)=>a.day.localeCompare(b.day)||Date.parse(a.at)-Date.parse(b.at));}
export function daily(points){const map=new Map();for(const p of mergePoints(points))map.set(p.day,p);return [...map.values()];}
export function yesterdayChange(current,points,now=Date.now()){
 const yesterday=kstDay(now-DAY),prior=mergePoints(points).filter(p=>p.day===yesterday&&p.basis==='observation'&&p.slot==='19:30').at(-1);
 if(!current||!prior||kstDay(Date.parse(current.at))!==kstDay(now))return null;
 return Math.round(current.price)-Math.round(prior.price);
}
export function priceChange(current,points,now=Date.now(),{official=[]}={}){
 if(current&&kstDay(Date.parse(current.at))===kstDay(now)&&current.diffBasis==='opinet_previous_day'&&Number.isFinite(current.officialDiff))return {delta:Math.round(current.price)-Math.round(current.price-current.officialDiff),rawDelta:current.officialDiff,basis:'opinet_previous_day'};
 const observed=yesterdayChange(current,points,now);if(observed!==null)return {delta:observed,basis:'previous_19:30_observation'};
 // A genuine observation on the previous KST day is usable even when its 19:30
 // sample was not retained. Keep its actual timestamp visible; never relabel it.
 const available=mergePoints(points).filter(p=>p.day===kstDay(now-DAY)&&['observation','archive_observation'].includes(p.basis)).at(-1);
 if(current&&kstDay(Date.parse(current.at))===kstDay(now)&&available)return {delta:Math.round(current.price)-Math.round(available.price),basis:'previous_day_available_observation',previousAt:available.at};
 const days=mergePoints(official).filter(p=>p.basis==='official_daily'&&p.day<kstDay(now)),last=days.at(-1),previous=days.at(-2);
 if(last?.day===kstDay(now-DAY)&&previous?.day===kstDay(now-2*DAY))return {delta:Math.round(last.price)-Math.round(previous.price),basis:'official_daily_previous_day',day:last.day,previousDay:previous.day,price:last.price,previousPrice:previous.price};
 return {delta:null,basis:'previous_19:30_observation'};
}
export const changeAmount=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ko-KR'):'—';
export function changeLabel(delta){return delta===null?'어제 자료 없음':delta===0?'어제와 동일':(delta>0?'▲ ':'▼ ')+changeAmount(Math.abs(delta))+'원';}
export function nationalLabel(city,national){if(!city||!national)return '전국 비교 미확인';const delta=Math.round(city.price)-Math.round(national.price);return Math.abs(delta)<.5?'전국과 동일':'전국보다 '+money(Math.abs(delta))+'원 '+(delta>0?'높음':'저렴');}
export function quote(entry,previous=null){const at=entry?.lastSuccessAt||entry?.collectedAt;if(!Number.isFinite(entry?.price)||entry.price<=0||!Number.isFinite(Date.parse(at)))return previous;if(previous&&Date.parse(at)<Date.parse(previous.at))return previous;return {price:entry.price,at,state:entry.state,officialDiff:Number.isFinite(entry.officialDiff)?entry.officialDiff:null,diffBasis:entry.diffBasis||null};}
export function currentView(snapshot,previous={city:{},national:{}}){const city={},national={};for(const [fuel]of FUELS){city[fuel]=quote(snapshot?.averages?.daejeon?.[fuel],previous.city[fuel]);national[fuel]=quote(snapshot?.averages?.national?.[fuel],previous.national[fuel]);}return {city,national};}
export function updateBadge(node,entry,now=Date.now()){
 node.classList.remove('is-delayed');if(!entry){node.textContent='수집 시각 미확인';node.removeAttribute('datetime');return;}
 const mins=Math.max(0,Math.floor((now-Date.parse(entry.at))/60000)),relative=mins<1?'방금':mins<60?mins+'분 전':mins<1440?Math.floor(mins/60)+'시간 전':Math.floor(mins/1440)+'일 전';
 const clock=kstDay(now);const hours=[1.5,2.5,9.5,12.5,16.5,19.5];let due=0;for(let d=-1;d<=0;d++)for(const h of hours){const t=Date.parse(clock+'T00:00:00+09:00')+d*DAY+h*3600000;if(t<=now)due=Math.max(due,t);}
 const delayed=entry.state==='failed'||entry.state==='stale'||Date.parse(entry.at)<due;
 node.dateTime=entry.at;node.textContent=relative+(delayed?' · 지연':' 갱신');node.classList.toggle('is-delayed',delayed);node.title='마지막 정상 수집 '+exact(entry.at)+' KST. '+(delayed?'새 수집이 지연되었거나 조회에 실패하여 정상 저장값을 유지합니다.':'판매가격 변경 시각과 다릅니다.');
}
