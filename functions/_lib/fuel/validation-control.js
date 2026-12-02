import {verifyFuelAdmin} from './validation-auth.js';
import {refreshFuelCapacity} from './capacity.js';
import {ensureBudget,quotaState} from './store.js';
import {enqueueValidation} from './collector.js';
import {origin,body,fields,json,Fault} from '../security.js';
export async function validationStatus(env){
 const get=async key=>{const row=await env.FUEL_DB.prepare('SELECT value FROM fuel_meta WHERE key=?').bind(key).first();return row?row.value:null;};
 const result=await get('validation_result'),closed=await get('validation_closed');let quota=null;try{quota=await quotaState(env,Date.now());}catch{}
 return {phase:env.FUEL_VALIDATION_PHASE||'disabled',authParam:env.OPINET_AUTH_PARAM,analytics:await get('capacity_health'),quota,closed:closed==='true',result:result?JSON.parse(result):null};
}
export async function handleValidation(request,env){
 try{
  const path=new URL(request.url).pathname;
  if(!['/ops/api/fuel/check','/ops/api/fuel/check/status','/ops/api/fuel/check/prepare','/ops/api/fuel/check/validate'].includes(path))return json({error:'not_found'},404);
  await verifyFuelAdmin(request,env);
  if(request.method==='GET'&&path.endsWith('/status'))return json(await validationStatus(env));
  if(request.method==='GET'&&path==='/ops/api/fuel/check'){
   const nonce=crypto.randomUUID();return new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>유가 단일 검증</title><h1>유가 단일 검증</h1><p>가격은 저장·공개하지 않습니다. 일반 수집과 Cron은 실행하지 않습니다.</p><button id="prepare">분석 토큰·무료 한도 확인 (오피넷 호출 없음)</button><button id="validate" disabled>대전 평균 API 정확히 1회 검증</button><button id="reload">결과 새로고침</button><pre id="output" role="status"></pre><script nonce="${nonce}">const output=document.getElementById('output'),run=document.getElementById('validate');async function status(){const r=await fetch('./check/status',{credentials:'same-origin',redirect:'error',cache:'no-store'});const s=await r.json();output.textContent=JSON.stringify(s,null,2);run.disabled=!(s.phase==='armed'&&s.analytics==='ok'&&s.quota&&!s.quota.reason&&!s.closed);return s;}async function post(action){run.disabled=true;const r=await fetch('./check/'+action,{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json'},body:'{}'});output.textContent=JSON.stringify(await r.json(),null,2);if(r.ok)await status();}document.getElementById('prepare').onclick=()=>post('prepare').catch(()=>output.textContent='확인 실패. 재시도 전에 운영자 확인이 필요합니다.');run.onclick=()=>post('validate').catch(()=>output.textContent='요청 결과 미확인. 다시 실행하지 말고 결과를 확인하세요.');document.getElementById('reload').onclick=()=>status();status().catch(()=>output.textContent='인증 또는 조회 실패');</script></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','Content-Security-Policy':`default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`}});
  }
  if(request.method!=='POST')return json({error:'method_not_allowed'},405);origin(request,env);fields(await body(request,256),[]);
  if(!['prepare','armed'].includes(env.FUEL_VALIDATION_PHASE))return json({error:'validation_disabled'},503);
  if(path.endsWith('/prepare')){const ok=await refreshFuelCapacity(env);if(ok)await ensureBudget(env,Date.now());return json({ready:ok,...await validationStatus(env)},ok?200:503);}
  if(path.endsWith('/validate')){
   if(env.FUEL_VALIDATION_PHASE!=='armed'||env.OPINET_AUTH_PARAM!=='code'||env.FUEL_VALIDATION_DISCARD_PRICES!=='true')return json({error:'validation_not_armed'},503);
   if((await validationStatus(env)).closed)return json({error:'validation_closed'},409);
   if(!await refreshFuelCapacity(env))return json({error:'capacity_unavailable'},503);
   const result=await enqueueValidation(env);return json(result,result.state==='queued'?202:409);
  }
  return json({error:'not_found'},404);
 }catch(e){return json({error:e instanceof Fault?e.code:'validation_unavailable'},e instanceof Fault?e.status:503);}
}
