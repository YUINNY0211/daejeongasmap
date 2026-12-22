// Display-only controls. Values stay in this closure; no location, storage or network access.
window.createNearbyEconomyControls=function(card,onChange){
 let amount=50000,efficiency=12;const footer=document.createElement('div');footer.className='nearby-economy-controls';footer.hidden=true;footer.innerHTML='<div class="nearby-economy-values"><label><span>금액</span><button type="button" data-economy-amount aria-label="주유 금액 선택" aria-expanded="false"></button></label><label><span>연비</span><button type="button" data-economy-efficiency aria-label="연비 선택" aria-expanded="false"></button></label></div><small>조회 후보 최대 총비용 대비 절약액<br>편도 이동 연료비 포함 · 캐시백 제외</small>';
 card.querySelector('.nearby-actions').before(footer);const wheels=[];
 function paint(){footer.querySelector('[data-economy-amount]').textContent=amount/10000+'만원 ▾';footer.querySelector('[data-economy-efficiency]').textContent=efficiency+'km/L ▾';}
 function close(){for(const w of wheels)w.close();}
 function picker(button,key,values,format){const pane=document.createElement('div');pane.className='nearby-economy-wheel';pane.id='nearby-'+key+'-picker';pane.tabIndex=0;pane.hidden=true;pane.setAttribute('role','listbox');pane.setAttribute('aria-label',key==='amount'?'주유 금액':'연비');button.setAttribute('aria-controls',pane.id);button.setAttribute('aria-haspopup','listbox');document.body.append(pane);let timer;
  const get=()=>key==='amount'?amount:efficiency,set=value=>{if(value===get())return;if(key==='amount')amount=value;else efficiency=value;paint();highlight();onChange();};
  const choices=values.map(value=>{const b=document.createElement('button');b.type='button';b.textContent=format(value);b.setAttribute('role','option');b.dataset.economyValue=value;b.onclick=()=>{set(value);shut();};pane.append(b);return b;});
  function highlight(){choices.forEach((b,i)=>b.setAttribute('aria-selected',String(values[i]===get())));}
  function shut(){clearTimeout(timer);pane.hidden=true;button.setAttribute('aria-expanded','false');}
  button.onclick=()=>{const opening=pane.hidden;close();if(!opening)return;const r=button.getBoundingClientRect();pane.style.width=Math.max(54,r.width)+'px';pane.style.left=Math.max(6,Math.min(innerWidth-Math.max(54,r.width)-6,r.left))+'px';pane.style.bottom=innerHeight-r.top+4+'px';pane.hidden=false;button.setAttribute('aria-expanded','true');highlight();pane.scrollTop=values.indexOf(get())*32;pane.focus({preventScroll:true});};
  pane.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(pane.hidden)return;const i=Math.max(0,Math.min(values.length-1,Math.round(pane.scrollTop/32)));set(values[i]);},130);},{passive:true});
  pane.addEventListener('keydown',e=>{if(e.key==='Escape'){shut();button.focus();}else if(['ArrowUp','ArrowDown','Home','End','Enter'].includes(e.key)){e.preventDefault();if(e.key==='Enter'){shut();button.focus();return;}const i=e.key==='Home'?0:e.key==='End'?values.length-1:Math.max(0,Math.min(values.length-1,values.indexOf(get())+(e.key==='ArrowUp'?-1:1)));set(values[i]);pane.scrollTop=i*32;}});
  const api={close:shut,button,pane};wheels.push(api);return api;
 }
 picker(footer.querySelector('[data-economy-amount]'),'amount',window.GasPreferences?.amounts||Array.from({length:10},(_,i)=>(i+1)*10000),v=>v/10000+'만원');picker(footer.querySelector('[data-economy-efficiency]'),'efficiency',window.GasPreferences?.efficiencies||Array.from({length:21},(_,i)=>i+5),v=>v+'km/L');
 document.addEventListener('pointerdown',e=>{for(const w of wheels)if(!w.button.contains(e.target)&&!w.pane.contains(e.target))w.close();});window.addEventListener('resize',close);window.addEventListener('pagehide',close);card.querySelector('#nearbyRows').addEventListener('click',close);
 new MutationObserver(()=>{if(card.hidden||card.classList.contains('is-collapsed'))close();}).observe(card,{attributes:true,attributeFilter:['hidden','class']});
 paint();return {values:()=>({amount,efficiency}),close,show(value){footer.hidden=!value;card.classList.toggle('nearby-economy',value);if(!value)close();},reset(values){amount=values?.amount||50000;efficiency=values?.efficiency||12;paint();close();}};
};
