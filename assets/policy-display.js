import {currentPolicy} from './cashback-policy.js?v=20270101-policy-final';
export function initPolicyDisplay(root=document){
 const january=currentPolicy().policy?.start>='2027-01-01';for(const e of root.querySelectorAll('[data-january-only]'))e.hidden=!january;for(const e of root.querySelectorAll('[data-before-january]'))e.hidden=january;
 const archive=root.querySelector('#policy-2026-12'),latest=root.querySelector('#policy-2027-01');if(archive&&latest&&root.documentElement?.dataset.policyPhase!==String(january)){archive.open=!january;latest.open=january;root.documentElement.dataset.policyPhase=String(january);}

 for(const section of root.querySelectorAll('[data-current-policy]')){
  const state=currentPolicy(),valid=state.state==='active';
  section.querySelector('[data-policy-valid]').hidden=!valid;
  const status=section.querySelector('[data-policy-status]');status.hidden=valid;status.textContent='현재 적용 정책 확인 중입니다. 이전 정책은 공지사항에서 확인할 수 있습니다.';
  if(valid){const p=state.policy,m=Number(p.month.slice(-2)),jan=p.start>='2027-01-01';const title=section.querySelector('.policy-summary-title');if(title)title.textContent=jan?m+'월 온통대전 캐시백 혜택':m+'월에도 캐시백 혜택은 계속됩니다!';const period=section.querySelector('.policy-period');if(period)period.textContent='적용 기간: '+p.start.replaceAll('-','.')+' ~ '+p.end.slice(5).replace('-','.');const detail=section.querySelector('.policy-detail-link');if(detail)detail.textContent=m+'월 정책 자세히 보기';section.dataset.currentPolicy=p.id;const rows=section.querySelectorAll('.policy-benefit-cards>div');for(const [i,rate]of [state.generalRate,state.welfareRate].entries()){const value=rows[i]?.querySelector('strong');if(value)value.textContent=Math.round(rate*100)+'%';const small=rows[i]?.querySelector('small');if(small){if(jan){small.hidden=true;continue;}const parts=(small.textContent.match(/\d+(?:\.\d+)?%/g)||[]).map(x=>Number(x.slice(0,-1)));small.hidden=parts.length>1&&Math.abs(parts.reduce((a,b)=>a+b,0)-rate*100)>.001;}}const cap=section.querySelector('.policy-limit strong');if(cap&&Number.isFinite(state.policy.monthlyChargeLimit))cap.textContent=(state.policy.monthlyChargeLimit/10000).toLocaleString('ko-KR')+'만원';}
  const tab=section.closest('[data-notice-tabs]')?.querySelector('[data-notice-tab]');if(tab)tab.textContent=valid?Number(state.policy.month.slice(-2))+'월 온통대전 혜택':'온통대전 혜택';
 }
}
if(typeof document!=='undefined'){initPolicyDisplay();setInterval(()=>{if(document.visibilityState==='visible')initPolicyDisplay();},1000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')initPolicyDisplay();});}
