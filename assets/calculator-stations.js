// One existing calculator, shared stored prices, existing map selection. No requests.
export function connectCalculatorStations({root,model,render,open}){
 const picker=document.createElement('div');picker.className='calc-station-picker';picker.innerHTML='<div class="calc-source-actions"><button type="button" data-average>대전 평균</button><button type="button" data-map-pick>지도에서 선택</button></div><p class="calc-station-state" aria-live="polite"></p>';
 root.querySelector('.calc-fuels').after(picker);
 const status=picker.querySelector('.calc-station-state');
 picker.querySelector('[data-average]').onclick=()=>{model.selectStation(null);render(true);};
 const home=document.createComment('calculator-home');root.before(home);
 const sheet=document.createElement('dialog');sheet.className='calculator-sheet';sheet.hidden=true;sheet.setAttribute('aria-label','주유비 계산');sheet.innerHTML='<div class="calculator-sheet-body"><div class="calculator-sheet-head"><span>주유비 계산</span><button type="button" aria-label="계산기 닫기">×</button></div><div data-calculator-mount></div></div>';document.body.append(sheet);
 const lane=document.createElement('div');lane.id='calculatorPickBar';lane.hidden=true;lane.innerHTML='<span>계산할 주유소를 선택해 주세요.</span><button type="button">선택 취소</button>';document.getElementById('mapViewport').append(lane);
 let returnFocus=null,closing=false,homeExpanded=false,previousOverflow='',pending=null;
 function showSheet(){if(sheet.open||closing)return;returnFocus=document.activeElement;homeExpanded=root.classList.contains('is-open');sheet.querySelector('[data-calculator-mount]').append(root);sheet.hidden=false;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';open(true);sheet.showModal();requestAnimationFrame(()=>sheet.classList.add('is-visible'));sheet.querySelector('button').focus();}
 function close(after){if(!sheet.open){after?.();return;}if(closing)return;closing=true;sheet.classList.remove('is-visible');setTimeout(()=>{sheet.close();sheet.hidden=true;home.after(root);open(homeExpanded);document.body.style.overflow=previousOverflow;closing=false;if(after)after();else returnFocus?.focus({preventScroll:true});},matchMedia('(prefers-reduced-motion:reduce)').matches?0:280);}
 function cancelPick(){if(!pending)return;pending=null;lane.hidden=true;window.dispatchEvent(new Event('gasmap:calculator-pick-ended'));render(true);}
 window.GasCalculatorPick={get active(){return !!pending;},cancel:cancelPick};
 lane.querySelector('button').onclick=cancelPick;
 picker.querySelector('[data-map-pick]').onclick=()=>{if(pending||closing)return;pending={fuel:model.fuel,type:model.type};close(()=>{lane.hidden=false;window.dispatchEvent(new CustomEvent('gasmap:calculator-pick-station',{detail:{fuel:pending.fuel}}));});};
 sheet.querySelector('button').onclick=()=>close();sheet.addEventListener('cancel',e=>{e.preventDefault();close();});sheet.addEventListener('click',e=>{if(e.target===sheet)close();});
 window.addEventListener('gasmap:calculator-open',event=>{const selection=event.detail,s=(window.GasMap?.stations||[]).find(s=>s.id===selection?.id);if(!s||sheet.open||closing)return;model.selectStation(s,selection.fuel);render(true);showSheet();});
 window.addEventListener('gasmap:station-picked',event=>{if(!pending)return;const s=(window.GasMap?.stations||[]).find(s=>s.id===event.detail?.id&&s.visible!==false);if(!s)return;const keep=pending;pending=null;lane.hidden=true;model.selectStation(s,event.detail.fuel||keep.fuel);model.type=keep.type;window.dispatchEvent(new Event('gasmap:calculator-pick-ended'));render(true);requestAnimationFrame(showSheet);});
 function restoreAverageIfUnselected(){if(!pending&&model.station&&window.GasMap?.getSelectedStation&&!window.GasMap.getSelectedStation()){model.selectStation(null);render(true);}}
 window.addEventListener('gasmap:calculator-will-open',restoreAverageIfUnselected);
 window.addEventListener('gasmap:station-cleared',restoreAverageIfUnselected);
 window.addEventListener('gasmap:calculator-rendered',()=>{const p=model.price();status.textContent=(model.station?model.station.name+' · '+(model.station.cashback===true?'캐시백 가능':model.type==='none'?'캐시백 미확인 · 미적용으로 계산':'캐시백 미확인 · 선택한 비율을 가정한 계산'):'대전 평균 유가 기준')+(p.price===null?' · 가격 미확인: 유가를 직접 입력해 주세요.':p.source==='manual'?' · 직접 입력 가격 적용':' · 오피넷 저장 유가 적용');});
}
