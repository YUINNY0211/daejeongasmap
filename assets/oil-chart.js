import {calendarStart,kstDay} from './insight-model.js?v=20261224-oil-three2';
// Both views use real observations and the same calendar-month focus boundary.
// Half the plotting width is reserved for the recent month, not a trend weight.
export function oilChartView(series,now=Date.now()){
 const from=calendarStart(now,3),focus=calendarStart(now,1),today=kstDay(now),byDay=new Map();
 for(const p of series?.chartPoints||series?.points||[])if(p.day>=from&&p.day<=today&&Number.isFinite(p.price)&&p.price>0&&(!p.at||Date.parse(p.at)<=now))byDay.set(p.day,p);
 const points=[...byDay.values()].sort((a,b)=>a.day.localeCompare(b.day)),first=points[0]?.day,last=points.at(-1)?.day,start=Date.parse(first),end=Date.parse(last),boundary=Date.parse(focus),split=boundary>start&&boundary<end;
 const position=day=>{const at=Date.parse(day);return !split?(end===start ? .5 : (at-start)/(end-start)):at<=boundary ? .5*(at-start)/(boundary-start) : .5+.5*(at-boundary)/(end-boundary);};
 const ticks=count=>Array.from({length:Math.min(count,points.length)},(_,i)=>points.reduce((best,p)=>Math.abs(position(p.day)-i/Math.max(1,Math.min(count,points.length)-1))<Math.abs(position(best.day)-i/Math.max(1,Math.min(count,points.length)-1))?p:best,points[0])).filter((p,i,a)=>a.findIndex(q=>q.day===p.day)===i);
 return {points,from,focus,first,last,split,focusPosition:split ? .5 : boundary<=start?0:1,position,ticks};
}
