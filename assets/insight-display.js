import {precipitationOutlook} from './weather-forecast-view.js?v=20261222-weather-final2';
// Presentation-only aggregation and copy. The decision and stored observations are unchanged.
import {calendarStart,airGrade,insightRules} from './insight-model.js?v=20261224-remaining';
// Factual endpoint comparison only. This does not classify or replace oilDirection.
export function oilRecentChange(rows,days=7){const points=[...(rows||[])].filter(p=>Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.day.localeCompare(b.day)),last=points.at(-1),target=last?new Date(Date.parse(last.day+'T00:00:00Z')-days*86400000).toISOString().slice(0,10):null,base=points.find(p=>p.day===target);return base?{base,last,delta:last.price-base.price,percent:(last.price-base.price)/base.price*100}:null;}
export function oilObservedComparison(rows,days=14,now=Date.now()){
 const today=new Date(now+32400000).toISOString().slice(0,10),points=[...(rows||[])].filter(p=>p.day<today&&Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.day.localeCompare(b.day)),last=points.at(-1);
 if(!last)return null;const target=Date.parse(last.day+'T00:00:00Z')-days*86400000,base=points.filter(p=>Date.parse(p.day+'T00:00:00Z')<=target).at(-1);
 // Official non-observation days are not fabricated. Always display the actual dates.
 if(!base||target-Date.parse(base.day+'T00:00:00Z')>4*86400000)return null;
 return {base,last,delta:last.price-base.price,percent:(last.price-base.price)/base.price*100,mixedBasis:new Set(points.filter(p=>p.day>=base.day).map(p=>p.basis)).size>1};
}
export function oilTrendLabel(s){
 if(!s||s.state==='insufficient')return s?.availability==='stale'||s?.stale?'갱신 대기':s?.availability==='confirming'?'판단 대기':'자료 부족';
 if(s.state===s.candidate&&s.phase==='transition')return s.state==='up'?'상승 전환':'하락 전환';
 if(s.state===s.candidate&&s.phase==='down_mixed')return '하락 후 혼조';
 if(s.state===s.candidate&&s.phase==='up_mixed')return '상승 후 혼조';
 if(s.state===s.candidate&&s.phase==='mixed')return '혼조';
 if(s.state===s.candidate&&s.phase==='down_flat')return '하락 후 보합세';
 if(s.state===s.candidate&&s.phase==='up_flat')return '상승 후 보합세';
 if(s.state===s.candidate&&s.phase==='rebound')return '하락 후 반등';
 if(s.state===s.candidate&&s.phase==='pullback')return '상승 후 조정';
 if(s.state===s.candidate&&s.phase==='continuing_down')return '하락세';
 return {up:'상승세',down:'하락세',flat:'보합세'}[s.state]||'자료 부족';
}
export function oilDisplayCopy(o,now=Date.now()){
 const world=o.world?.state||'insufficient',nation=o.nation?.state||'insufficient',same=world===nation&&world!=='insufficient'&&![o.world,o.nation].some(s=>s?.phase&&s.phase!=='steady'),title=same?{up:'국제·국내 유가 상승 흐름',down:'국제·국내 유가 하락 흐름',flat:'국제·국내 유가 보합 흐름'}[world]:'국제·국내 유가 동향';
 const basis=s=>s?.latestDay||s?.points?.at(-1)?.day||null,label=oilTrendLabel;
 const status=(series,name)=>{const day=basis(series),date=day?day.slice(5).replace('-','/')+' 기준 ':'';
  if(series?.state==='insufficient')return name+'는 '+(day?day.slice(5).replace('-','/')+' 자료 이후 ':'')+(series.availability==='stale'?'새 자료를 기다리고 있어요.':'흐름을 확인할 자료가 더 필요해요.');
  const phase=series.state===series.candidate?series.phase:null;
  const flow={down_mixed:'하락 후 가격 등락이 이어지고 있어요.',up_mixed:'상승 후 가격 등락이 이어지고 있어요.',down_flat:'하락 후 일정한 수준에서 유지되고 있어요.',up_flat:'상승 후 일정한 수준에서 유지되고 있어요.',mixed:'오르내림이 반복돼 방향이 뚜렷하지 않아요.',rebound:'하락 후 반등하고 있어요.',pullback:'상승 후 조정되고 있어요.'}[phase]||{down:'최근 한 달 하락 흐름이 이어지고 있어요.',up:'최근 한 달 상승 흐름이 이어지고 있어요.',flat:'최근 한 달 비교적 안정적인 흐름이에요.'}[series.state];
  return name+'는 '+date+label(series)+'로, '+flow;
 };
 // Both views consume the same ordered explanation and domestic-only guidance.
 const explanation={world:status(o.world,'국제 유가'),nation:status(o.nation,'국내 유가'),advice:oilTimingAdvice(o)};
 const text=[explanation.world,explanation.nation,explanation.advice].join(' ');
 return {title,labels:{world:label(o.world),nation:label(o.nation)},basis:{world:basis(o.world),nation:basis(o.nation)},explanation,text};
}

export function weeklyOilPoints(rows,now=Date.now()){
 const start=calendarStart(now,1),end=new Date(now+32400000).toISOString().slice(0,10),days=new Map();
 for(const p of rows||[])if(p.day>=start&&p.day<=end&&Number.isFinite(p.price))days.set(p.day,p);
 const groups=new Map();
 for(const p of [...days.values()].sort((a,b)=>a.day.localeCompare(b.day))){const at=Date.parse(p.day+'T00:00:00Z'),d=new Date(at),key=at-((d.getUTCDay()+6)%7)*86400000;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}
 return [...groups.values()].map(g=>({day:g.at(-1).day,price:g.reduce((s,p)=>s+p.price,0)/g.length,count:g.length,firstDay:g[0].day}));
}
function washReason(w,now=Date.now()){
 if(!w.forecastFresh)return w.forecastIssuedAt?'최신 예보 확인 후 세차 안내를 제공할게요.':'세차 전 최신 날씨를 다시 확인해 보세요.';
 const outlook=precipitationOutlook(w,now);
 const hours=(w.hours||[]).filter(h=>Date.parse(h.at)>=now&&Date.parse(h.at)<now+72*3600000),days=(w.days||[]).slice(0,4),phenomena=w.phenomena||[],warning=(w.warningFresh?w.localWarnings||[]:[]).map(x=>x.text).join(' ');
 if(phenomena.some(p=>['typhoon','heavyRain','snowStorm'].includes(p.type))||/태풍|호우|대설/.test(warning))return '기상특보와 이동 여건을 확인하고 세차를 미뤄보세요.';
 if(hours.some(h=>Number.isFinite(h.temp)&&h.temp<=insightRules.weather.freezeC)||w.currentFresh&&Number.isFinite(w.current?.temp)&&w.current.temp<=insightRules.weather.freezeC||phenomena.some(p=>p.type==='cold'))return '기온이 낮아 세차 후 물기가 얼 수 있어요.';
 if(hours.some(h=>h.pty>0||h.rainMm>=insightRules.weather.rainMm)||days.some(d=>['rain','snow'].includes(d.condition)&&d.recommendation==='avoid'))return '비·눈 예보가 있어 세차를 잠시 미뤄도 좋겠어요.';
 if(phenomena.some(p=>p.type==='dust')||w.effect==='dust'||/황사/.test(warning))return '황사가 지나간 뒤 세차하는 것을 권해요.';
 if(hours.some(h=>h.wind>=insightRules.weather.windMps)||phenomena.some(p=>p.type==='wind')||/강풍/.test(warning))return '먼지가 다시 쌓일 수 있으니 강풍에 유의하세요.';
 const airAt=Date.parse(w.air?.observedAt),airFresh=airAt<=now&&now-airAt<=3*3600000;
 if(airFresh&&(airGrade(w.air.pm10,'PM10')>=3||airGrade(w.air.pm25,'PM25')>=3)||(w.airForecast||[]).some(a=>{const at=Date.parse(a.issuedAt);return a.day>=days[0]?.day&&a.day<=days.at(-1)?.day&&at<=now&&now-at<=36*3600000&&(a.grade>=3||Object.values(a.pollutants||{}).some(v=>v>=3));}))return '미세먼지가 많아 세차 후 차량이 다시 오염될 수 있어요.';
 if(days[0]?.recommendation==='good')return outlook.clear72?outlook.text:'확보된 예보에서 세차 위험이 낮은 편이에요.';
 return '세차 전 최신 날씨를 다시 확인해 보세요.';
}

export function washExplanation(w,now=Date.now()){
 const reason=washReason(w,now),outlook=precipitationOutlook(w,now).text;
 return [...new Set([reason,outlook].filter(Boolean))];
}
export function washOneLine(w,now=Date.now()){return washExplanation(w,now).join('\n');}

export function displayWeatherEffect(w,now=Date.now()){
 const known=new Set(['sun','cloud','cloudy','overcast','rain','snow','dust','pollution','fog','wind']);
 if(known.has(w.effect))return w.effect;
 if(w.currentFresh&&w.current?.wind>=14||w.phenomena?.some(p=>p.type==='wind'))return 'wind';
 if(w.forecastFresh){const at=Date.parse(w.detail?.conditionAt);if(known.has(w.detail?.condition)&&w.detail?.conditionBasis==='forecast'&&(Number.isFinite(at)&&Math.abs(at-now)<=3*3600000))return w.detail.condition;
  const near=(w.hours||[]).filter(h=>Number.isFinite(Date.parse(h.at))&&Math.abs(Date.parse(h.at)-now)<=3*3600000&&known.has(h.condition)).sort((a,b)=>Math.abs(Date.parse(a.at)-now)-Math.abs(Date.parse(b.at)-now))[0];if(near)return near.condition;
 }
 return 'unknown';
}

// Copy only: consume the established classifications without calculating a new trend.
export function oilTimingAdvice(o){
 const n=o.nation;if(!n||n.state==='insufficient')return '현재 주유소별 가격과 캐시백 혜택을 비교해 보세요.';
 if(n.phase==='down_flat')return '하락 뒤 가격이 안정된 모습이에요. 가까운 주유소의 현재 가격과 혜택을 비교해 보세요.';
 if(n.phase==='up_flat')return '상승 뒤 가격이 안정된 모습이에요. 가까운 주유소의 현재 가격과 혜택을 비교해 보세요.';
 if(n.state==='down')return '주유가 급하지 않다면 국내 가격 변화를 살펴보며 가까운 주유소를 비교해 보세요.';
 if(n.state==='up')return '현재 국내 가격은 상승 흐름이에요. 주유 계획에 맞춰 주변의 저렴한 주유소를 비교해 보세요.';
 if(['mixed','down_mixed','up_mixed','rebound','pullback'].includes(n.phase))return '국내 가격 변화를 더 살펴보며 현재 주유소별 가격을 비교해 보세요.';
 return '국내 가격은 비교적 안정된 흐름이에요. 주변 가격과 캐시백 혜택을 비교해 보세요.';
}

// Main-card presentation only. Shared recommendation rules and detail view stay intact.
export function mainWashCopy(w,now=Date.now()){
 const rules=insightRules.weather,today=w.days?.[0],outlook=precipitationOutlook(w,now),hours=w.forecastFresh?(w.hours||[]).filter(h=>Date.parse(h.at)>=Math.floor(now/3600000)*3600000&&Date.parse(h.at)<now+rules.horizonHours*3600000):[],candidate=hours.filter(h=>Date.parse(h.at)>=now&&Date.parse(h.at)<now+rules.candidateHours*3600000),phenomena=w.phenomena||[],has=type=>phenomena.some(p=>p.type===type),warnings=w.warningFresh?(w.localWarnings||[]).map(r=>r.text).join(' '):'';
 const rain=!!outlook.next||w.currentFresh&&['rain','snow'].includes(w.current?.condition),cold=candidate.some(h=>Number.isFinite(h.temp)&&h.temp<=rules.freezeC)||!candidate.length&&Number.isFinite(today?.max)&&today.max<=rules.freezeC||w.currentFresh&&Number.isFinite(w.current?.temp)&&w.current.temp<=rules.freezeC||has('cold'),hot=w.currentFresh&&Number.isFinite(w.current?.temp)&&w.current.temp>=rules.hotC||candidate.some(h=>h.temp>=rules.hotC)||has('heat'),wind=hours.some(h=>h.wind>=rules.windMps)||has('wind')||/강풍/.test(warnings),dust=has('dust')||w.effect==='dust'||/황사/.test(warnings),fog=has('fog')||w.effect==='fog',severe=phenomena.some(p=>['typhoon','heavyRain','snowStorm'].includes(p.type))||/태풍|호우|대설/.test(warnings),pop=!rain&&hours.some(h=>Number.isFinite(h.pop)&&h.pop>20);
 const airAt=Date.parse(w.air?.observedAt),airValid=Number.isFinite(airAt)&&airAt<=now&&now-airAt<=3*3600000,dayAir=(w.airForecast||[]).find(a=>a.day===today?.day&&Date.parse(a.issuedAt)<=now&&now-Date.parse(a.issuedAt)<=36*3600000),badAir=airValid&&(airGrade(w.air?.pm10,'PM10')>=3||airGrade(w.air?.pm25,'PM25')>=3)||dayAir?.grade>=3;
 const conditions=[[severe,'기상특보'],[rain,'비·눈 예보'],[cold,'낮은 기온'],[badAir,'나쁜 대기질'],[dust,'황사'],[wind,'강한 바람'],[hot,'높은 기온'],[fog,'안개'],[pop,'강수 가능성']].filter(([active])=>active).map(([,label])=>label),missing=!w.forecastFresh||!today||(!outlook.complete72&&!today?.reason)||w.currentFresh===false||w.airFresh===false||w.warningFresh===false||/부족|없어|최신.*필요|갱신.*지연/.test(today?.reason||'');
 if(!conditions.length){if(missing)return {title:'최신 날씨 정보를 확인 중이에요.',text:'일부 자료가 부족해 세차 안내를 확인하고 있어요.',note:'세차 전 최신 예보를 다시 살펴보세요.'};if(today.recommendation==='good')return {title:'오늘은 세차하기 좋은 날이에요.',text:'현재 확인된 기온과 대기질, 강수 예보가 세차에 무난해요.',note:''};return {title:'날씨를 고려해 세차 일정을 조절해 보세요.',text:'최신 기온과 대기질, 강수 예보를 함께 살펴보세요.',note:''};}
 const title=severe?'날씨를 고려해 세차 일정을 조절해 보세요.':rain?'세차는 조금 미뤄도 좋겠어요.':conditions.length>1?'날씨를 고려해 세차 일정을 조절해 보세요.':cold?'세차 후 물기가 얼 수 있어요.':badAir||dust?'대기질이 좋지 않아 세차를 미뤄도 좋겠어요.':pop?'세차 전 강수 가능성을 확인해 주세요.':'날씨를 고려해 세차 일정을 조절해 보세요.';
 const text=conditions.length>1?conditions.slice(0,2).join(' · ')+' 상황을 고려해 주세요.':severe?'기상특보와 이동 여건을 확인해 주세요.':rain?'가까운 예보에 비·눈 소식이 있어요.':cold?'낮은 기온과 결빙 가능성을 고려해 주세요.':badAir?'세차 후 차량이 다시 오염될 수 있어요.':dust?'황사가 예상되거나 관측되고 있어요.':wind?'강한 바람으로 옥외 세차가 불편할 수 있어요.':hot?'높은 기온으로 야외 세차가 부담될 수 있어요.':fog?'안개로 시야가 흐려질 수 있어요.':'향후 3일간 강수 가능성이 있어요.';
 const note=missing?'일부 자료는 확인 중이니 최신 정보를 함께 살펴보세요.':severe?'옥외 시설 이용과 이동에 유의해 주세요.':cold?'세차 뒤 남은 물기는 꼼꼼히 닦아 주세요.':badAir||dust?'대기질이 나아진 뒤 세차 일정을 살펴보세요.':wind?'먼지가 다시 쌓일 수 있으니 바람이 잦아든 뒤를 살펴보세요.':hot?'더운 시간대를 피하고 그늘에서 쉬어가세요.':fog?'이동 시 시야와 도로 상황을 살펴보세요.':rain?'강수가 지난 뒤의 예보를 확인해 보세요.':'세차 직전의 최신 예보를 살펴보세요.';
 return {title,text,note};
}

