export const apps=[{id:'naver',name:'네이버 지도',color:'#00a95c'},{id:'kakao',name:'카카오맵',color:'#fee500'},{id:'tmap',name:'티맵',color:'#388cf4'},{id:'kakaonavi',name:'카카오내비',color:'#fee500'}];
export function observedTotal(rows,metrics,source){
 const names=Array.isArray(metrics)?metrics:[metrics],found=(rows||[]).filter(r=>names.includes(r.metric)&&(!source||r.source===source)&&Number.isFinite(r.value)&&r.value>=0);
 return found.length?found.reduce((sum,r)=>sum+r.value,0):null;
}
export function routeStats(rows){
 const values=apps.map(app=>{const list=(rows||[]).filter(r=>r.dimension===app.id);return {...app,requests:observedTotal(list,'route_request','client'),choices:observedTotal(list,'route_choice','client')};});
 const known=values.filter(v=>v.requests!==null),total=known.length?known.reduce((sum,v)=>sum+v.requests,0):null;
 return {total,apps:values.map(v=>({...v,percent:v.requests!==null&&total>0?v.requests/total*100:null}))};
}
export const formatCount=value=>Number.isFinite(value)?value.toLocaleString('ko-KR')+' 회':'미관측';
