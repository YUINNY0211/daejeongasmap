// One existing calculator, shared stored prices, existing map selection. No requests.
export function connectCalculatorStations({root,model,render,open}){
 const picker=document.createElement('div');picker.className='calc-station-picker';picker.innerHTML='<div class="calc-source-actions"><button type="button" data-average>대전 평균</button><button type="button" data-map-pick>지도에서 선택</button></div><p class="calc-station-state" aria-live="polite"></p>';
 root.querySelector('.calc-fuels').after(picker);
 const status=picker.querySelector('.calc-station-state');
 picker.querySelector('[data-average]').onclick=()=>{model.selectStation(null);render(true);};
 const home=document.createComment('calculator-home');root.before(home);
 const sheet=document.createElement('dialog');sheet.className='calculator-sheet';sheet.hidden=true;sheet.setAttribute('aria-label','주유비 계산');sheet.innerHTML='<div class="calculator-sheet-body"><div class="calculator-sheet-head"><span>주유비 계산</span><button type="button" aria-label="계산기 닫기">×</button></div><div data-calculator-mount></div></div>';document.body.append(sheet);
 const lane=document.createElement('div');lane.id='calculatorPickBar';lane.hidden=true;lane.innerHTML='<span class="lookup-mode-label"><i aria-hidden="true"></i>주유비 계산 모드</span><button type="button">종료 ×</button>';document.getElementById('mapViewport').append(lane);
 const compare=document.createElement('aside');compare.id='mapCalculator';compare.hidden=true;compare.setAttribute('aria-label','지도 주유비 비교');compare.innerHTML='<button type="button" class="map-calc-handle" aria-expanded="true"><i aria-hidden="true"></i><span>주유비 계산 모드</span></button><div data-map-calculator-mount></div>';document.getElementById('mapViewport').append(compare);
 const handle=compare.querySelector('.map-calc-handle');let startY=null,swiped=false;
 function fold(value){compare.classList.toggle('is-collapsed',value);handle.setAttribute('aria-expanded',String(!value));}
 handle.onclick=()=>{if(swiped){swiped=false;return;}fold(!compare.classList.contains('is-collapsed'));};
 handle.onpointerdown=e=>{startY=e.clientY;swiped=false;handle.setPointerCapture?.(e.pointerId);};handle.onpointerup=e=>{if(startY!==null&&Math.abs(e.clientY-startY)>25){fold(e.clientY>startY);swiped=true;}startY=null;};
 let returnFocus=null,closing=false,homeExpanded=false,previousOverflow='',pending=null;
 // Both station entry routes mount the one existing form in the approved map
 // comparison panel. No legacy modal is opened for a station calculation.
 function showStationComparison(station,fuel,source='detail'){
  const selectedFuel=window.GasMapFuel.fuels.some(([code])=>code===fuel)?fuel:window.GasMapFuel.selection(station).fuel;
  if(!pending){homeExpanded=root.classList.contains('is-open');pending={fuel:selectedFuel,type:model.type,source};}
  else{pending.fuel=selectedFuel;pending.source=source;}
  // Apply the entry pair together before any open/render event can observe it.
  // A new entry always discards manual or previous-station price overrides.
  const type=model.type;model.selectStation(station,selectedFuel);model.type=type;pending.stationId=station.id;
  document.body.classList.add('map-calculator-mode');lane.hidden=false;fold(false);
  root.dataset.calculatorContext='map';compare.querySelector('[data-map-calculator-mount]').append(root);render(true);open(true);handle.querySelector('span').textContent=station.name;compare.hidden=false;
  window.dispatchEvent(new Event('gasmap:fuel-display'));
  window.dispatchEvent(new Event('gasmap:calculator-station-shown'));
 }
 function close(after){if(!sheet.open){after?.();return;}if(closing)return;closing=true;sheet.classList.remove('is-visible');setTimeout(()=>{sheet.close();sheet.hidden=true;home.after(root);open(homeExpanded);document.body.style.overflow=previousOverflow;closing=false;if(after)after();else returnFocus?.focus({preventScroll:true});},matchMedia('(prefers-reduced-motion:reduce)').matches?0:280);}
 function cancelPick(){if(!pending)return;pending=null;lane.hidden=true;compare.hidden=true;document.body.classList.remove('map-calculator-mode');home.after(root);delete root.dataset.calculatorContext;open(homeExpanded);window.GasMap?.close();window.dispatchEvent(new Event('gasmap:calculator-pick-ended'));render(true);}
 function syncHome(){if(!pending&&!sheet.open&&!closing&&home.nextSibling!==root)root.before(home);}
 function showHome(){
  if(closing){setTimeout(showHome,300);return root;}
  if(sheet.open){close(showHome);return root;}
  if(pending)cancelPick();
  home.after(root);delete root.dataset.calculatorContext;root.hidden=false;open(true);render();return root;
 }
 window.GasHomeCalculator={open:showHome,syncHome,get homeNode(){return pending||sheet.open||closing?home:root;}};
 window.addEventListener('gasmap:calculator-home-positioned',syncHome);
 window.GasCalculatorPick={get active(){return !!pending;},cancel:cancelPick,hideOnMapTap(){if(pending)compare.hidden=true;}};
 lane.querySelector('button').onclick=cancelPick;
 picker.querySelector('[data-map-pick]').onclick=()=>{if(pending||closing)return;pending={fuel:model.fuel,type:model.type,source:'map-pick'};close(()=>{document.body.classList.add('map-calculator-mode');lane.hidden=false;window.dispatchEvent(new CustomEvent('gasmap:calculator-pick-station',{detail:{fuel:pending.fuel}}));});};
 sheet.querySelector('button').onclick=()=>close();sheet.addEventListener('cancel',e=>{e.preventDefault();close();});sheet.addEventListener('click',e=>{if(e.target===sheet)close();});
 window.addEventListener('gasmap:calculator-open',event=>{const selection=event.detail,s=(window.GasMap?.stations||[]).find(s=>s.id===selection?.id);if(!s||sheet.open||closing)return;showStationComparison(s,selection.fuel);});
 function fuelForNewStation(detail){
  const api=window.GasMapFuel,valid=code=>api.fuels.some(([fuel])=>fuel===code);
  // Only a new station pick consumes map intent. Map tab changes alone do not
  // touch this form; a default LPG price bubble carries its own visible fuel.
  if(valid(api.filterFuel))return api.filterFuel;
  if(detail?.priceFuel==='K015')return 'K015';
  return valid(model.fuel)?model.fuel:'B027';
 }
 window.addEventListener('gasmap:station-picked',event=>{if(!pending)return;const station=(window.GasMap?.stations||[]).find(s=>s.id===event.detail?.id&&s.visible!==false);if(station)showStationComparison(station,fuelForNewStation(event.detail),pending.source);});
 window.addEventListener('gasmap:calculator-fuel-selected',event=>{if(pending&&window.GasMapFuel.fuels.some(([code])=>code===event.detail?.fuel))pending.fuel=event.detail.fuel;});
 function restoreAverageIfUnselected(){if(!pending&&model.station&&window.GasMap?.getSelectedStation&&!window.GasMap.getSelectedStation()){model.selectStation(null);render(true);}}
 // A completed home return resets the price source only; folding stays untouched.
 window.addEventListener('gasmap:home-returned',()=>{model.selectStation(null,'B027');render(true);});
 window.addEventListener('gasmap:calculator-will-open',restoreAverageIfUnselected);
 window.addEventListener('gasmap:station-cleared',restoreAverageIfUnselected);
 window.addEventListener('gasmap:calculator-rendered',()=>{const p=model.price();status.textContent=(model.station?model.station.name+' · '+(model.station.cashback===true?'캐시백 가능':model.type==='none'?'캐시백 미확인 · 미적용으로 계산':'캐시백 미확인 · 선택한 비율을 가정한 계산'):'대전 평균 유가 기준')+(p.price===null?(model.station?' · 이 유종은 계산할 수 없어요':' · 가격 미확인: 유가를 직접 입력해 주세요.'):p.source==='manual'?' · 직접 입력 가격 적용':' · 오피넷 저장 유가 적용');});
}
