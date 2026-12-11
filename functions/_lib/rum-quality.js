// A coherent RUM snapshot is accepted as one unit. Never pair a new denominator
// with older device/referrer distributions, and never infer zero from no rows.
const count=n=>Number.isSafeInteger(n)&&n>=0;
const metric=row=>row&&count(row.count)&&count(row.sum?.visits)&&row.sum.visits<=row.count&&
 (row.avg?.sampleInterval===undefined||Number.isFinite(row.avg.sampleInterval)&&row.avg.sampleInterval>=1);
export function validateRum(payload){
 const issues=[],data=payload?.data;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(payload?.day||'')||!Number.isFinite(Date.parse(payload?.queried_at||'')))return {valid:false,issues:['observation_time_missing'],total:false,devices:false,referrers:false};
 if(!data||typeof data!=='object'||Array.isArray(data)||payload.error||payload.errors?.length||data.errors?.length)return {valid:false,issues:['response_error'],total:false,devices:false,referrers:false};
 const total=Array.isArray(data.total)&&data.total.length===1&&metric(data.total[0]);
 if(!total)issues.push('total_missing_or_invalid');
 const dimension=(key,field)=>{
  const rows=data[key];
  if(!Array.isArray(rows)||rows.length>=100||payload.truncated_dimensions?.includes(key)){issues.push(key+'_missing_or_truncated');return false;}
  const names=new Set();
  for(const row of rows){const name=row?.dimensions?.[field];if(!metric(row)||typeof name!=='string'||names.has(name)||(key==='devices'&&!['mobile','desktop','tablet'].includes(name))){issues.push(key+'_invalid_row');return false;}names.add(name);}
  if(!total){issues.push(key+'_unverifiable_total');return false;}
  const sum=field=>rows.reduce((n,r)=>n+(field==='count'?r.count:r.sum.visits),0);
  if(sum('count')!==data.total[0].count||sum('visits')!==data.total[0].sum.visits){issues.push(key+'_total_mismatch');return false;}
  // Empty distributions are valid only with explicit total visits=0 AND count=0.
  return true;
 };
 const devices=dimension('devices','deviceType'),referrers=dimension('referrers','refererHost');
 for(const [key,field] of [['browsers','userAgentBrowser'],['pages','requestPath']])if(data[key]!==undefined&&(!Array.isArray(data[key])||data[key].some(row=>!metric(row)||typeof row.dimensions?.[field]!=='string')))issues.push(key+'_invalid_rows');
 return {valid:total&&devices&&referrers&&issues.length===0,issues,total,devices,referrers};
}
export function requireValidRum(payload){
 const result=validateRum(payload);if(!result.valid){const error=new Error('rum_invalid_response');error.code='rum_invalid_response';error.issues=result.issues;throw error;}return result;
}
export function latestTime(values){const times=values.map(v=>Date.parse(v||'')).filter(Number.isFinite);return times.length?new Date(Math.max(...times)).toISOString():null;}
