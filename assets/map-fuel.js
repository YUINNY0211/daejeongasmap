// Stored data only. No network or station mutations.
(()=>{
 const fuels=[['B027','휘발유'],['D047','경유'],['B034','고급휘발유'],['K015','LPG'],['C004','등유']];
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const brands={'HD현대오일뱅크':['HD','#0075b9'],'GS칼텍스':['GS','#007e83'],'SK에너지':['SK','#e12427'],'S-OIL':['S-OIL','#07853f'],'NH-OIL':['NH','#1171ab'],'알뜰주유소':['알뜰','#e07118'],'알뜰(ex)':['알뜰','#e07118']};
 const pump='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 22V3h10v19M2 22h14M4 10h10m0-5 5 4v9c0 3-3 3-3 0v-5h-2"/></svg>';
 const valid=e=>{const at=e?.lastSuccessAt||e?.collectedAt;return e&&['observed','ok','stale','failed'].includes(e.state)&&Number.isFinite(e.price)&&e.price>0&&Number.isFinite(Date.parse(at||''))?{...e,at}:null;};
 // Reused by projected placement and the rendered-DOM correction.
 function placePrice(p,accepted,viewport,allowShift){
    const width=98,height=44,clear=q=>!accepted.some(o=>Math.abs(o.x-q.x)<width&&Math.abs(o.y-q.y)<height);
    const bounded=viewport?.width>=width&&viewport?.height>=48&&p.x>=0&&p.x<=viewport.width&&p.y>=0&&p.y<=viewport.height;
    const inside=q=>!bounded||(q.x>=49&&q.x<=viewport.width-49&&q.y>=44&&q.y<=viewport.height-4);
    let placed=bounded?{x:Math.max(49,Math.min(viewport.width-49,p.x)),y:Math.max(44,Math.min(viewport.height-4,p.y))}:p;
    if(!clear(placed)){
     if(!allowShift)return null;
     const candidates=[];
     for(const o of accepted)candidates.push({x:o.x-width,y:placed.y},{x:o.x+width,y:placed.y},{x:placed.x,y:o.y-height},{x:placed.x,y:o.y+height});
     const nearby=[...accepted].sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,4);
     for(const a of nearby)for(const b of nearby)for(const dx of [-width,width])for(const dy of [-height,height])candidates.push({x:a.x+dx,y:b.y+dy});
     candidates.sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
     placed=candidates.find(q=>inside(q)&&clear(q))||candidates.find(clear);
     if(!placed)placed={x:p.x,y:Math.max(...accepted.map(o=>o.y))+height};
    }
  return placed;
 }
 // Ordinary map only. Quote order decides who keeps a shared screen slot;
 // a station that loses its price slot is still rendered by standardIcon.
 function ordinaryMap(){return !window.GasTop5?.snapshot?.()?.active&&!window.GasNearby?.active;}
 function ordinaryDefaultMap(){return api.filterFuel===null&&!window.GasTop5?.snapshot?.()?.active;}
 function cheapestPriceModes(stations,zoom,project,viewport){
  const accepted=[],modes=new Set(),offsets=new Map();Object.defineProperty(modes,'offsets',{value:offsets});
  const home=ordinaryMap()&&!document.body.classList.contains('map-fullscreen')&&!window.GasCalculatorPick?.active;
  // Default mobile home only: reuse the same cheap, dispersed, collision-safe slots at SDK 11.
  const mobileHomeOverview=home&&api.filterFuel===null&&zoom===11&&matchMedia('(max-width:767px)').matches;
  if(!api.enabled||(!mobileHomeOverview&&zoom<(ordinaryMap()?12:13)))return modes;
  const homeDistricts=new Set(),homeCells=new Set(),diverse=new Set(stations.map(s=>s.district)).size>1;
  const size=256*2**zoom;
  // Use screen positions for price selection even while the SDK overlay pane
  // retains a translated local origin after panning. This changes no map view.
  const map=window.GasTop5Bridge?.getMap?.(),center=map?.getCenter?.(),cp=center&&project?.({lat:center.lat(),lng:center.lng()});
  const origin=viewport&&Number.isFinite(cp?.x)&&Number.isFinite(cp?.y)?{x:cp.x-viewport.width/2,y:cp.y-viewport.height/2}:{x:0,y:0};
  const defaultMap=ordinaryDefaultMap();
  // Keep the existing gasoline ordering in default mode. An LPG fallback is
  // display-only and never outranks gasoline because of a lower numeric price.
  const ordered=stations.map((station,index)=>({station,index,quote:api.price(station.id,defaultMap?'B027':api.fuel),display:api.mapDisplay(station)})).sort((a,b)=>(a.quote?.price??Infinity)-(b.quote?.price??Infinity)||(a.quote&&b.quote?Number(b.station.cashback===true)-Number(a.station.cashback===true):0)||a.index-b.index);
  const screenPoint=s=>{const point=project?.(s),sin=Math.sin(s.lat*Math.PI/180);return Number.isFinite(point?.x)&&Number.isFinite(point?.y)?{x:point.x-origin.x,y:point.y-origin.y}:{x:(s.lng+180)/360*size,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size};};
  for(const {station:s,quote,display}of ordered){
   if(s.lat==null||s.lng==null||(defaultMap?!display.quote:zoom<14&&!quote))continue;
   const sin=Math.sin(s.lat*Math.PI/180),p=screenPoint(s);
   if(viewport&&(p.x<0||p.x>viewport.width||p.y<0||p.y>viewport.height))continue;
   // At the existing wide-view levels, keep the cheaper visible quote in
   // each nearby screen-sized area. Anchor the areas to world pixels, so a
   // pan or a different PC/mobile viewport does not move their boundaries.
   // Equal quotes keep the existing collision rule; detailed views keep prices.
   const worldX=(s.lng+180)/360*size,worldY=(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size;
   const neighborhood=Math.floor(worldX/224)+':'+Math.floor(worldY/128);
   if(zoom<16&&quote&&accepted.some(o=>o.neighborhood===neighborhood&&o.price<quote.price&&Math.hypot(o.x-p.x,o.y-p.y)<140))continue;
   let placed=placePrice(p,accepted,viewport,false);
   // A cheaper quote can block the cashback station's exact anchor while a
   // neighboring equal-price non-cashback anchor still has room. Give that
   // shared nearby slot to the cashback station, without moving cheaper quotes.
   if(!placed&&quote&&s.cashback===true){
    const peers=ordered.filter(x=>x.station.cashback!==true&&x.quote?.price===quote.price&&x.station.lat!=null&&x.station.lng!=null).map(x=>screenPoint(x.station)).filter(q=>(!viewport||q.x>=0&&q.x<=viewport.width&&q.y>=0&&q.y<=viewport.height)&&Math.abs(q.x-p.x)<98&&Math.abs(q.y-p.y)<44).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
    for(const q of peers){for(const fraction of[.25,.5,.75,1]){placed=placePrice({x:p.x+(q.x-p.x)*fraction,y:p.y+(q.y-p.y)*fraction},accepted,viewport,false);if(placed)break;}if(placed)break;}
   }
   if(!placed)continue;
   // Home preview reserves only a few separated cheap slots. Each district
   // gets at most one when several districts are visible; price/tie ordering
   // and the established collision check above still decide each winner.
   const homeCell=Math.floor(p.x/140)+':'+Math.floor(p.y/90);
   if(home&&(modes.size>=5||(diverse&&homeDistricts.has(s.district))||homeCells.has(homeCell)))continue;
   homeDistricts.add(s.district);homeCells.add(homeCell);
   modes.add(s.id);offsets.set(s.id,{x:placed.x-p.x,y:placed.y-p.y});accepted.push({...placed,neighborhood,price:quote?.price??Infinity});
  }
  return modes;
 }
 const api=window.GasMapFuel={enabled:false,fuel:'B027',filterFuel:null,snapshot:null,fuels,
  // A missing quote is not evidence of non-sale. Only positive, identity-matched
  // saved records establish availability; explicit not_sold remains separate.
  availability(s,fuel){
   const stored=api.snapshot?.stations?.[String(s.id)],samePriceIdentity=!stored?.uniId||stored.uniId===s.uniId;
   if(samePriceIdentity&&api.price(s.id,fuel))return {state:'sold',source:'stored-price'};
   if(samePriceIdentity&&stored?.fuels?.[fuel]?.state==='not_sold')return {state:'not_sold',source:'explicit-not-sold'};
   const label=fuels.find(f=>f[0]===fuel)?.[1],entry=window.GAS_FUEL_DATA?.stations?.[String(s.id)],extra=window.GAS_UI?.stationExtras?.[String(s.id)];
   const sameIdentity=e=>e?.uniId&&s.uniId?e.uniId===s.uniId:e?.name===s.name&&e?.address===s.address;
   if(entry?.match==='confirmed'&&sameIdentity({uniId:entry.uniId,name:entry.siteName,address:entry.siteAddress})&&entry.fuels?.includes(label))return {state:'sold',source:'saved-fuel-record'};
   if(extra?.fuelIdentity&&sameIdentity(extra.fuelIdentity)&&extra.fuels?.some(f=>f===label||(f==='고급유'&&fuel==='B034')))return {state:'sold',source:'station-fuel-record'};
   return {state:'unknown',source:'no-confirmed-fuel-evidence'};
  },
  filter(stations,{district='전체',cashback=false,query='',fuel=api.filterFuel}={}){
   const norm=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s㈜()（）]/g,'').replace(/주식회사/g,''),q=norm(query);
   return stations.filter(s=>s.visible!==false&&(district==='전체'||s.district===district)&&(!cashback||s.cashback===true)&&(!fuel||api.availability(s,fuel).state==='sold')&&(!q||[s.name,s.address,s.dong,s.district].some(v=>norm(v).includes(q))));
  },
  brand(s){const b=brands[s.brand];return '<span class="fuel-brand" style="color:'+(b?.[1]||'#58675e')+'" title="'+escape(s.brand||'무폴')+'">'+(b?escape(b[0]):pump)+'</span>';},
  name(s){let name=String(s.name||'');for(const alias of [s.brand,brands[s.brand]?.[0]].filter(Boolean).sort((a,b)=>b.length-a.length)){if(name.toLocaleLowerCase().startsWith(alias.toLocaleLowerCase())){const rest=name.slice(alias.length).trim();if(rest){name=rest;break;}}}return name;},
  price(id,fuel=api.fuel){const stored=api.snapshot?.stations?.[String(id)],station=window.GasMap?.stations?.find(s=>s.id===Number(id));if(stored?.uniId&&station?.uniId&&stored.uniId!==station.uniId)return null;return valid(stored?.fuels?.[fuel]);},
  priceState(id,fuel=api.fuel){return api.price(id,fuel)?'known':api.snapshot?.stations?.[String(id)]?.fuels?.[fuel]?.state==='not_sold'?'not_sold':'unknown';},
  // No sale classification: a missing gasoline quote can use a valid LPG quote
  // at this same identity only. Keep price(), filters and special modes intact.
  defaultMapDisplay(s){const gasoline=api.price(s.id,'B027');if(gasoline)return{fuel:'B027',quote:gasoline,lpgFallback:false};const lpg=api.price(s.id,'K015');return{fuel:lpg?'K015':'B027',quote:lpg,lpgFallback:!!lpg};},
  mapDisplay(s){return ordinaryDefaultMap()?api.defaultMapDisplay(s):{fuel:api.fuel,quote:api.price(s.id),lpgFallback:false};},
  standardIcon(s,chosen){return '<div class="pin '+(s.cashback===true?'':'off')+' '+(chosen?'sel':'')+'"><span class="pin-visual"><i></i></span><b><span class="station-label-text">'+api.brand(s)+' '+escape(api.name(s))+'</span></b></div>';},
  icon(s,chosen){const display=api.mapDisplay(s),p=display.quote,text=p?Math.round(p.price).toLocaleString('ko-KR'):api.priceState(s.id,display.fuel)==='not_sold'?'미판매':'가격 미확인';return '<div class="pin price-pin '+(!p?'price-unknown ':'')+(s.cashback===true?'':'off')+' '+(chosen?'sel':'')+'"><span class="price-bubble">'+api.brand(s)+'<span class="pin-price">'+text+'</span></span><b>'+escape(api.name(s))+'</b></div>';},
  selection(s,fuel){if(fuel===undefined)fuel=api.filterFuel??(window.GasTop5?.snapshot?.()?.active||window.GasNearby?.active?api.fuel:api.defaultMapDisplay(s).fuel);const p=api.price(s.id,fuel);return {id:s.id,name:s.name,cashback:s.cashback===true,fuel,price:p?.price??null,lastSuccessAt:p?.at??null};},
  comparison(id){const p=api.price(id),a=valid(api.snapshot?.averages?.daejeon?.[api.fuel]);return api.enabled&&p&&a?Math.round(p.price-a.price):null;},
  updateComparison(){const panel=document.getElementById('stationPanel'),node=panel?.querySelector('[data-average-delta]');if(!node)return;const d=api.comparison(panel.dataset.stationId);node.hidden=d===null;node.classList.toggle('is-cheaper',d<0);node.classList.toggle('is-dearer',d>0);if(d!==null){node.querySelector('strong').textContent=(d>0?'+':'')+d.toLocaleString('ko-KR')+'원';node.title=fuels.find(f=>f[0]===api.fuel)[1]+' 실제 판매 유가 − 오피넷 대전 평균 유가';}},
  // Use the SDK's actual screen projection. Mercator is only a fallback for isolated tests.
  priceModes(stations,zoom,selectedId,project=null,viewport=null){
   if(!window.GasTop5?.snapshot().active)return cheapestPriceModes(stations,zoom,project,viewport);
   const accepted=[],modes=new Set(),offsets=new Map();Object.defineProperty(modes,'offsets',{value:offsets});if(!api.enabled||zoom<13)return modes;
   const size=256*2**zoom,ordered=[...stations].sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||Number(!!api.price(b.id))-Number(!!api.price(a.id)));
   for(const s of ordered){if(s.lat==null||s.lng==null)continue;
    // Third zoom: reveal non-overlapping known prices. Fourth: retain all known prices.
    if(zoom<14&&!api.price(s.id))continue;
    const sin=Math.sin(s.lat*Math.PI/180),projected=project?.(s),p=Number.isFinite(projected?.x)&&Number.isFinite(projected?.y)?projected:{x:(s.lng+180)/360*size,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))*size};
    // Keep every known price. Move only the icon anchor in screen pixels;
    // the SDK marker's geographic position and station coordinates stay intact.
    const placed=placePrice(p,accepted,viewport,(zoom>=14&&!!api.price(s.id))||s.id===selectedId);if(!placed)continue;
    modes.add(s.id);offsets.set(s.id,{x:placed.x-p.x,y:placed.y-p.y});accepted.push(placed);
   }return modes;
  },
  settlePricePins(host){
   // Ordinary-map price selection already reserved non-overlapping slots in
   // ascending price order. Do not reintroduce omitted quotes by shifting all.
   if(!window.GasTop5?.snapshot().active)return;
   const area=host.getBoundingClientRect();if(!(area.width>0&&area.height>0))return;
   const pins=[...host.querySelectorAll('.price-pin:not(.price-unknown)')].sort((a,b)=>Number(b.classList.contains('sel'))-Number(a.classList.contains('sel'))),accepted=[];
   // Reset only our root translation before measuring the current SDK layout.
   for(const pin of pins)pin.style.transform='';
   const items=pins.map(pin=>({pin,box:pin.querySelector('.price-bubble')?.getBoundingClientRect()}));
   for(const {pin,box} of items){if(!(box?.width>0&&box?.height>0))continue;
    const p={x:box.left-area.left+box.width/2,y:box.bottom-area.top+8};
    const placed=placePrice(p,accepted,area,true);accepted.push(placed);
    const dx=placed.x-p.x,dy=placed.y-p.y;if(dx||dy)pin.style.transform='translate('+dx+'px,'+dy+'px)';
   }
  },
  layout(map,host){window.GasStationLabels?.layout(map,host);},
  elapsed(at,now=Date.now()){const m=Math.max(0,Math.floor((now-Date.parse(at))/60000));if(!Number.isFinite(m))return '최근 정상 갱신 미확인';if(m<1)return '방금 갱신';if(m<60)return m+'분 전 갱신';if(m<1440)return Math.floor(m/60)+'시간'+(m%60?' '+m%60+'분':'')+' 전 갱신';return Math.floor(m/1440)+'일 전 갱신';}
 };
 function redraw(){api.updateComparison();window.dispatchEvent(new Event('gasmap:fuel-display'));}
 window.addEventListener('gasmap:fuel-snapshot',e=>{api.snapshot=e.detail;updateTime();redraw();});
 window.addEventListener('gasmap:station-rendered',()=>api.updateComparison());
 const switcher=document.getElementById('fuelDisplay'),options=document.getElementById('mapFuelOptions');
 for(const [code,label] of fuels){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=code==='B034'?'고급유':label;b.dataset.fuel=code;b.setAttribute('aria-pressed','false');b.onclick=()=>api.setFuel(code,{filter:window.GasTop5?.snapshot().active?code:api.filterFuel===code?null:code,source:'map'});options.append(b);}
 const homeFuel={fuel:api.fuel,filter:api.filterFuel};
 api.setFuel=(code,{filter=code,source='map'}={})=>{
  if(!fuels.some(([key])=>key===code))return;
  api.fuel=code;api.filterFuel=filter;
  for(const item of options.children)item.setAttribute('aria-pressed',String(item.dataset.fuel===filter));
  // Ranking listeners run before the ordinary redraw, so one frame cannot
  // combine a new map fuel with the previous fuel's ranks or stored quotes.
  window.dispatchEvent(new CustomEvent('gasmap:fuel-selection',{detail:{fuel:code,filterFuel:filter,source}}));
  redraw();
 };
 api.resetFuelForHome=()=>api.setFuel(homeFuel.fuel,{filter:homeFuel.filter,source:'home'});
 switcher.onchange=()=>{const wasEnabled=api.enabled;api.enabled=switcher.checked;options.parentElement.classList.toggle('is-open',api.enabled);options.inert=!api.enabled;options.setAttribute('aria-hidden',String(!api.enabled));if(api.enabled&&!wasEnabled&&ordinaryMap())api.resetFuelForHome();else redraw();};
 // Synchronize the initial control without dispatching before page initialization.
 api.enabled=Boolean(switcher.checked);options.parentElement.classList.toggle('is-open',api.enabled);options.inert=!api.enabled;options.setAttribute('aria-hidden',String(!api.enabled));
 const row=document.querySelector('.approved-source-row'),original=document.createElement('div');original.className='source-slide is-current';while(row.firstChild)original.append(row.firstChild);row.append(original);
 const shield=original.querySelector('svg')?.outerHTML||'',fuel=document.createElement('div');fuel.className='source-slide source-fuel';fuel.innerHTML='<span>'+shield+'<span>오피넷 유가 정보 기준</span></span><span><time id="fuelSuccessTime">최근 정상 갱신 미확인</time></span>';fuel.setAttribute('aria-hidden','true');row.append(fuel);
 const average=document.createElement('div');average.className='source-slide source-average';average.innerHTML='<span>'+shield+'<span>대전 평균 휘발유 가격</span></span><span><strong id="fuelAverage">—</strong></span>';average.setAttribute('aria-hidden','true');row.append(average);
 const slides=[original,fuel,average];let index=0,current=original,next=fuel,rolling=false;
 function updateTime(){const entries=[...Object.values(api.snapshot?.averages?.daejeon||{}),...Object.values(api.snapshot?.stations||{}).flatMap(s=>Object.values(s.fuels||{}))],times=entries.map(valid).filter(Boolean).map(e=>Date.parse(e.at)),node=document.getElementById('fuelSuccessTime');if(!times.length){node.textContent='최근 정상 갱신 미확인';return;}const at=new Date(Math.max(...times)).toISOString(),exact=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(at));node.textContent=api.elapsed(at);node.dateTime=at;node.title='마지막 정상 데이터 수집: '+exact+' (한국시간) · 판매가격 변경 시각과 다름';node.setAttribute('aria-label',node.textContent+' · '+node.title);}
 function updateAverage(){const node=document.getElementById('fuelAverage'),quote=valid(api.snapshot?.averages?.daejeon?.B027);node.textContent=quote?Math.round(quote.price).toLocaleString('ko-KR')+'원':'—';}
 window.addEventListener('gasmap:fuel-snapshot',updateAverage);updateAverage();
 setInterval(updateTime,60000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updateTime();});
 setInterval(()=>{if(rolling||document.visibilityState!=='visible')return;next=slides[(index+1)%slides.length];rolling=true;current.classList.add('source-out');next.classList.add('source-in');current.setAttribute('aria-hidden','true');next.setAttribute('aria-hidden','false');setTimeout(()=>{current.classList.remove('is-current','source-out');next.classList.remove('source-in');next.classList.add('is-current');index=(index+1)%slides.length;current=slides[index];rolling=false;},550);},3000);
})();
