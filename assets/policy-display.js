import {currentPolicy} from './cashback-policy.js';
export function initPolicyDisplay(root=document){
 for(const section of root.querySelectorAll('[data-current-policy]')){
  const state=currentPolicy(),valid=state.policy?.id===section.dataset.currentPolicy&&state.state==='active';
  section.querySelector('[data-policy-valid]').hidden=!valid;
  const status=section.querySelector('[data-policy-status]');status.hidden=valid;status.textContent='현재 적용 정책 확인 중입니다. 이전 정책은 공지사항에서 확인할 수 있습니다.';
  const tab=section.closest('[data-notice-tabs]')?.querySelector('[data-notice-tab]');if(tab)tab.textContent=valid?'12월 온통대전 혜택':'온통대전 혜택';
 }
}
if(typeof document!=='undefined'){initPolicyDisplay();setInterval(()=>{if(document.visibilityState==='visible')initPolicyDisplay();},1000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')initPolicyDisplay();});}
