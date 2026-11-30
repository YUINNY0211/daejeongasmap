// Read-only Google Search Console adapter. No query strings or visitor identifiers requested.
export async function searchConsole(env,start,end,fetcher=fetch){
 if(!env.OPS_GSC_ACCESS_TOKEN||!env.OPS_GSC_PROPERTY)return {status:'미연동',required:'webmasters.readonly OAuth + 등록 속성 접근 권한'};
 if(!['sc-domain:daejeongasmap.kr','https://daejeongasmap.kr/'].includes(env.OPS_GSC_PROPERTY))throw Error('unsupported_property');
 const results={};
 for(const dimensions of [['date'],['device'],['page']]){
  const response=await fetcher('https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(env.OPS_GSC_PROPERTY)+'/searchAnalytics/query',{method:'POST',headers:{Authorization:'Bearer '+env.OPS_GSC_ACCESS_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({startDate:start,endDate:end,dimensions,type:'web',dataState:'final',rowLimit:1000}),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!response.ok)return {status:'미연동',reason:'Google HTTP '+response.status,queried_at:new Date().toISOString()};
  const body=await response.json();results[dimensions[0]]={rows:body.rows||[],truncated:(body.rows||[]).length===1000};
 }
 return {status:'조회 완료',source:'Google Search Console API',property:env.OPS_GSC_PROPERTY,start,end,timezone:'America/Los_Angeles',queried_at:new Date().toISOString(),data:results,note:'검색 노출·클릭, 사이트 방문수 아님. 확정 데이터만 조회, 날짜 없는 행을 0건으로 채우지 않음. KST로 임의 변환하지 않음.'};
}
