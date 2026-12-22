import {currentPolicy} from './cashback-policy.js';
export function initPolicyDisplay(root=document){
 for(const section of root.querySelectorAll('[data-current-policy]')){
  const state=currentPolicy(),valid=state.policy?.id===section.dataset.currentPolicy&&state.state==='active';
  section.querySelector('[data-policy-valid]').hidden=!valid;
  const status=section.querySelector('[data-policy-status]');status.hidden=valid;status.textContent='현재 적용 정책 확인 중입니다. 이전 정책은 공지사항에서 확인할 수 있습니다.';
  if(valid){const rows=section.querySelectorAll('.policy-benefit-cards>div');for(const [i,rate]of [state.generalRate,state.welfareRate].entries()){const value=rows[i]?.querySelector('strong');if(value)value.textContent=Math.round(rate*100)+'%';const small=rows[i]?.querySelector('small');if(small){const parts=(small.textContent.match(/\d+(?:\.\d+)?%/g)||[]).map(x=>Number(x.slice(0,-1)));small.hidden=parts.length>1&&Math.abs(parts.reduce((a,b)=>a+b,0)-rate*100)>.001;}}const cap=section.querySelector('.policy-limit strong');if(cap&&Number.isFinite(state.policy.monthlyChargeLimit))cap.textContent=(state.policy.monthlyChargeLimit/10000).toLocaleString('ko-KR')+'만원';}
  const tab=section.closest('[data-notice-tabs]')?.querySelector('[data-notice-tab]');if(tab)tab.textContent=valid?Number(state.policy.month.slice(-2))+'월 온통대전 혜택':'온통대전 혜택';
 }
}
if(typeof document!=='undefined'){initPolicyDisplay();setInterval(()=>{if(document.visibilityState==='visible')initPolicyDisplay();},1000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')initPolicyDisplay();});}
