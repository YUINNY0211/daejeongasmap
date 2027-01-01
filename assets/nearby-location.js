// One explicit location request per session. Origin stays in this closure only.
window.createCurrentLocation=function(bridge){
 // Local, display-only detection: iPad desktop mode still reports touch-capable MacIntel.
 function permissionGuide(){
  const ua=navigator.userAgent||'',ipad=/iPad/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1),ios=ipad||/iPhone|iPod/i.test(ua),android=/Android/i.test(ua);
  const edge=/Edg(?:e|A|iOS)?\//i.test(ua),firefox=/Firefox\/|FxiOS\//i.test(ua),chrome=/Chrome\/|CriOS\//i.test(ua),samsung=/SamsungBrowser\//i.test(ua),opera=/OPR\/|OPiOS\//i.test(ua),safari=/Safari\//i.test(ua)&&!edge&&!firefox&&!chrome&&!opera;
  const device=ipad?'아이패드':'아이폰',app=edge?'Edge':firefox?'Firefox':opera?'Opera':chrome?'Chrome':safari?'Safari':null;
  if(ios&&safari)return device+' Safari: 주소창 왼쪽 메뉴(≡) → 웹사이트 설정(보이지 않으면 ‘…’ 선택) → 위치 → 허용';
  if(ios&&app)return device+' '+app+': 기기의 설정 앱 → 앱 → '+app+' → 위치 → 앱을 사용하는 동안. 이전 iOS에서는 설정에서 '+app+'을 바로 선택하세요.';
  if(android&&samsung)return '삼성 인터넷: 메뉴(≡) → 설정 → 사이트 및 다운로드 → 사이트 권한 → 위치에서 이 사이트를 허용하세요. 앱 권한도 차단된 경우 기기 설정 → 애플리케이션 → 삼성 인터넷 → 권한 → 위치 → 앱 사용 중에만 허용을 선택하세요.';
  if(android&&chrome&&!edge&&!opera)return '안드로이드 Chrome: ⋮ → 설정 → 사이트 설정 → 위치 → 차단된 daejeongasmap.kr → 허용. 앱 권한도 차단된 경우 기기 설정 → 앱 → Chrome → 권한 → 위치 → 앱 사용 중에만 허용을 선택하세요.';
  if(android&&app)return '안드로이드 '+app+': 기기 설정 → 앱 → '+app+' → 권한 → 위치 → 앱 사용 중에만 허용. 브라우저에서도 이 사이트의 위치 요청을 허용하세요.';
  if(!ios&&!android&&edge)return 'PC Edge: 주소창 오른쪽 [[edge-pin]] → 위치 ON\n또는 주소창 왼쪽 [[edge-lock]] 또는 [[edge-info]] → 위치 ON';
  if(!ios&&!android&&firefox)return 'PC Firefox: 주소창 왼쪽 권한 아이콘 → 위치 접근의 차단 권한을 삭제한 뒤, 다시 요청할 때 허용하세요.';
  if(!ios&&!android&&opera)return 'PC Opera: 설정 → 고급 → 개인정보 보호 및 보안 → 사이트 설정 → 위치에서 이 사이트의 차단 예외를 삭제한 뒤, 다시 요청할 때 허용하세요.';
  if(!ios&&!android&&chrome&&!opera)return 'PC Chrome: 주소창 왼쪽 [[chrome-site]] → 위치 ON';
  if(!ios&&!android&&safari)return 'Mac Safari: Safari → 설정 → 웹사이트 → 위치 → daejeongasmap.kr → 허용';
  return '브라우저의 현재 사이트 설정에서 위치 권한을 허용하세요. 기기 설정에서도 사용 중인 브라우저의 위치 권한을 허용하세요.';
 }
 const button=document.getElementById('currentLocationButton'),host=document.getElementById('map'),viewport=document.getElementById('mapViewport'),label=button.querySelector('.gps-button-label');
 const icon=document.createElement('span');icon.className='nearby-location-icon';icon.setAttribute('aria-hidden','true');const svg=button.querySelector('svg');svg.before(icon);icon.append(svg);const ticks=document.createElementNS('http://www.w3.org/2000/svg','g');ticks.classList.add('nearby-location-ticks');for(const path of [...svg.querySelectorAll('path')])ticks.append(path);svg.append(ticks);
 // Click feedback has its own lifetime, independent of location/results.
 let clickFeedbackTimer;
 function stopClickFeedback(){clearTimeout(clickFeedbackTimer);button.classList.remove('nearby-click-feedback');}
 function startClickFeedback(){stopClickFeedback();void button.offsetWidth;button.classList.add('nearby-click-feedback');clickFeedbackTimer=setTimeout(stopClickFeedback,1800);}
 ticks.addEventListener('animationend',e=>{if(e.target===ticks&&e.animationName==='nearby-click-ticks')stopClickFeedback();});
 window.addEventListener('pagehide',stopClickFeedback);
 const waves=document.createElement('span');waves.id='nearbyWaveLayer';waves.hidden=true;waves.setAttribute('aria-hidden','true');waves.innerHTML='<i></i><i></i>';document.body.append(waves);let waveFrame=null;
 function positionWaves(){if(mobileUI.matches){waves.style.left='0px';waves.style.top='0px';return;}const r=icon.getBoundingClientRect();waves.style.left=(r.left+r.width/2-11)+'px';waves.style.top=(r.top+r.height/2-11)+'px';}
 function trackWaves(){positionWaves();if(!waves.hidden)waveFrame=requestAnimationFrame(trackWaves);}
 function modeHidesButton(){return document.body.classList.contains('feedback-lookup')||document.body.classList.contains('map-calculator-mode')||!!window.GasCalculatorPick?.active;}
 function syncButtonMode(){const blocked=modeHidesButton();button.hidden=!ready||blocked;button.inert=blocked;button.disabled=busy||blocked;button.tabIndex=blocked?-1:0;if(blocked)button.setAttribute('aria-hidden','true');else button.removeAttribute('aria-hidden');if(blocked)stopWaves();}
 const mobileUI=matchMedia('(max-width:767px), (max-width:1024px) and (pointer:coarse)');
 let waveMode=null,waveStarted=false,buttonVisible=false,scrollQuietTimer;
 function mountWaves(){(mobileUI.matches?icon:document.body).append(waves);positionWaves();}
 mobileUI.addEventListener('change',mountWaves);mountWaves();
 const hideScrollWaves=()=>{if(!mobileUI.matches)return;icon.classList.add('is-mobile-scrolling');clearTimeout(scrollQuietTimer);scrollQuietTimer=setTimeout(()=>{positionWaves();icon.classList.remove('is-mobile-scrolling');},180);};
 window.addEventListener('scroll',hideScrollWaves,{passive:true,capture:true});
 window.visualViewport?.addEventListener('scroll',hideScrollWaves,{passive:true});
 
 matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change',()=>{stopWaves();waveStarted=false;syncWaves();});
 function stopWaves(){button.classList.remove('nearby-intro-waves','nearby-fast-waves');waves.className='';waves.hidden=true;cancelAnimationFrame(waveFrame);waveFrame=null;}
 function syncWaves(){syncButtonMode();const mode=document.body.classList.contains('map-fullscreen')?'map':'home';if(mode!==waveMode){waveMode=mode;waveStarted=false;stopWaves();}if(active||busy||suspended||modeHidesButton()||window.GasCalculatorPick?.active||window.GasMap?.getSelectedStation()||document.getElementById('modal')?.hidden===false||document.getElementById('topMenu')?.classList.contains('open')){waveStarted=!(mode==='home');stopWaves();return;}if(document.visibilityState==='hidden'||!buttonVisible||button.hidden){if(mode==='home')waveStarted=false;stopWaves();return;}if(waveStarted)return;waveStarted=true;stopWaves();if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;positionWaves();waves.hidden=false;void waves.offsetWidth;button.classList.add('nearby-intro-waves');waves.classList.add('is-playing');waves.classList.add(mode==='home'?'is-home-repeat':'is-map-five');trackWaves();}
 if(window.IntersectionObserver)new IntersectionObserver(entries=>{buttonVisible=entries.some(e=>e.isIntersecting);syncWaves();},{threshold:.25}).observe(button);
 waves.addEventListener('animationend',e=>{if(e.target===waves.lastElementChild)stopWaves();});
 new MutationObserver(()=>{syncButtonMode();requestAnimationFrame(syncWaves);}).observe(document.body,{attributes:true,attributeFilter:['class']});
 for(const overlay of[document.getElementById('modal'),document.getElementById('topMenu')])if(overlay)new MutationObserver(syncWaves).observe(overlay,{attributes:true,attributeFilter:['hidden','class']});
 document.addEventListener('visibilitychange',()=>{button.classList.toggle('gps-page-hidden',document.visibilityState==='hidden');syncWaves();});window.addEventListener('gasmap:station-picked',stopWaves);window.addEventListener('gasmap:calculator-open',stopWaves);window.addEventListener('pagehide',stopWaves);
 const card=document.createElement('aside');card.id='nearbyCard';card.hidden=true;card.setAttribute('aria-labelledby','nearbyTitle');
 card.innerHTML='<button type="button" class="nearby-handle" aria-label="주변 결과 접기" aria-expanded="true" aria-controls="nearbyBody"><i aria-hidden="true"></i></button><div class="nearby-heading"><h2 id="nearbyTitle">주변 최저가</h2><div class="nearby-conditions"><span id="nearbyRadius">직선 2km</span><div id="nearbySort" role="group" aria-label="주변 주유소 정렬"><button type="button" data-nearby-sort="economy" aria-pressed="false">실속순</button><button type="button" data-nearby-sort="distance" aria-pressed="false">거리순</button><button type="button" data-nearby-sort="price" aria-pressed="true">가격순</button></div></div></div><div class="nearby-body" id="nearbyBody"><ol id="nearbyRows" aria-label="내 주변 주유소"></ol><p id="nearbyEmpty" hidden>현재 조건에 맞는 후보가 없어요.</p><div class="nearby-actions"><button type="button" id="nearbyMore" aria-label="5곳까지 보기" aria-expanded="false" aria-controls="nearbyRows" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><button type="button" id="nearbyWiden" hidden>3km까지 보기</button></div></div>';
 viewport.append(card);
 const list=card.querySelector('#nearbyRows'),sortButtons=card.querySelectorAll('[data-nearby-sort]'),handle=card.querySelector('.nearby-handle');
 let initialNearbySettings=globalThis.GasPreferences?.read();window.addEventListener('gasmap:home-returned',()=>{initialNearbySettings=globalThis.GasPreferences?.read();});
 let origin=null,marker=null,active=false,suspended=false,returnView=null,busy=false,requestVersion=0,radius=2000,sort='price',limit=3,collapsed=false,all=[],ranked=new Map(),signature='',nearbyFuel=null,toastTimer,layoutTimer,locationTimer,ready=false;
 let requestedSort=null,lastTopCashback=null;function orderSort(first){const order=first==='economy'?['economy','price','distance']:first==='distance'?['distance','price','economy']:['price','distance','economy'];const group=card.querySelector('#nearbySort');for(const key of order)group.append([...sortButtons].find(b=>b.dataset.nearbySort===key));}orderSort(initialNearbySettings?.sort||'price');const economyControls=window.createNearbyEconomyControls(card,()=>{signature='';refresh(true);});
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const distanceText=m=>m<1000?Math.round(m)+'m':(m/1000).toFixed(1)+'km';
 function toast(text){const node=document.getElementById('feedbackToast');clearTimeout(toastTimer);node.style.whiteSpace='pre-line';node.textContent=text;node.hidden=false;toastTimer=setTimeout(()=>{if(node.textContent===text)node.hidden=true;},6000);}
 function permissionToast(){
  const node=document.getElementById('feedbackToast');clearTimeout(toastTimer);node.style.whiteSpace='pre-line';
  const content=document.createElement('div');content.dataset.locationPermission='true';
  const message=document.createElement('div');message.textContent='브라우저 설정에서 위치를 허용한 뒤 다시 눌러주세요.\n위치정보는 서버로 전송하거나 저장하지 않습니다.';
  const actions=document.createElement('div');actions.className='location-permission-actions';
  const settings=document.createElement('button');settings.type='button';settings.textContent='설정 방법';settings.setAttribute('aria-expanded','false');settings.setAttribute('aria-controls','locationPermissionSteps');
  const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='닫기';dismiss.setAttribute('aria-label','위치 권한 안내 닫기');
  const steps=document.createElement('div');steps.id='locationPermissionSteps';steps.className='location-permission-steps';steps.hidden=true;
  const permissionSymbols={
   'chrome-site':['사이트 정보 슬라이더 아이콘','<path d="M3 7h5m6 0h7M3 17h11m6 0h1"/><circle cx="11" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>'],
   'edge-pin':['위치 핀 아이콘','<path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>'],
   'edge-lock':['자물쇠 아이콘','<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>'],
   'edge-info':['사이트 정보 아이콘','<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>']
  };
  for(const text of [permissionGuide(),"허용한 뒤 '내 주변 최저가'를 다시 눌러주세요."]){const line=document.createElement('p');line.style.whiteSpace='pre-line';for(const part of text.split(/(\[\[(?:chrome-site|edge-pin|edge-lock|edge-info)\]\])/)){const symbol=permissionSymbols[part.slice(2,-2)];if(symbol&&part.startsWith('[[')){const icon=document.createElement('span');icon.innerHTML='<svg role="img" aria-label="'+symbol[0]+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:19px;height:19px;vertical-align:middle">'+symbol[1]+'</svg>';line.append(icon);}else line.append(document.createTextNode(part));}steps.append(line);}

  settings.onclick=()=>{clearTimeout(toastTimer);content.dataset.reading='true';steps.hidden=!steps.hidden;settings.setAttribute('aria-expanded',String(!steps.hidden));};
  dismiss.onclick=()=>{clearTimeout(toastTimer);if(node.firstElementChild===content)node.hidden=true;};
  actions.append(settings,dismiss);content.append(message,actions,steps);node.replaceChildren(content);node.hidden=false;
  toastTimer=setTimeout(()=>{if(node.firstElementChild===content&&!content.dataset.reading)node.hidden=true;},6000);
 }
 function syncVisibility(){syncButtonMode();card.hidden=!active||suspended||!!window.GasMap?.getSelectedStation();button.classList.toggle('nearby-suspended',suspended);}
 function fold(value){collapsed=Boolean(value);card.classList.toggle('is-collapsed',collapsed);handle.setAttribute('aria-expanded',String(!collapsed));handle.setAttribute('aria-label',collapsed?'주변 결과 펼치기':'주변 결과 접기');syncFoldHeader();scheduleLayout();}
 function render(resetScroll=false){
  const scroll=resetScroll?0:list.scrollTop,cashback=document.getElementById('cashbackOnly').checked;
  card.querySelector('#nearbyTitle').classList.toggle('is-price-title',sort==='price');card.querySelector('#nearbyTitle').textContent=sort==='distance'?'가까운 주유소':'주변 최저가';card.querySelector('#nearbyRadius').textContent='직선 '+radius/1000+'km';sortButtons.forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.nearbySort===sort)));
  economyControls.show(sort==='economy');economyControls.setRadius(radius);card.querySelector('#nearbyEmpty').textContent=sort==='economy'?'같은 기준일의 정상 유가와 대전 평균을 확인 중이에요.':'현재 조건에 맞는 후보가 없어요.';
 const shown=all.slice(0,limit);
  window.GasNearbyListLayout.render({container:list,resultCount:shown.length,afterResult:window.GasNearbyConfig.insertAfterResult,createResult(index,order){
   const x=shown[index],i=order-1,node=document.createElement('li');node.innerHTML='<button type="button" class="nearby-row" data-nearby-station="'+x.station.id+'"><span class="nearby-list-number">'+order+'</span><span class="nearby-name"><strong>'+esc(window.GasMapFuel.name(x.station))+'</strong>'+(sort==='economy'?'<small class="nearby-saving">'+Math.round(x.saving).toLocaleString('ko-KR')+'원 절약</small>':'')+'<small class="nearby-cashback">'+(window.GasMap.getWashOnly()?'주유 ':'')+(x.station.cashback===true?'캐시백 가능':'캐시백 미확인')+'</small>'+'</span><span class="nearby-distance">'+distanceText(x.distance)+'</span><span class="nearby-price">'+Math.round(x.quote.price).toLocaleString('ko-KR')+'원</span></button>';return node;
  }});
  list.scrollTop=scroll;card.querySelector('#nearbyEmpty').hidden=all.length!==0;const more=card.querySelector('#nearbyMore');more.hidden=all.length<=3&&radius!==2000;more.setAttribute('aria-label',limit===5?'3곳만 보기':'5곳까지 보기');more.setAttribute('aria-expanded',String(limit===5));card.querySelector('#nearbyWiden').hidden=true;syncVisibility();fold(collapsed);
 }
 function refresh(resetScroll=false){
  try{return refreshResults(resetScroll);}catch{stop();toast('주변 주유소를 검색하지 못했어요. 잠시 후 다시 시도해 주세요.');}
 }
 function refreshResults(resetScroll=false){
  if(!active||!origin)return;
  const fuel=window.GasMapFuel,listFuel=fuel.filterFuel??'B027';
  // A real map-fuel change starts a fresh 3km search at the retained origin.
  if(nearbyFuel!==listFuel){nearbyFuel=listFuel;radius=2000;}const topCashback=document.getElementById('cashbackOnly').checked;if(topCashback!==lastTopCashback){lastTopCashback=topCashback;economyControls.syncCashback(topCashback);}
  const values=economyControls.values(),pool=sort==='economy'?bridge.filtered({cashback:false}).filter(s=>values.cashbackScope!=='confirmed'||s.cashback===true):bridge.filtered();const getRows=r=>{const candidates=window.GasNearbyRules.candidates(pool,origin,id=>fuel.price(id,listFuel),{radius:r,sort:sort==='economy'?'price':sort});return sort==='economy'?window.GasNearbyRules.economy(candidates,fuel.snapshot?.averages?.daejeon?.[listFuel],values):candidates;};let rows;if(sort==='economy'){radius=3000;rows=getRows(3000);}else{const first=getRows(2000);radius=first.length<3||(limit===5&&first.length<5)?3000:2000;rows=radius===2000?first:getRows(3000);}
  // An empty valid pool stays visible and can recover when filters change.
  const key=JSON.stringify([listFuel,radius,sort,values.amount,values.efficiency,limit,document.getElementById('cashbackOnly').checked,window.GasMap.getWashOnly(),rows.map(x=>[x.station.id,x.quote.price,x.distance,x.station.cashback])]);
  if(key===signature){syncVisibility();scheduleLayout();return;}
  signature=key;all=rows;ranked=new Map(rows.slice(0,limit).map((x,i)=>[x.station.id,i+1]));render(resetScroll);const selected=window.GasMap?.getSelectedStation();if(selected&&selected.cashback!==true&&topCashback&&!controller.temporaryStations().some(s=>s.id===selected.id))window.GasMap.close({keepView:true});bridge.redraw();
 }
 function stop(){
  requestedSort=null;lastTopCashback=null;
  clearTimeout(locationTimer);locationTimer=null;
  economyControls.reset();
  const hadMode=active||busy;++requestVersion;active=false;suspended=false;returnView=null;busy=false;origin=null;all=[];ranked.clear();signature='';nearbyFuel=null;radius=2000;sort='price';limit=3;collapsed=false;
  if(marker){marker.setMap(null);marker=null;}card.hidden=true;list.replaceChildren();document.body.classList.remove('nearby-active');button.classList.remove('nearby-suspended');document.body.classList.remove('nearby-map-session');stopWaves();stopClickFeedback();button.disabled=false;button.removeAttribute('aria-busy');button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','내 주변 최저가');label.textContent='내 주변 최저가';
  clearTimeout(layoutTimer);if(hadMode){try{const selected=window.GasMap?.getSelectedStation();if(selected&&selected.cashback!==true&&document.getElementById('cashbackOnly').checked)window.GasMap?.close({keepView:true});bridge.redraw();}catch{console.warn('nearby_pin_restore_failed');}}
 }
 function failure(ticket,error){if(ticket!==requestVersion)return;stop();if(error?.code===1){permissionToast();return;}toast(error?.code===3?'위치 확인 시간이 초과됐어요. 잠시 후 다시 눌러 주세요.':'현재 위치를 확인하지 못했어요. 기기의 위치 설정을 확인해 주세요.');}
 function success(ticket,position){
  if(ticket!==requestVersion)return;clearTimeout(locationTimer);locationTimer=null;
  const lat=position?.coords?.latitude,lng=position?.coords?.longitude;if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){failure(ticket,{code:2});return;}
  const map=bridge.getMap();if(!map){failure(ticket,{code:2});return;}
  try{
   window.GasTop5?.stop();if(window.GasCalculatorPick?.active)window.GasCalculatorPick.cancel();window.GasMap?.close({keepView:true});
   origin={lat,lng};active=true;busy=false;++requestVersion;radius=2000;sort=requestedSort||(initialNearbySettings||globalThis.GasPreferences?.read())?.sort||'price';orderSort(sort);requestedSort=null;economyControls.reset(initialNearbySettings||globalThis.GasPreferences?.read());initialNearbySettings=null;limit=3;collapsed=false;signature='';button.disabled=false;button.removeAttribute('aria-busy');button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','내 주변 끄기');label.textContent='내 주변 끄기 ×';document.body.classList.add('nearby-active','nearby-map-session');
   bridge.enter();bridge.beforeLocate();const point=new naver.maps.LatLng(lat,lng);marker=new naver.maps.Marker({map,position:point,clickable:false,zIndex:200,icon:{content:'<span class="gps-current-dot" role="img" aria-label="현재 위치"></span>',anchor:new naver.maps.Point(9,9)}});
   // Preserve the prior location button's initial zoom. Subsequent list/filter
   // updates never call a camera or location API.
   map.setZoom(14);map.setCenter(point);refresh(true);window.dispatchEvent(new Event('resize'));
  }catch{stop();toast('현재 위치를 표시하지 못했어요. 지도를 다시 확인해 주세요.');}
 }
 button.addEventListener('click',()=>{
  button.classList.remove('gps-emphasis');stopWaves();if(active){stop();window.dispatchEvent(new Event('resize'));return;}if(busy||document.visibilityState==='hidden')return;
  if(!bridge.getMap()){toast('지도 연결을 확인한 뒤 다시 눌러 주세요.');return;}
  if(!window.isSecureContext||!navigator.geolocation?.getCurrentPosition){toast('이 브라우저에서는 현재 위치를 확인할 수 없어요.');return;}
  const ticket=++requestVersion;busy=true;button.disabled=true;button.setAttribute('aria-busy','true');
  // Include map-entry/SDK work in the same failure path as native geolocation.
  try{bridge.enter();window.GasMetrics?.record('nearby_request');startClickFeedback();locationTimer=setTimeout(()=>failure(ticket,{code:3}),15000);navigator.geolocation.getCurrentPosition(p=>success(ticket,p),e=>failure(ticket,e),{enableHighAccuracy:true,timeout:12000,maximumAge:0});}catch{failure(ticket,{code:2});}
 });
 // Only the handle owns this gesture. Keep its existing click toggle below.
 let handleDrag=null,handleClickUntil=0;
 handle.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;e.preventDefault();e.stopPropagation();handleDrag={id:e.pointerId,x:e.clientX,y:e.clientY};handle.setPointerCapture(e.pointerId);});
 handle.addEventListener('pointermove',e=>{if(!handleDrag||handleDrag.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();});
 handle.addEventListener('pointerup',e=>{if(!handleDrag||handleDrag.id!==e.pointerId)return;const start=handleDrag;handleDrag=null;e.preventDefault();e.stopPropagation();const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.hypot(dx,dy)>=12){handleClickUntil=Date.now()+450;if(Math.abs(dy)>Math.abs(dx)*1.2)fold(dy>0);}if(handle.hasPointerCapture(e.pointerId))handle.releasePointerCapture(e.pointerId);});
 handle.addEventListener('pointercancel',()=>{handleDrag=null;handleClickUntil=Date.now()+450;});
 handle.addEventListener('click',e=>{if(Date.now()<handleClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 // Desktop heading toggles independently of its sorting buttons.
 const foldHeader=card.querySelector('.nearby-heading');
 function syncFoldHeader(){const enabled=!mobileUI.matches;foldHeader.dataset.foldHeader=String(enabled);foldHeader.tabIndex=enabled?0:-1;if(enabled){foldHeader.setAttribute('role','group');foldHeader.setAttribute('aria-label',collapsed?'주변 결과 펼치기':'주변 결과 접기');foldHeader.setAttribute('aria-expanded',String(!collapsed));foldHeader.setAttribute('aria-controls','nearbyBody');}else{for(const name of ['role','aria-label','aria-expanded','aria-controls'])foldHeader.removeAttribute(name);}}
 let headerDrag=null,headerClickUntil=0;
 foldHeader.addEventListener('pointerdown',e=>{if(!mobileUI.matches||e.target.closest('#nearbySort,button,a,input,select'))return;headerDrag={id:e.pointerId,x:e.clientX,y:e.clientY};foldHeader.setPointerCapture?.(e.pointerId);});
 foldHeader.addEventListener('pointermove',e=>{if(!headerDrag||headerDrag.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();});
 foldHeader.addEventListener('pointerup',e=>{if(!headerDrag||headerDrag.id!==e.pointerId)return;const start=headerDrag;headerDrag=null;e.preventDefault();e.stopPropagation();const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.hypot(dx,dy)>=12){headerClickUntil=Date.now()+450;if(Math.abs(dy)>Math.abs(dx)*1.2)fold(dy>0);}if(foldHeader.hasPointerCapture?.(e.pointerId))foldHeader.releasePointerCapture(e.pointerId);});
 foldHeader.addEventListener('pointercancel',()=>{headerDrag=null;headerClickUntil=Date.now()+450;});
 foldHeader.addEventListener('click',e=>{if(e.target.closest('#nearbySort,button,a,input,select'))return;if(mobileUI.matches&&Date.now()<headerClickUntil){e.preventDefault();e.stopPropagation();return;}fold(!collapsed);});
 foldHeader.addEventListener('keydown',e=>{if(!mobileUI.matches&&e.target===foldHeader&&(e.key==='Enter'||e.key===' ')){e.preventDefault();fold(!collapsed);}});
 mobileUI.addEventListener('change',syncFoldHeader);syncFoldHeader();
 handle.onclick=()=>fold(!collapsed);sortButtons.forEach(n=>n.onclick=()=>{economyControls.close();sort=n.dataset.nearbySort;limit=3;refresh(true);});
 card.querySelector('#nearbyMore').onclick=()=>{limit=limit===3?5:3;refresh();};card.querySelector('#nearbyWiden').onclick=()=>{radius=2000;refresh(true);};
 list.addEventListener('click',e=>{const row=e.target.closest('[data-nearby-station]');if(!row)return;const item=all.find(x=>x.station.id===Number(row.dataset.nearbyStation));if(item){rememberView();bridge.select(item.station); }});
 // Only an unmoved, single-pointer background tap folds the card. SDK markers,
 // overlays, pinch, drag and filter/control clicks are excluded.
 const pointers=new Map();let multi=false,lastTap=null;
 host.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,at:performance.now(),moved:false});if(pointers.size>1)multi=true;},{passive:true});
 host.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(p&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>8)p.moved=true;},{passive:true});
 host.addEventListener('pointerup',e=>{const p=pointers.get(e.pointerId);lastTap={valid:!!p&&!p.moved&&!multi&&performance.now()-p.at<550,at:performance.now()};pointers.delete(e.pointerId);if(!pointers.size)multi=false;},{passive:true});
 host.addEventListener('pointercancel',()=>{pointers.clear();multi=false;lastTap=null;},{passive:true});host.addEventListener('wheel',()=>{lastTap=null;for(const p of pointers.values())p.moved=true;},{passive:true});
 host.addEventListener('click',e=>{if(!active||!lastTap?.valid||performance.now()-lastTap.at>600||e.target.closest('.pin,.search-pin,button,a,input,select,[data-nearby-station]'))return;lastTap=null;fold(true);});
 // The mobile SDK can consume the DOM click. Capture a completed single touch
 // instead, retaining the existing PC pointer/click route above.
 let blankTouch=null,blankTouchTimer;
 const excludeBlank=target=>target?.closest?.('.pin,.price-pin,.search-pin,.gps-current-dot,button,a,input,select,textarea,[role="button"],#nearbyCard,#stationPanel');
 const cancelBlankTouch=()=>{blankTouch=null;clearTimeout(blankTouchTimer);};
 host.addEventListener('touchstart',e=>{clearTimeout(blankTouchTimer);if(!mobileUI.matches)return;if(e.touches.length!==1||excludeBlank(e.target)){blankTouch=null;return;}const t=e.touches[0];blankTouch={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now()};},{passive:true,capture:true});
 host.addEventListener('touchmove',e=>{const t=e.touches[0];if(blankTouch&&(e.touches.length!==1||Math.hypot(t.clientX-blankTouch.x,t.clientY-blankTouch.y)>8))cancelBlankTouch();},{passive:true,capture:true});
 host.addEventListener('touchend',e=>{const p=blankTouch;blankTouch=null;if(!p||e.touches.length||performance.now()-p.at>=550||excludeBlank(e.target))return;const t=[...e.changedTouches].find(t=>t.identifier===p.id);if(!t||Math.hypot(t.clientX-p.x,t.clientY-p.y)>8)return;blankTouchTimer=setTimeout(()=>{if(active&&!suspended&&!window.GasMap?.getSelectedStation())fold(true);},80);},{passive:true,capture:true});
 host.addEventListener('touchcancel',cancelBlankTouch,{passive:true,capture:true});
 window.addEventListener('gasmap:station-picked',cancelBlankTouch);
 function rememberView(){if(active&&!suspended){const map=bridge.getMap();returnView={center:map.getCenter(),zoom:map.getZoom()};}}
 function suspend(){if(!active||suspended)return;suspended=true;if(marker)marker.setMap(null);syncVisibility();bridge.redraw();}
 function resume(){if(!active||!suspended)return;suspended=false;window.GasMap?.close({keepView:true});if(marker)marker.setMap(bridge.getMap());syncVisibility();refresh();bridge.redraw();requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!active||suspended)return;if(returnView){const map=bridge.getMap();map.setZoom(returnView.zoom);map.setCenter(returnView.center);}scheduleLayout();}));}
 function scheduleLayout(){clearTimeout(layoutTimer);if(active)layoutTimer=setTimeout(layout,65);}
 const overlaps=(a,b)=>a.left<b.right+5&&a.right>b.left-5&&a.top<b.bottom+5&&a.bottom>b.top-5;
 function layout(){
  if(!active||suspended)return;syncVisibility();const area=host.getBoundingClientRect();if(!area.width||!area.height)return;
  const blockers=[document.getElementById('search-section'),button,card,document.getElementById('stationPanel')].filter(n=>n&&!n.hidden&&getComputedStyle(n).display!=='none').map(n=>n.getBoundingClientRect());
  const accepted=[],pins=[...host.querySelectorAll('.nearby-ranked')].sort((a,b)=>Number(a.dataset.nearbyOrder)-Number(b.dataset.nearbyOrder));
  for(const pin of pins){pin.style.transform='';const nodes=[pin.querySelector('.nearby-pin-number'),pin.querySelector('.price-bubble')].filter(Boolean),rs=nodes.map(n=>n.getBoundingClientRect()),box={left:Math.min(...rs.map(r=>r.left)),right:Math.max(...rs.map(r=>r.right)),top:Math.min(...rs.map(r=>r.top)),bottom:Math.max(...rs.map(r=>r.bottom))};if(box.right<=area.left||box.left>=area.right||box.bottom<=area.top||box.top>=area.bottom)continue;
   const valid=q=>q.left>=area.left+8&&q.right<=area.right-8&&q.top>=area.top+8&&q.bottom<=area.bottom-30&&!accepted.some(r=>overlaps(q,r))&&!blockers.some(r=>overlaps(q,r));
   let move=null;for(let radius=0;radius<=200&&!move;radius+=24){const offsets=radius===0?[[0,0]]:Array.from({length:Math.round(radius/12)+1},(_,i)=>-radius+i*24).flatMap(x=>[[x,-radius],[x,radius],[-radius,x],[radius,x]]);for(const[x,y]of offsets){const q={left:box.left+x,right:box.right+x,top:box.top+y,bottom:box.bottom+y};if(valid(q)){move={x,y,box:q};break;}}}
   if(move){pin.style.transform='translate('+move.x+'px,'+move.y+'px)';accepted.push(move.box);}
  }
 }
 window.addEventListener('gasmap:cashback-policy',()=>{lastTopCashback=null;signature='';refresh(true);});window.addEventListener('gasmap:markers-rendered',()=>refresh());window.addEventListener('gasmap:fuel-display',()=>refresh());window.addEventListener('gasmap:fuel-snapshot',()=>refresh());
 window.addEventListener('gasmap:station-picked',()=>{rememberView();syncVisibility();scheduleLayout();});window.addEventListener('gasmap:station-cleared',()=>requestAnimationFrame(()=>{syncVisibility();scheduleLayout();}));
 window.addEventListener('gasmap:calculator-open',suspend);window.addEventListener('gasmap:calculator-pick-station',suspend);window.addEventListener('gasmap:calculator-pick-ended',resume);window.addEventListener('pagehide',stop);
 new MutationObserver(()=>{if(!document.body.classList.contains('map-fullscreen')){if(active||busy)stop();if(document.body.classList.contains('nearby-map-session'))document.body.classList.remove('nearby-map-session');}}).observe(document.body,{attributes:true,attributeFilter:['class']});
 const rankOff=document.getElementById('top5RankOff');if(rankOff)new MutationObserver(()=>{if(!rankOff.hidden){if(active)stop();if(document.body.classList.contains('nearby-map-session'))document.body.classList.remove('nearby-map-session');}}).observe(rankOff,{attributes:true,attributeFilter:['hidden']});
 if(window.ResizeObserver){const observer=new ResizeObserver(scheduleLayout);observer.observe(host);observer.observe(card);}
 const controller={
  get active(){return active&&!suspended;},stop,temporaryStations(){return active&&!suspended&&sort==='economy'&&document.getElementById('cashbackOnly').checked&&economyControls.values().cashbackScope==='all'?all.map(x=>x.station).filter(s=>s.cashback!==true):[];},
  compareEconomy(){if(origin&&active){sort='economy';orderSort(sort);limit=3;collapsed=false;suspended=false;window.GasMap?.close({keepView:true});if(marker)marker.setMap(bridge.getMap());signature='';refresh(true);return;}requestedSort='economy';button.click();},
  handleCalculatorBack(){if(!active||!suspended)return false;window.GasCalculatorPick?.cancel();resume();return true;},
  decorate(s,base){const rank=ranked.get(s.id);if(!active||suspended||!rank)return base;return base.replace('class="pin ','data-nearby-id="'+s.id+'" data-nearby-order="'+rank+'" class="pin nearby-ranked ').replace(/(<div\b[^>]*>)/,'$1<span class="nearby-pin-number">'+rank+'</span>');},
  zIndex(s,chosen,priced){if(!active||suspended)return undefined;return chosen?1000:ranked.has(s.id)?900-ranked.get(s.id):priced?10:1;},
  snapshot(){return{active,suspended,busy,hasLocation:origin!==null,radius,sort,...economyControls.values(),limit,collapsed,comparisonDay:all[0]?.comparisonDay||null,candidateCount:all.length,rows:all.slice(0,limit).map((x,i)=>({id:x.station.id,order:i+1,price:x.quote.price,distance:Math.round(x.distance),saving:sort==='economy'?Math.round(x.saving):null}))};},
  ready(){ready=true;syncButtonMode();button.setAttribute('aria-pressed','false');const map=bridge.getMap();if(map)naver.maps.Event.addListener(map,'dragstart',()=>{if(mobileUI.matches)cancelBlankTouch();lastTap=null;for(const p of pointers.values())p.moved=true;});}
 };
 const districtHost=document.getElementById('districts');
 function syncTogglePaint(){const chip=districtHost?.querySelector('.chip');if(chip){const r=chip.getBoundingClientRect(),s=getComputedStyle(chip),fallback=(parseFloat(s.lineHeight)||parseFloat(s.fontSize)*1.2)+parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+parseFloat(s.borderTopWidth)+parseFloat(s.borderBottomWidth);document.getElementById('search-section').style.setProperty('--nearby-toggle-paint-height',(r.height||fallback)+'px');}}
 if(window.ResizeObserver&&districtHost)new ResizeObserver(syncTogglePaint).observe(districtHost);
 if(districtHost)new MutationObserver(syncTogglePaint).observe(districtHost,{childList:true});
 syncTogglePaint();window.GasNearby=controller;return controller;
};
