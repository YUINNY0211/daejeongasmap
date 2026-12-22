import {forecastCoverage,precipitationAvailable} from './weather-coverage.js?v=20261222-final';
// Official forecast interpretation and citizen-facing copy only. No decision thresholds.
const hour=3600000,day=at=>new Date(at+32400000).toISOString().slice(0,10),finite=Number.isFinite;
export function precipitationKind(row){if([2,3,6,7].includes(row?.pty)||row?.snowCm>0||row?.condition==='snow'||/눈/.test(row?.text||''))return 'snow';if([1,4,5].includes(row?.pty)||row?.rainMm>0||row?.condition==='rain'||/비/.test(row?.text||''))return 'rain';return null;}
const precipitationLabel=row=>{const text=row.text||(row.parts||[]).map(p=>p.text).join(' ');return [2,6].includes(row.pty)||/비/.test(text)&&/눈/.test(text)?'비·눈':precipitationKind(row)==='snow'?'눈':'비';};
export function representativeCondition(rows,fallback='unknown'){for(const kind of ['snow','rain'])if(rows.some(r=>precipitationKind(r)===kind))return kind;for(const kind of ['overcast','cloud','cloudy','sun'])if(rows.some(r=>r.condition===kind))return kind;return fallback;}
export function precipitationOutlook(w,now=Date.now()){
 const fresh=w.forecastFresh===true||finite(Date.parse(w.forecastIssuedAt))&&Date.parse(w.forecastIssuedAt)<=now&&now-Date.parse(w.forecastIssuedAt)<=12*hour;
 const rows=fresh?[...(w.hours||[]),...(w.detail?.hours||[])]:[];
 const coverage=forecastCoverage(rows,w.forecastIssuedAt,now,now+72*hour,precipitationAvailable),complete=fresh&&coverage.complete;
 const clear=complete&&coverage.points.every(r=>!precipitationKind(r)&&r.pty===0&&r.rainMm===0);
 const events=rows.filter(r=>Date.parse(r.at)>=now&&precipitationKind(r)).map(r=>({day:day(Date.parse(r.at)),at:Date.parse(r.at),kind:precipitationKind(r),label:precipitationLabel(r),basis:'hourly_forecast'}));
 for(const d of w.detail?.days||w.days||[]){if(d.day<=day(now)||!precipitationKind(d))continue;const at=Date.parse(d.issuedAt||(d.basis==='medium_forecast'?w.mediumIssuedAt:w.forecastIssuedAt));if(!finite(at)||at>now||now-at>(d.basis==='medium_forecast'?48:12)*hour)continue;events.push({day:d.day,at:Date.parse(d.day+'T00:00:00+09:00'),kind:precipitationKind(d),label:precipitationLabel(d),basis:d.basis});}
 const upcoming=events.filter(e=>e.at>=now&&e.at<=now+72*hour);upcoming.sort((a,b)=>a.day.localeCompare(b.day)||a.at-b.at);
 const next=upcoming[0]||null,clear72=complete&&clear&&!upcoming.length;
 const labels=new Map();for(const e of upcoming){const list=labels.get(e.day)||[];list.push(e);labels.set(e.day,list);}
 const sentences=[...labels].map(([date,list])=>{const relative=date===day(now)?'오늘':date===day(now+24*hour)?'내일':date===day(now+48*hour)?'모레':Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일',mixed=list.some(e=>e.label==='비·눈')||new Set(list.map(e=>e.kind)).size>1,type=mixed?'비·눈':list[0].label,hourly=list.filter(e=>e.basis==='hourly_forecast'),am=hourly.some(e=>new Date(e.at+32400000).getUTCHours()<12),pm=hourly.some(e=>new Date(e.at+32400000).getUTCHours()>=12),period=hourly.length===list.length&&am!==pm?(am?' 오전':' 오후'):'';return relative+period+' '+type+' 예보가 있어요.';});
 return {complete72:complete,clear72,coverage:{from:coverage.from,to:coverage.to,sparseStart:coverage.sparseStart,missing:coverage.missing},next,events:upcoming,text:sentences.length?sentences.join(' '):clear72?'향후 3일간 비·눈 예보는 없어요.':'이후 강수 예보를 판단할 자료가 부족해요.'};
}
// KMA road-visibility risk ranges: <200m, 200–500m, 500–1000m.
export function visibilityAdvice(km){if(!finite(km))return '관측자료가 없어 실제 시야를 확인해 주세요.';if(km<.2)return '가시거리가 매우 짧아 감속과 충분한 안전거리 확보가 필요해요.';if(km<.5)return '가시거리가 짧아 운전 시 주의가 필요해요.';if(km<1)return '가시거리가 1km 미만이에요. 이동 시 시야에 유의하세요.';return '관측 지점의 가시거리는 '+(km===50?'50':km.toFixed(1))+'km예요. 도로별 시야는 다를 수 있어요.';}
