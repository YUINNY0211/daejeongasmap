import {validQuote,candidates,lowest,DISTRICTS,FUEL_COLORS,escapeHTML as esc} from './lowest-model.js?v=20270102-membership';
const day=at=>new Date(Date.parse(at)+32400000).toISOString().slice(0,10);
export function cashbackPriceComparison(rows){
 const valid=rows.map(x=>({...x,quote:validQuote(x.quote)})).filter(x=>x.quote),yes=valid.filter(x=>x.station.cashback===true),unknown=valid.filter(x=>x.station.cashback!==true);
 const common=[...new Set(yes.map(x=>day(x.quote.at)))].filter(d=>unknown.some(x=>day(x.quote.at)===d)).sort().at(-1);
 if(!common)return null;const price=group=>Math.min(...group.filter(x=>day(x.quote.at)===common).map(x=>x.quote.price)),confirmed=price(yes),unconfirmed=price(unknown);
 return {day:common,confirmed,unconfirmed,difference:Math.round(confirmed)-Math.round(unconfirmed)};
}

// Shared group calculation: stored station sales prices, never official regional averages.
export function districtComparisons(stations,getQuote,mode='minimum'){
 const rows=candidates(stations,s=>validQuote(getQuote(s)));
 const value=group=>!group.length?null:mode==='average'?group.reduce((sum,x)=>sum+x.quote.price,0)/group.length:lowest(group).price;
 return DISTRICTS.map(region=>{const group=rows.filter(x=>region===DISTRICTS[0]||x.station.district===region),yes=group.filter(x=>x.station.cashback===true),unknown=group.filter(x=>x.station.cashback!==true);return {region,confirmed:value(yes),unconfirmed:value(unknown),confirmedCount:yes.length,unconfirmedCount:unknown.length};});
}
const amount=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ko-KR'):null;
export function regionalTable(rows){
 const price=(n,cheaper)=>n===null?'—':'<span class="regional-price'+(cheaper?' is-cheaper':'')+'">'+amount(n)+'<small>원</small></span>';
 return '<table class="regional-price-table"><thead><tr><th scope="col">지역</th><th scope="col" class="confirmed">캐시백 가능</th><th scope="col" class="unconfirmed">캐시백 미확인</th><th scope="col">가격 차이</th></tr></thead><tbody>'+rows.map(r=>{const a=r.confirmed===null?null:Math.round(r.confirmed),b=r.unconfirmed===null?null:Math.round(r.unconfirmed),gap=a===null||b===null?null:b-a;return '<tr data-region="'+esc(r.region)+'"><th scope="row">'+esc(r.region)+'</th><td data-price-status="yes">'+price(r.confirmed,a!==null&&b!==null&&a<b)+'</td><td data-price-status="unknown">'+price(r.unconfirmed,a!==null&&b!==null&&b<a)+'</td><td class="regional-gap'+(gap===0?' is-zero':gap<0?' is-down':gap>0?' is-up':'')+'">'+(gap===null?'—':(gap===0?'― 0':(gap<0?'▼ ':'▲ ')+amount(Math.abs(gap)))+'<small>원</small>')+'</td></tr>';}).join('')+'</tbody></table>';
}
export function mountDistrictAverages(host,{stations,fuels,getQuote,selection=null}){
 if(!host)return;let fuel=selection?.get()||globalThis.GasPreferences?.read()?.fuel||'B027';
 host.innerHTML='<div class="regional-heading"><h2 id="districtFuelAveragesTitle">대전 구별 평균 유가 비교</h2><span class="regional-basis">캐시백 적용 전</span></div><div class="top5-tabs top5-fuels regional-fuels" role="group" aria-label="구별 평균 유종">'+fuels.map(([code,label])=>'<button type="button" data-regional-fuel="'+code+'" style="--fuel-color:'+FUEL_COLORS[code]+'">'+(code==='B034'?'고급<wbr>휘발유':label)+'</button>').join('')+'</div><div data-regional-table></div>';
 function render(){host.querySelector('[data-regional-table]').innerHTML=regionalTable(districtComparisons(stations,s=>getQuote(s,fuel),'average'));for(const b of host.querySelectorAll('[data-regional-fuel]'))b.setAttribute('aria-pressed',String(b.dataset.regionalFuel===fuel));}
 host.addEventListener('click',e=>{const b=e.target.closest('[data-regional-fuel]');if(b){if(selection)selection.set(b.dataset.regionalFuel);else{fuel=b.dataset.regionalFuel;render();}}});if(selection)selection.subscribe(code=>{fuel=code;render();});window.addEventListener('gasmap:fuel-snapshot',render);window.addEventListener('gasmap:membership-state',render);render();
}

// Presentation only; no price, eligibility or policy mutations.
export function statusPriceGap(confirmed,unconfirmed){
 const valid=n=>Number.isFinite(n)&&n>0;
 if(!valid(confirmed)||!valid(unconfirmed))return '<div class="lowest-price-gap is-muted"><span class="gap-pill">비교 불가</span></div>';
 const gap=Math.abs(Math.round(confirmed)-Math.round(unconfirmed));
 return gap===0?'<div class="lowest-price-gap is-muted"><span class="gap-pill">가격 동일</span></div>':'<div class="lowest-price-gap"><span class="gap-pill"><strong>'+amount(gap)+'</strong><small>원 차이</small></div>';
}

// Reserve the largest real closed variant for this width; explicit details may still grow.
export function createRollHeightLock(host,variants){
 let frame=0,lastWidth=-1;
 const refresh=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const width=host.getBoundingClientRect().width;if(!width)return;const clone=host.cloneNode(true),style=getComputedStyle(host);clone.setAttribute('aria-hidden','true');clone.inert=true;clone.dataset.rollMeasure='true';Object.assign(clone.style,{position:'absolute',left:'-100000px',top:'0',width:width+'px',maxWidth:'none',minWidth:'0',height:'auto',minHeight:'0',maxHeight:'none',boxSizing:'border-box',visibility:'hidden',pointerEvents:'none',font:style.font,letterSpacing:style.letterSpacing,overflow:'visible'});document.body.append(clone);let height=0;const measure=()=>{height=Math.max(height,clone.getBoundingClientRect().height);};try{variants(clone,measure);}finally{clone.remove();}if(height)host.style.minHeight=Math.ceil(height)+'px';});};
 const observer=new ResizeObserver(entries=>{const width=entries[0].contentRect.width;if(width!==lastWidth){lastWidth=width;refresh();}});observer.observe(host);document.fonts?.ready.then(refresh);refresh();return {refresh};
}
