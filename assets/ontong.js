import {benefitView,comparisonCalculator,examplePrices as ex} from './ontong-model.js?v=20270101-navi-metrics';
import {icons,stationPhoneIcon} from './site-icons.js';
const root=document.querySelector('#ontongContent'),money=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ko-KR'):'—',rate=n=>Number.isFinite(n)?Math.round(n*100)+'%':'—';
let selectedType='general',amount=50000;
const set=(key,text)=>{const node=root.querySelector('[data-ontong="'+key+'"]');if(node)node.textContent=text;};
function render(){const v=benefitView(undefined,selectedType),p=v.policy,month=p?.month?.split('-').map(Number),comparison=comparisonCalculator(amount,selectedType);
 set('title',month?month[1]+'월 온통대전 혜택':'현재 온통대전 혜택');set('limit',v.limit===null?'—':money(v.limit/10000)+'만원');set('general',rate(v.general));set('welfare',rate(v.welfare));set('general-max',money(v.generalMax)+'원');set('welfare-max',money(v.welfareMax)+'원');
 set('period',p?p.start.slice(5).replace('-','.')+' ~ '+p.end.slice(5).replace('-','.')+' · 예산 소진 시 조기 종료':'공식 정책 확인 후 안내합니다.');set('status',v.active?'':v.state==='suspended'?'현재 캐시백 혜택이 중단되어 적용 계산을 표시하지 않습니다.':'현재 적용 정책을 확인 중입니다.');root.querySelector('[data-ontong="status"]').hidden=v.active;
 const link=root.querySelector('[data-policy-detail]');link.href=p?.detailUrl||'/notice/';link.textContent=(month?month[1]+'월 ':'')+'온통대전 정책 자세히 보기 →';
 for(const button of root.querySelectorAll('[data-benefit-type]')){const selected=button.dataset.benefitType===selectedType;button.setAttribute('aria-pressed',String(selected));button.textContent=(button.dataset.benefitType==='general'?'일반시민 ':'복지대상 ')+rate(button.dataset.benefitType==='general'?v.general:v.welfare);button.disabled=!v.active;}
 set('table-rate','캐시백 '+rate(v.rate));root.querySelector('[data-benefit-rows]').innerHTML=v.rows.map(r=>'<tr'+(r.amount===50000?' data-highlight':'')+'><td>'+money(r.amount)+'원</td><td>'+money(r.cashback)+'원</td><td>'+money(r.cost)+'원</td></tr>').join('');
 set('litre-discount',v.active?money(v.litreDiscount)+'원/L':v.state==='suspended'?'캐시백 중단':'혜택 확인 중');set('comparison-amount',money(amount)+'원 주유 기준 비교 예시');set('without-cost',money(comparison.without.effectiveCost)+'원');
 set('applied-label',comparison.eligible?'캐시백 적용':'캐시백 적용 조건 확인');set('comparison-reward',comparison.eligible?money(comparison.withCashback.cashback)+'원':'—');set('comparison-cost',comparison.eligible?money(comparison.withCashback.effectiveCost)+'원':'—');set('effective',comparison.eligible?money(comparison.effective)+'원':'—');
 set('compare-caption','기름값은 '+money(ex.with-ex.without)+'원 더 '+(comparison.delta!==null&&comparison.delta<0?'비싸지만':'비쌉니다'));set('compare-effect',comparison.delta===null?'적용 조건을 확인해 주세요':comparison.delta===0?'리터당 체감가 동일':'체감가 약 '+money(Math.abs(comparison.delta))+'원/L '+(comparison.delta<0?'저렴':'높음'));
 const calculatorLink=root.querySelector('[data-open-shared-calculator]'),params=new URLSearchParams({open:'calculator',cashbackType:selectedType});if(Number.isSafeInteger(amount)&&amount>=0)params.set('amount',String(amount));calculatorLink.href='/?'+params+'#fuelCalculator';
 root.querySelector('.ontong-compare-box.applied').classList.toggle('benefit-active',comparison.eligible);
}
if(root){root.querySelector('[data-calc-icon]').innerHTML=icons.calc;const source=window.GasFAQData;root.querySelector('[data-card-comparison]').innerHTML=source.cardIntroduction+source.cardComparison+source.paymentRule;root.querySelector('.ontong-official a[href^="tel:"]').innerHTML='고객센터 '+stationPhoneIcon+' 1661-9645 →';
 root.querySelector('[data-payment-rule]').closest('section').remove();
 root.addEventListener('click',event=>{const button=event.target.closest('[data-benefit-type]');if(button&&!button.disabled){selectedType=button.dataset.benefitType;render();}});
 const input=root.querySelector('[data-ontong-amount]');input.addEventListener('input',()=>{const text=input.value.replaceAll(',','');amount=/^\d+$/.test(text)?Number(text):null;render();});input.addEventListener('blur',()=>{if(Number.isFinite(amount))input.value=money(amount);});
 render();setInterval(()=>{if(!document.hidden)render();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
}
