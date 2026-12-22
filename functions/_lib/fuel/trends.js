import {startFor,kstDay,mergePoints,daily} from '../../../assets/fuel-trend-model.js';
const fuels=['B027','D047','B034','K015','C004'];
export const averageKeys=['daejeon:17:','national:00:'].flatMap(prefix=>fuels.map(f=>prefix+':'+f));
const empty=()=>Object.fromEntries(fuels.map(f=>[f,{daejeon:[],national:[]}]));
export function trendPayload(rows,current,{period='7d',now=Date.now(),truncated=false}={}){
 const observations=empty(),official=empty(),latest=empty(),cutoff=startFor(period,now),firstDay=kstDay(cutoff);
 function add(r,target){
  if(!averageKeys.includes(r.key)||!['daejeon','national'].includes(r.kind)||!fuels.includes(r.fuel)||!Number.isFinite(r.price)||r.price<=0||!Number.isSafeInteger(r.collected_at)||r.collected_at>now)return;
  const basis=r.series_basis==='official_daily'?'official_daily':r.series_basis==='archive_observation'?'archive_observation':'observation',day=r.observation_day||kstDay(r.collected_at);
  if(day<firstDay||day>kstDay(now)||r.reviewPartial&&day!==kstDay(now))return;
  target[r.fuel][r.kind].push({price:r.price,at:new Date(r.collected_at).toISOString(),day,basis,slot:r.observation_slot||null,sourceApi:r.source_api||null,sourceRef:r.source_ref||null,retrievedAt:r.retrieved_at?new Date(r.retrieved_at).toISOString():null,officialDiff:Number.isFinite(r.official_diff)?r.official_diff:null,diffBasis:r.diff_basis||null});
 }
 for(const r of rows)add(r,r.series_basis==='official_daily'?official:observations);
 for(const r of current){add(r,latest);add(r,observations);}
 const series=empty();
 for(const f of fuels)for(const kind of ['daejeon','national']){
  observations[f][kind]=mergePoints(observations[f][kind]);official[f][kind]=mergePoints(official[f][kind]);
  const officialDays=new Set(official[f][kind].map(p=>p.day));
  series[f][kind]=period==='today'?observations[f][kind]:mergePoints(official[f][kind],daily(observations[f][kind]).filter(p=>!officialDays.has(p.day)));
 }
 return {version:1,period,queriedAt:new Date(now).toISOString(),series,observations,official,current:latest,truncated,historyRows:rows.length,source:'opinet',note:'Official daily means and point observations are distinct; missing dates are never filled.'};
}
export async function readTrends(env,period,now=Date.now()){
 if(!env.FUEL_DB)throw Error('fuel_unconfigured');
 const cutoff=startFor(period,now),where=averageKeys.map(()=>'(key=? AND collected_at>=?)').join(' OR ');
 const history=await env.FUEL_DB.prepare('SELECT key,kind,fuel,price,collected_at,observation_day,observation_slot,series_basis,source_api,source_ref,retrieved_at,official_diff,diff_basis FROM fuel_price_history WHERE '+where+' ORDER BY collected_at DESC LIMIT 25001').bind(...averageKeys.flatMap(k=>[k,cutoff])).all();
 const current=await env.FUEL_DB.prepare('SELECT key,kind,fuel,price,collected_at,observation_day,observation_slot,official_diff,diff_basis FROM fuel_prices WHERE key IN ('+averageKeys.map(()=>'?').join(',')+')').bind(...averageKeys).all();
 return trendPayload(history.results.slice(0,25000),current.results,{period,now,truncated:history.results.length>25000});
}
