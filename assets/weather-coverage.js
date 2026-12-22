// KMA short forecast: hourly through day +2 (before 17 KST) / +3 (17 KST onward),
// then official 00/03/06/... points. This validates the publication grid only;
// it never interpolates weather or converts 1-hour PCP/SNO into 3-hour totals.
const hour=3600000,day=86400000;
export function forecastCoverage(rows,issuedAt,start,end,valid=()=>true){
 const issue=Date.parse(issuedAt),clock=new Date(issue+9*hour);
 const known=Number.isFinite(issue)&&issue<=start&&[2,5,8,11,14,17,20,23].includes(clock.getUTCHours())&&clock.getUTCMinutes()===0;
 const midnight=known?Date.parse(clock.toISOString().slice(0,10)+'T00:00:00+09:00'):Infinity;
 const sparseStart=midnight+(clock.getUTCHours()>=17?4:3)*day;
 const map=new Map((rows||[]).filter(r=>Number.isFinite(Date.parse(r.at))).map(r=>[Date.parse(r.at),r]));
 const missing=[],points=[];
 let t=Math.floor(start/hour)*hour;
 // A partial 3h period needs its official bounding points, including the far
 // boundary. A missing official point cannot be hidden by accepting gaps <=3h.
 if(t>=sparseStart)t=sparseStart+Math.floor((t-sparseStart)/(3*hour))*3*hour;
 for(;;){
  const r=map.get(t);if(!r||!valid(r))missing.push(new Date(t).toISOString());if(r)points.push(r);
  if(t>=end)break;
  t+=t>=sparseStart?3*hour:hour;
 }
 // Also check any additional received hourly points inside the window.
 const received=[...map].filter(([at])=>at>=start&&at<=end).map(([,r])=>r);
 return {complete:missing.length===0&&received.every(valid),missing,points:[...new Map([...points,...received].map(r=>[r.at,r])).values()],sparseStart:Number.isFinite(sparseStart)?new Date(sparseStart).toISOString():null,from:new Date(start).toISOString(),to:new Date(end).toISOString()};
}
export const precipitationAvailable=r=>Number.isInteger(r.pty)&&r.pty>=0&&r.pty<=7&&(Number.isFinite(r.rainMm)&&r.rainMm>=0||/^(약한 비|보통 비|비|강한 비)$/.test(r.rainText||''));
