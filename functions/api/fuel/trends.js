import {readTrends} from '../../_lib/fuel/trends.js';
import {startFor,kstDay} from '../../../assets/fuel-trend-model.js';
export function periodView(full,period,now=Date.now()){
 const first=kstDay(startFor(period,now)),last=kstDay(now),filter=collection=>Object.fromEntries(Object.entries(collection||{}).map(([fuel,pair])=>[fuel,Object.fromEntries(Object.entries(pair).map(([kind,points])=>[kind,points.filter(p=>p.day>=first&&p.day<=last)]))]));
 return {...full,period,series:filter(period==='today'?full.observations:full.series),observations:filter(full.observations),official:filter(full.official)};
}
export async function onRequestGet(context){
 const url=new URL(context.request.url),period=url.searchParams.get('period')||'7d';
 if(!['today','7d','1m','3m','1y','all'].includes(period))return Response.json({error:'invalid_period'},{status:400});
 // Six selectors share one bounded source read per edge cache window.
 const key=new Request(url.origin+'/api/fuel/trends?source=shared-v2'),cache=globalThis.caches?.default;
 try{let full;const hit=cache?await cache.match(key):null;
  if(hit)full=await hit.json();else{full=await readTrends(context.env,'all');if(cache)context.waitUntil(cache.put(key,Response.json(full,{headers:{'Cache-Control':'public, max-age=300'}})));}
  return Response.json(periodView(full,period),{headers:{'Cache-Control':'public, max-age=60, s-maxage=300','X-Content-Type-Options':'nosniff'}});
 }
 catch{return Response.json({error:'stored_history_unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
