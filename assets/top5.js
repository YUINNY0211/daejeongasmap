import {markerPlan,layout as layoutPriority} from './top5-map-priority.js';
import {selectTop5} from './top5-ranking.js';
// Local preview feature: ranks only the existing identity-checked stored prices.
(()=>{
 'use strict';
 const host=document.getElementById('top5'),bridge=window.GasTop5Bridge,fuel=window.GasMapFuel;
 if(!host||!bridge||!fuel)return;
 const districts=['대전 전체',...bridge.districtOrder];
 const state={district:0,cashback:true,fuel:'B027',playing:true,visible:false,active:false};
 let timer=null,items=[],mapItems=[],start=null,suppressClickUntil=0,overflowCount=0,renderedDistrict=0;
 const pauseIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M8.5 7v10M15.5 7v10"/></svg>';
 const playIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m9 6 9 6-9 6Z"/></svg>';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 host.innerHTML='<div class="top5-heading"><h2 id="top5Title"></h2><button type="button" id="top5Play" aria-label="자동 넘김 일시정지">Ⅱ</button></div><div class="top5-status" role="group" aria-label="TOP 5 캐시백 상태"><button type="button" data-top5-status="yes"><i></i>캐시백 가능</button><button type="button" data-top5-status="unknown"><i></i>캐시백 미확인</button></div><div class="top5-tabs top5-districts" role="group" aria-label="TOP 5 지역">'+districts.map((s,i)=>'<button type="button" data-top5-district="'+i+'">'+s+'</button>').join('')+'</div><div class="top5-tabs top5-fuels" role="group" aria-label="TOP 5 유종">'+fuel.fuels.map(([code,label])=>'<button type="button" data-top5-fuel="'+code+'">'+label+'</button>').join('')+'</div><ol class="top5-list" aria-label="최저가 순위"></ol><p class="top5-empty" hidden>현재 조건에 표시할 유가가 없어요.</p><button type="button" class="top5-map-button" id="top5ShowMap">지도에서 5곳 보기 <span aria-hidden="true">→</span></button>';
 const play=host.querySelector('#top5Play'),list=host.querySelector('.top5-list'),mapButton=host.querySelector('#top5ShowMap');
 function ranked(){const candidates=bridge.stations.filter(s=>s.visible!==false&&(state.cashback?s.cashback===true:s.cashback!==true)&&(state.district===0||s.district===districts[state.district])).map(s=>({station:s,quote:fuel.price(s.id,state.fuel)})).filter(x=>x.quote);return selectTop5(candidates,{allDistricts:state.district===0,districtOrder:districts.slice(1)});}
 function stationRow(x,tied=false){return '<li><button type="button" data-top5-station="'+x.station.id+'"'+(tied?' class="top5-tied-station"':'')+'>'+(tied?'':'<span class="top5-number">'+x.rank+'</span>')+'<strong>'+esc(fuel.name(x.station))+'</strong><small>'+esc(x.station.district)+'</small>'+(tied?'':'<b>'+Math.round(x.quote.price).toLocaleString('ko-KR')+'원</b>')+'<span class="top5-chevron" aria-hidden="true">›</span></button></li>';}
 function rankingHTML(){
  if(state.district!==0)return items.map(x=>stationRow(x)).join('');
  const groups=new Map();for(const x of items){const price=Math.round(x.quote.price);if(!groups.has(price))groups.set(price,[]);groups.get(price).push(x);}
  return [...groups].map(([price,rows])=>rows.length<2?stationRow(rows[0]):'<li class="top5-tie-group"><div class="top5-tie-heading"><strong>공동 '+rows[0].rank+'위</strong><b>'+price.toLocaleString('ko-KR')+'원</b></div><ul>'+rows.map(x=>stationRow(x,true)).join('')+'</ul></li>').join('');
 }
 const more=document.createElement('p');more.className='top5-tie-more';more.hidden=true;list.after(more);
 function schedule(){clearTimeout(timer);timer=null;if(!state.playing||!state.visible||document.visibilityState!=='visible')return;timer=setTimeout(()=>{state.district=(state.district+1)%districts.length;render();schedule();},3000);}
 function updatePlay(){play.innerHTML=state.playing?pauseIcon:playIcon;play.setAttribute('aria-label',state.playing?'자동 넘김 일시정지':'자동 넘김 재생');play.setAttribute('aria-pressed',String(state.playing));}
 function pause(){state.playing=false;updatePlay();schedule();}
 function render(){
  const selection=ranked();items=selection.items;overflowCount=selection.overflowCount;host.querySelector('#top5Title').textContent=districts[state.district]+' · '+fuel.fuels.find(f=>f[0]===state.fuel)[1]+' 최저가 TOP 5';
  updatePlay();
  for(const b of host.querySelectorAll('[data-top5-status]'))b.setAttribute('aria-pressed',String((b.dataset.top5Status==='yes')===state.cashback));
  for(const b of host.querySelectorAll('[data-top5-district]'))b.setAttribute('aria-pressed',String(Number(b.dataset.top5District)===state.district));
  for(const b of host.querySelectorAll('[data-top5-fuel]'))b.setAttribute('aria-pressed',String(b.dataset.top5Fuel===state.fuel));
  host.classList.toggle('top5-unknown',!state.cashback);
  list.innerHTML=rankingHTML();more.hidden=state.district!==0||overflowCount===0;more.textContent=more.hidden?'':'같은 가격 '+overflowCount+'곳 더 있어요';
  host.querySelector('.top5-empty').hidden=items.length>0;mapButton.disabled=!items.length;mapButton.innerHTML='지도에서 '+items.length+'곳 보기 <span aria-hidden="true">→</span>';
  if(renderedDistrict!==state.district&&!matchMedia('(prefers-reduced-motion:reduce)').matches){for(const node of [host.querySelector('#top5Title'),list,more]){for(const animation of node.getAnimations())animation.cancel();node.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:550,easing:'ease'});}}
  renderedDistrict=state.district;
 }
 play.onclick=()=>{if(state.playing)pause();else{state.playing=true;render();schedule();}};
 // Pointerdown stops immediately, except the play button which toggles on click.
 host.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY,id:e.pointerId};if(!e.target.closest('#top5Play'))pause();});
 host.addEventListener('pointerup',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3){suppressClickUntil=Date.now()+350;pause();state.district=(state.district+(dx<0?1:districts.length-1))%districts.length;render();}});
 host.addEventListener('pointercancel',()=>{start=null;});
 host.addEventListener('click',e=>{
  if(Date.now()<suppressClickUntil){e.preventDefault();return;}
  const status=e.target.closest('[data-top5-status]'),district=e.target.closest('[data-top5-district]'),type=e.target.closest('[data-top5-fuel]'),station=e.target.closest('[data-top5-station]');
  if(status||district||type){pause();if(status)state.cashback=status.dataset.top5Status==='yes';if(district)state.district=Number(district.dataset.top5District);if(type)state.fuel=type.dataset.top5Fuel;render();}
  if(station){pause();activate();bridge.select(Number(station.dataset.top5Station));}
 });
 function activate(){state.active=true;mapItems=items.map(x=>({...x,fuel:state.fuel}));bridge.setRankControl(true);fuel.setFuel(state.fuel,{source:'top5'});}
 mapButton.onclick=()=>{pause();activate();bridge.show(mapItems.map(x=>x.station));};
 const observer=new IntersectionObserver(entries=>{state.visible=entries[0].isIntersecting;schedule();},{threshold:0.15});observer.observe(host);
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('gasmap:fuel-snapshot',()=>{render();if(state.active){mapItems=items.map(x=>({...x,fuel:state.fuel}));bridge.redraw();}});
 window.addEventListener('gasmap:fuel-selection',event=>{
  if(!state.active||event.detail.source!=='map')return;
  mapItems=[];state.fuel=event.detail.fuel;render();
  mapItems=items.map(x=>({...x,fuel:state.fuel}));
  const selected=window.GasMap?.getSelectedStation();
  if(selected&&!mapItems.some(x=>x.station.id===selected.id))bridge.clearRankSelection({keepView:true});
 });
 // Capture runs before the existing calculator handlers. Preserve its selected
 // station when opening the sheet; a new map-pick ends the selection exception.
 window.addEventListener('gasmap:calculator-will-open',()=>window.GasTop5?.stop({keepSelection:true}),true);
 window.addEventListener('gasmap:calculator-open',()=>window.GasTop5?.stop({keepSelection:true}),true);
 window.addEventListener('gasmap:calculator-pick-station',()=>window.GasTop5?.stop(),true);
 window.GasTop5={
  rows:()=>mapItems.map(x=>x.station),
  markerPlan(stations,zoom,selectedId,project,viewport){return state.active?markerPlan(stations,mapItems,selectedId,fuel,zoom,project,viewport):null;},
  layout(map,host){if(state.active)layoutPriority(map,host,mapItems);},
  stop({keepSelection=false}={}){state.active=false;mapItems=[];bridge.setRankControl(false);if(!keepSelection)bridge.clearRankSelection();bridge.redraw();},
  // Decoration receives the existing priceModes decision; no zoom threshold is changed.
  decorate(s,base,priced){const x=mapItems.find(x=>x.station.id===s.id),quote=x&&x.fuel===fuel.fuel?fuel.price(s.id,x.fuel):null;if(!state.active||!x||!quote)return base;
   let html=base.replace('class="pin ','data-top5-station-id="'+s.id+'" data-top5-rank="'+x.rank+'" class="pin top5-ranked ');
   // Every valid ranked fuel uses the same known-price typography.
   if(priced&&Number.isFinite(quote.price))html=html.replace(' price-unknown ',' ');
   if(priced){html=html.replace('class="price-bubble">','class="price-bubble"><span class="top5-corner">'+x.rank+'</span>');}
   else html=html.replace('<i></i>','<i></i><span class="top5-pin-number">'+x.rank+'</span>');
   // Use only a current quote for the map's synchronized ranking fuel.
   if(priced)html=html.replace(/(<span class="pin-price">)[\s\S]*?(<\/span>)/,'$1'+Math.round(quote.price).toLocaleString('ko-KR')+'$2');
   return html;
  },
  snapshot:()=>({district:districts[state.district],cashback:state.cashback,fuel:state.fuel,playing:state.playing,visible:state.visible,active:state.active,overflowCount,items:items.map(x=>({id:x.station.id,rank:x.rank,price:Math.round(x.quote.price)})),mapItems:mapItems.map(x=>({id:x.station.id,rank:x.rank}))})
 };
 render();schedule();
})();
