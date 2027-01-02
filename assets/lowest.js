import {districtComparisons,regionalTable,createRollHeightLock,statusPriceGap} from './top5-comparison.js?v=20270102-membership';
import {pauseIcon,playIcon} from './playback-icons.js';
import {FUELS,money,updateBadge,exact} from './fuel-trend-model.js';
import {currentPolicy} from './cashback-policy.js?v=20270101-navi-metrics';
import {stations} from './lowest-stations-data.js?v=20270102-membership';
import {FUEL_COLORS,DISTRICTS,validQuote,storedQuote,candidates,lowest,previewBenefits,stationURL,stationDong,escapeHTML as esc} from './lowest-model.js?v=20270102-membership';
const $=id=>document.getElementById(id),getQuote=(s,f)=>storedQuote(snapshot,s,f),state={fuel:globalThis.GasPreferences?.read()?.fuel||'B027',cashback:true,roll:Math.max(0,FUELS.findIndex(x=>x[0]===(globalThis.GasPreferences?.read()?.fuel||'B027'))),playing:!matchMedia('(prefers-reduced-motion:reduce)').matches,visible:true};
let snapshot=null,timer=null,previousRoll=0,rollHeight=null;
const mapIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
function diff(price,average){if(!Number.isFinite(price)||!average)return '<span class="lowest-muted">대전 평균 미확인</span>';const d=Math.round(price)-Math.round(average.price);return '<span class="lowest-diff '+(d<-.5?'lower':d>.5?'higher':'equal')+'">'+(Math.abs(d)<.5?'평균과 동일':'평균 대비 '+(d<0?'▼':'▲')+money(Math.abs(d))+'원')+'</span>';}
function stationRow(s,fuel){const dong=stationDong(s);return '<li><a class="lowest-station-link" href="'+stationURL(s,fuel)+'" data-press-feedback="scale"><i class="lowest-status-dot '+(s.cashback===true?'':'unknown')+'" aria-label="'+(s.cashback===true?'캐시백 가능':'캐시백 미확인')+'"></i><span class="station-name">'+esc(s.name)+'</span><span class="station-dong">'+esc(dong)+'</span>'+mapIcon+'</a></li>';}
function stationList(result,fuel,limit=3){const rows=result.stations;if(!rows.length)return '<div class="lowest-stations"><p class="lowest-muted">현재 조건에 저장된 유가가 없어요.</p></div>';return '<div class="lowest-stations">'+(rows.length>1?'<p class="lowest-ties">공동 1위 · '+rows.length+'곳</p>':'')+'<ul class="lowest-station-list">'+rows.slice(0,limit).map(s=>stationRow(s,fuel)).join('')+'</ul>'+(rows.length>limit?'<details class="lowest-more"><summary>공동 1위 '+(rows.length-limit)+'곳 더 보기</summary><ul class="lowest-station-list">'+rows.slice(limit).map(s=>stationRow(s,fuel)).join('')+'</ul></details>':'')+'</div>';}
function rollView(index){const [code,label]=FUELS[index],rows=candidates(stations,s=>getQuote(s,code)),result=lowest(rows),yes=lowest(rows.filter(x=>x.station.cashback===true)),unknown=lowest(rows.filter(x=>x.station.cashback!==true)),average=validQuote(snapshot?.averages?.daejeon?.[code]),policy=currentPolicy(),cash=previewBenefits(yes.price,average?.price,policy,true),effective=policy.state==='active'&&yes.price!==null&&cash.effectivePrice!==null;
 const price=(n,unit='원')=>money(n)+(n===null?'':'<small>'+unit+'</small>');
 const html='<div class="lowest-summary"><h3>'+label+'</h3><div class="lowest-roll-price">'+price(result.price,'원/L')+'</div><div class="lowest-average-line">대전 평균 '+money(average?.price)+'원 '+diff(result.price,average)+'</div></div><div class="lowest-state-prices"><div data-roll-status="yes"><p>캐시백 가능 최저가</p><strong class="lowest-group-price'+(yes.price!==null&&unknown.price!==null&&Math.round(yes.price)<Math.round(unknown.price)?' lower-sale':'')+'">'+price(yes.price)+'</strong><div class="lowest-state-effective">'+(effective?money(cash.rate*100)+'% 적용 '+money(cash.effectivePrice)+'원/L':'')+'</div></div><div data-roll-status="unknown"><p>캐시백 미확인 최저가</p><strong class="lowest-group-price'+(yes.price!==null&&unknown.price!==null&&Math.round(unknown.price)<Math.round(yes.price)?' lower-sale':'')+'">'+price(unknown.price)+'</strong><div class="lowest-state-effective" aria-hidden="true"></div></div></div>'+statusPriceGap(yes.price,unknown.price)+'<div class="lowest-status-stations" data-roll-stations="yes">'+stationList(yes,code,1)+'</div><div class="lowest-status-stations" data-roll-stations="unknown">'+stationList(unknown,code,1)+'</div>';
 return {code,html,result,rows};
}
function renderRoll(){const {code,html,result,rows}=rollView(state.roll),host=$('lowestRoll');host.style.setProperty('--fuel-color',FUEL_COLORS[code]);host.innerHTML=html;
 if(previousRoll!==state.roll&&!matchMedia('(prefers-reduced-motion:reduce)').matches){host.animate([{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:550,easing:'ease'});}previousRoll=state.roll;
 updateBadge($('lowestUpdated'),result.at?{at:result.at,state:rows.some(x=>x.quote.state==='failed')?'failed':'observed'}:null);
 for(const btn of $('lowestRollTabs').children)btn.setAttribute('aria-pressed',String(Number(btn.dataset.rollFuel)===state.roll));
 $('lowestPlay').innerHTML=state.playing?pauseIcon:playIcon;$('lowestPlay').setAttribute('aria-pressed',String(state.playing));$('lowestPlay').setAttribute('aria-label',state.playing?'자동 넘김 일시정지':'자동 넘김 재생');
}
function renderLower(){const f=state.fuel,label=FUELS.find(x=>x[0]===f)[1],all=candidates(stations,s=>getQuote(s,f),{cashback:state.cashback}),average=validQuote(snapshot?.averages?.daejeon?.[f]),condition=state.cashback?'캐시백 가능':'캐시백 미확인';
 $('lowestDistrictPanel').classList.toggle('top5-unknown',!state.cashback);for(const b of $('lowestDistrictStatus').querySelectorAll('[data-top5-status]'))b.setAttribute('aria-pressed',String((b.dataset.top5Status==='yes')===state.cashback));for(const b of $('lowestFuels').children)b.setAttribute('aria-pressed',String(b.dataset.top5Fuel===f));
 $('lowestComparison').innerHTML=regionalTable(districtComparisons(stations,s=>getQuote(s,f),'minimum'));
 $('lowestDistrictCondition').textContent=label+' 기준 · 지역별 최저가 1위 · '+condition;
 $('lowestDistricts').style.setProperty('--selected-fuel-color',FUEL_COLORS[f]);
 $('lowestDistricts').innerHTML=DISTRICTS.map(d=>{const result=lowest(all.filter(x=>d===DISTRICTS[0]||x.station.district===d));return '<article class="lowest-district-card" data-region="'+d+'"><header><h3>'+d+'</h3><div class="lowest-district-price">'+money(result.price)+(result.price===null?'':'<small>원</small>')+'</div>'+diff(result.price,average)+'</header>'+stationList(result,f)+'</article>';}).join('');
 const ats=all.map(x=>x.quote.at).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b));$('lowestPriceTimes').textContent=(ats.length?'주유소 유가 기준: '+exact(ats[0])+(ats[0]!==ats.at(-1)?' ~ '+exact(ats.at(-1)):'')+' KST. ':'')+(average?'대전 평균 기준: '+exact(average.at)+' KST.':'');
}
function schedule(){clearTimeout(timer);timer=null;if(state.playing&&state.visible&&document.visibilityState==='visible'&&!$('lowestRoll').matches(':focus-within')&&!$('lowestRoll').querySelector('details[open]'))timer=setTimeout(()=>{state.roll=(state.roll+1)%FUELS.length;renderRoll();schedule();},3000);}
$('lowestRollTabs').innerHTML=FUELS.map(([code,label],i)=>'<button type="button" data-roll-fuel="'+i+'" aria-label="상단 '+label+' 최저가" aria-pressed="'+(i===0)+'"></button>').join('');
$('lowestFuels').innerHTML=FUELS.map(([code,label])=>'<button type="button" data-top5-fuel="'+code+'" style="--fuel-color:'+FUEL_COLORS[code]+'" aria-pressed="'+(code===state.fuel)+'">'+(code==='B034'?'고급<wbr>휘발유':label)+'</button>').join('');
$('lowestPlay').onclick=()=>{state.playing=!state.playing;renderRoll();schedule();};$('lowestRollTabs').onclick=e=>{const b=e.target.closest('[data-roll-fuel]');if(b){state.playing=false;state.roll=Number(b.dataset.rollFuel);renderRoll();schedule();}};
$('lowestFilters').onclick=e=>{const fuel=e.target.closest('[data-top5-fuel]');if(fuel){state.fuel=fuel.dataset.top5Fuel;renderLower();}};
$('lowestDistrictStatus').onclick=e=>{const status=e.target.closest('[data-top5-status]');if(status){state.cashback=status.dataset.top5Status==='yes';renderLower();}};
$('lowestRoll').addEventListener('toggle',schedule,true);$('lowestRoll').addEventListener('focusin',()=>{clearTimeout(timer);});$('lowestRoll').addEventListener('focusout',schedule);
new IntersectionObserver(entries=>{state.visible=entries[0].isIntersecting;schedule();},{threshold:.15}).observe($('lowestRoll'));document.addEventListener('visibilitychange',schedule);
window.GasFuelPrices={update(next){if(next?.version!==1)return;snapshot=next;renderRoll();renderLower();rollHeight?.refresh();schedule();}};
renderRoll();renderLower();rollHeight=createRollHeightLock($('lowestRoll'),(clone,measure)=>{for(let i=0;i<FUELS.length;i++){clone.innerHTML=rollView(i).html;measure();}});schedule();
// Reuse the existing cached stored-price reader and its visibility/5-minute policy.
import('./fuel-prices.js');
setInterval(()=>{if(document.visibilityState==='visible'&&snapshot){const code=FUELS[state.roll][0],r=lowest(candidates(stations,s=>getQuote(s,code)));updateBadge($('lowestUpdated'),r.at?{at:r.at}:null);}},60000);

window.addEventListener('gasmap:membership-state',()=>{renderRoll();renderLower();rollHeight?.refresh();});
