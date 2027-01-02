import {updateRecords} from './update-records.js?v=20270102-final-release';
import {renderUpdateRecords} from './update-views.js?v=20270102-membership';
(() => {
const bodies={"cashback":"<section class=\"guide-slides\" aria-label=\"캐시백 확인 방법 슬라이드\" tabindex=\"0\"><div class=\"guide-track\"><section class=\"guide-slide\" aria-label=\"1단계\"><h2>나의캐시 메뉴 열기</h2><a class=\"guide-image-link\" href=\"/assets/cashback-step-1.png\" target=\"_blank\" rel=\"noopener\" aria-label=\"1단계 이미지 확대\"><img class=\"guide-image\" src=\"/assets/cashback-step-1.png\" alt=\"온통대전 앱 메인 화면에서 나의캐시를 선택하는 위치\"></a><p>온통대전 앱을 실행한 뒤 나의캐시 메뉴를 선택합니다. 나의캐시에서는 충전 잔액과 캐시백 적립금 등 이용 중인 잔액 정보를 확인할 수 있습니다.</p></section><section class=\"guide-slide\" aria-label=\"2단계\"><h2>이용내역 선택하기</h2><a class=\"guide-image-link\" href=\"/assets/cashback-step-2.png\" target=\"_blank\" rel=\"noopener\" aria-label=\"2단계 이미지 확대\"><img class=\"guide-image\" src=\"/assets/cashback-step-2.png\" alt=\"나의캐시 펼침 화면 하단의 이용내역 메뉴 위치\"></a><p>나의캐시 화면에서 이용내역을 선택합니다. 이곳에서 온통대전으로 결제한 내역과 캐시백 적립 내역을 확인할 수 있습니다.</p></section><section class=\"guide-slide\" aria-label=\"3단계\"><h2>사용내역에서 결제 확인하기</h2><a class=\"guide-image-link\" href=\"/assets/cashback-step-3.png\" target=\"_blank\" rel=\"noopener\" aria-label=\"3단계 이미지 확대\"><img class=\"guide-image\" src=\"/assets/cashback-step-3.png\" alt=\"이용내역 화면의 사용내역 탭과 결제 내역\"></a><p>사용내역 탭에서는 온통대전으로 결제한 기록을 확인할 수 있습니다. 주유소 방문 후 해당 결제가 정상적으로 기록되었는지 먼저 확인해 보세요.</p></section><section class=\"guide-slide\" aria-label=\"4단계\"><h2>캐시백 탭에서 적립 금액 확인하기</h2><a class=\"guide-image-link\" href=\"/assets/cashback-step-4.png\" target=\"_blank\" rel=\"noopener\" aria-label=\"4단계 이미지 확대\"><img class=\"guide-image\" src=\"/assets/cashback-step-4.png\" alt=\"이용내역 화면의 캐시백 탭과 실제 적립 금액\"></a><p>캐시백 탭에서는 결제 후 실제로 적립된 캐시백 내역과 금액을 확인할 수 있습니다.</p><p>결제 내역이 표시되는 것과 캐시백이 실제 적립되는 것은 서로 다르므로 두 항목을 구분해서 확인하는 것이 중요합니다.</p></section></div></section><div class=\"slide-controls\"><button type=\"button\" id=\"guidePrevious\">이전</button><span id=\"guideCounter\" aria-live=\"polite\">1 / 4</span><button type=\"button\" id=\"guideNext\">다음</button></div><nav class=\"guide-dots\" aria-label=\"슬라이드 선택\"><button type=\"button\" aria-label=\"1번 슬라이드\"></button><button type=\"button\" aria-label=\"2번 슬라이드\"></button><button type=\"button\" aria-label=\"3번 슬라이드\"></button><button type=\"button\" aria-label=\"4번 슬라이드\"></button></nav><p class=\"example-note\">이미지에 표시된 날짜와 금액은 앱 사용 방법을 설명하는 예시이며, 현재 혜택이나 개별 결제의 캐시백 지급을 의미하지 않습니다.</p>"};
const modal=document.getElementById('modal');
const content=document.getElementById('modalContent');
const title=document.getElementById('modalTitle');
let opener,observer;
function cleanup(){
  observer?.disconnect();observer=null;
  delete modal.dataset.resource;
  content.classList.remove('cashback-guide');
}
function close(){
  modal.hidden=true;
  cleanup();
  opener?.focus({preventScroll:true});
}
new MutationObserver(()=>{if(modal.hidden&&modal.dataset.resource)close();}).observe(modal,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('click',e=>{
  const entry=e.target.closest('[data-page="updates"],a.cashback-entry');
  if(!entry)return;if(entry.matches('a.cashback-entry')&&new URL(entry.href).pathname==='/ontong/')return;
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();e.stopImmediatePropagation();cleanup();
  opener=entry;
  const key=entry.matches('.cashback-entry')?'cashback':'updates';
  window.GasMetrics?.record('overview_popup',key==='cashback'?'cashback-guide':'updates');
  modal.dataset.resource=key;
  const icon=entry.querySelector('.home-menu-icon').cloneNode(true);
  title.replaceChildren(icon,document.createTextNode(key==='cashback'?'온통대전 캐시백 확인 방법':'업데이트 내역'));
  content.innerHTML=key==='updates'?renderUpdateRecords(updateRecords,'popup'):bodies[key];
  if(key==='updates')initUpdateAccordion();
  if(key==='cashback'){content.classList.add('cashback-guide');content.insertAdjacentHTML('beforeend',"<p class=\"detail membership-checked\">온통대전 가맹현황 최종 확인일: 2027.01.02 · 캐시백 가능 75곳 / 미확인 143곳</p>");}
  else content.classList.remove('cashback-guide');
  const link=document.createElement('a');
  link.href=key==='cashback'?'/cashback-guide/':'/updates/';
  link.textContent='전체 안내 페이지 보기';link.className='resource-page-link';content.append(link);
  modal.hidden=false;
  modal.querySelector('.modal-inner').scrollTop=0;
  document.getElementById('modalClose').focus({preventScroll:true});
  if(key==='cashback')initSlides();
},true);
// Clear resource-specific classes before any of the original menus opens.
document.addEventListener('click',e=>{
  if(e.target.closest('[data-page]:not([data-page="updates"])')){cleanup();content.classList.remove('cashback-guide');}
},true);
document.addEventListener('keydown',e=>{
  if(!modal.hidden&&modal.dataset.resource&&e.key==='Escape'){e.preventDefault();close();}
});
function initUpdateAccordion(){
  content.querySelectorAll('.update-record').forEach((record,index)=>{
    const item=document.createElement('details'),heading=record.querySelector('.update-heading'),summary=document.createElement('summary');
    item.className=record.className+' faq-item update-accordion';item.name='overview-updates';item.dataset.updateDate=record.dataset.updateDate;item.open=index===0;
    const originalTitle=heading.querySelector('h2'),title=document.createElement('span'),date=heading.querySelector('time');
    title.textContent=originalTitle.textContent;title.id=originalTitle.id;title.style.flex='1';title.style.minWidth='0';
    date.style.cssText='white-space:nowrap;font-size:12px;font-weight:400';summary.append(title,date);item.append(summary);
    const body=record.querySelector('.update-services');if(body){body.classList.add('faq-answer');item.append(body);}record.replaceWith(item);
  });
}
function initSlides(){
  const track=content.querySelector('.guide-track');
  const slides=[...content.querySelectorAll('.guide-slide')];
  const dots=[...content.querySelectorAll('.guide-dots button')];
  const previous=content.querySelector('#guidePrevious'),next=content.querySelector('#guideNext');
  let index=0,start;
  function show(value){
    index=Math.max(0,Math.min(slides.length-1,value));
    track.style.transform=`translateX(-${index*100}%)`;
    slides.forEach((slide,i)=>{slide.setAttribute('aria-current',String(i===index));slide.inert=i!==index;});
    dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===index)));
    previous.disabled=index===0;next.textContent=index===slides.length-1?'닫기':'다음';
    content.querySelector('#guideCounter').textContent=`${index+1} / ${slides.length}`;
    track.style.height=`${slides[index].scrollHeight}px`;
  }
  previous.onclick=()=>show(index-1);
  next.onclick=()=>index===slides.length-1?close():show(index+1);
  dots.forEach((dot,i)=>dot.onclick=()=>show(i));
  track.addEventListener('touchstart',e=>{start=e.changedTouches[0];},{passive:true});
  track.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))show(index+(dx<0?1:-1));start=null;
  },{passive:true});
  content.querySelector('.guide-slides').onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));}
  };
  observer=new ResizeObserver(()=>show(index));observer.observe(content.querySelector('.guide-slides'));
  content.querySelectorAll('img').forEach(img=>img.onload=()=>show(index));
  show(0);
}

})();
