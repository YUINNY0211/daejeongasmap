import {precipitationOutlook} from './weather-forecast-view.js?v=20261222-final';
// Presentation-only aggregation and copy. The decision and stored observations are unchanged.
import {calendarStart,airGrade,insightRules} from './insight-model.js?v=20261222-final';
// Factual endpoint comparison only. This does not classify or replace oilDirection.
export function oilRecentChange(rows,days=7){const points=[...(rows||[])].filter(p=>Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.day.localeCompare(b.day)),last=points.at(-1),target=last?new Date(Date.parse(last.day+'T00:00:00Z')-days*86400000).toISOString().slice(0,10):null,base=points.find(p=>p.day===target);return base?{base,last,delta:last.price-base.price,percent:(last.price-base.price)/base.price*100}:null;}
export function oilObservedComparison(rows,days=14,now=Date.now()){
 const today=new Date(now+32400000).toISOString().slice(0,10),points=[...(rows||[])].filter(p=>p.day<today&&Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.day.localeCompare(b.day)),last=points.at(-1);
 if(!last)return null;const target=Date.parse(last.day+'T00:00:00Z')-days*86400000,base=points.filter(p=>Date.parse(p.day+'T00:00:00Z')<=target).at(-1);
 // Official non-observation days are not fabricated. Always display the actual dates.
 if(!base||target-Date.parse(base.day+'T00:00:00Z')>4*86400000)return null;
 return {base,last,delta:last.price-base.price,percent:(last.price-base.price)/base.price*100,mixedBasis:new Set(points.filter(p=>p.day>=base.day).map(p=>p.basis)).size>1};
}
export function oilDisplayCopy(o,now=Date.now()){
 const names={up:'상승세',down:'하락세',flat:'보합세',insufficient:'자료 부족'},world=o.world?.state||'insufficient',nation=o.nation?.state||'insufficient',same=world===nation&&world!=='insufficient',title=same?{up:'국제·국내 유가 상승 흐름',down:'국제·국내 유가 하락 흐름',flat:'국제·국내 유가 보합 흐름'}[world]:'국제·국내 유가 동향';
 const uncertainFlat=same&&world==='flat'&&[o.world,o.nation].some(s=>s.conflictingPeriods||Math.abs(s.shortScore)>=1||Math.abs(s.monthScore)>=1);
 let text=uncertainFlat?'최근 유가는 뚜렷한 한 방향으로 이어지지 않고 있어요.':same?{up:'국제·국내 유가 모두 최근 상승세를 보이고 있어요.',down:'국제·국내 유가 모두 최근 하락세를 보이고 있어요.',flat:'최근 유가는 큰 변동 없이 유지되고 있어요.'}[world]:world==='insufficient'||nation==='insufficient'?'일부 유가의 흐름을 판단할 자료가 부족해요.':'국제 유가는 '+{up:'상승',down:'하락',flat:'보합'}[world]+' 흐름이고 국내 유가는 '+{up:'상승',down:'하락',flat:'보합'}[nation]+' 흐름을 보이고 있어요.';
 const recent=oilRecentChange((o.nation?.chartPoints||[]).filter(p=>p.day<new Date(now+32400000).toISOString().slice(0,10)),7);
 // Mention the week only with actual observations on both endpoints and every day between.
 const rows=o.nation?.chartPoints||[],week=recent?rows.filter(p=>p.day>=recent.base.day&&p.day<=recent.last.day):[];
 if(nation!=='insufficient'&&recent&&week.length===8){const moves=week.slice(1).map((p,i)=>p.price-week[i].price),direction=moves.every(x=>x<=0)&&moves.some(x=>x<0)?'하락':moves.every(x=>x>=0)&&moves.some(x=>x>0)?'상승':moves.every(x=>x===0)?'보합':null;if(direction){if(same&&!uncertainFlat&&direction==={up:'상승',down:'하락',flat:'보합'}[nation])text=world==='flat'?'최근 국제·국내 유가는 보합세이며, 국내 유가는 최근 일주일간 유지되고 있어요.':'국제·국내 유가 모두 '+direction+'세이며, 국내 유가는 최근 일주일에도 '+direction+' 흐름을 보이고 있어요.';else if(!same)text+=' 국내 유가는 최근 일주일간 '+direction+' 흐름을 보이고 있어요.';}}
 return {title,labels:{world:names[world],nation:names[nation]},text};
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

// Main card only: preserve the shared decisions and the internal weather view.
export function mainWashCopy(w,now=Date.now()){
 const today=w.days?.[0],outlook=precipitationOutlook(w,now);
 if(today?.recommendation==='unknown'&&today.reason==='확보된 72시간 예보가 세차 추천 조건을 모두 충족하지 않아 추천을 보류해요.'&&outlook.complete72){
  const pops=(w.hours||[]).filter(h=>Date.parse(h.at)>=now&&Date.parse(h.at)<=now+72*3600000).map(h=>h.pop).filter(Number.isFinite),max=Math.max(...pops);
  if(max>20)return {title:'세차 전 강수 가능성을 확인해 주세요.',text:'향후 72시간 예보의 강수확률이 최대 '+max+'%로, 세차 추천 기준(20% 이하)을 넘는 시간대가 있어요.'};
 }
 return {title:w.title,text:w.text};
}
