// Upper-filter presentation only; original controls and filter events own all values.
(()=>{
 const host=document.getElementById('search-section'),toolbar=host.querySelector('.map-filter-toolbar'),districts=document.getElementById('districts'),options=document.getElementById('mapFuelOptions');
 toolbar.querySelector('[for=cashbackOnly]').after(districts.closest('.district-summary'));
 // Reuse the original whole-region action for an explicitly repeated district choice.
 districts.addEventListener('click',event=>{const item=event.target.closest('[data-district]');if(item&&item.dataset.district!=='전체'&&item.classList.contains('active')){event.preventDefault();event.stopImmediatePropagation();districts.querySelector('[data-district="전체"]')?.click();}},true);
 const wash=document.createElement('button');wash.id='mapWashToggle';wash.type='button';wash.className='map-wash-toggle';wash.textContent='세차장';toolbar.append(wash);const syncWash=()=>wash.setAttribute('aria-pressed',String(window.GasMap.getWashOnly()));wash.onclick=()=>window.GasMap.setWashOnly(!window.GasMap.getWashOnly());window.addEventListener('gasmap:wash-filter',syncWash);window.addEventListener('gasmap:home-returned',syncWash);syncWash();
 let districtOpen=false,fuelOpen=false;
 const isOpen=kind=>kind==='district'?districtOpen:fuelOpen;
 function picker(kind,label,source,selector,current){
  const wrap=document.createElement('div');wrap.className='mobile-picker mobile-'+kind+'-picker';
  const button=document.createElement('button');button.type='button';button.className='mobile-picker-toggle';
  const list=document.createElement('div');list.className='mobile-picker-list';list.id='mobile-'+kind+'-list';list.setAttribute('role','group');list.setAttribute('aria-label',label+' 목록');button.setAttribute('aria-controls',list.id);list.hidden=true;wrap.append(button,list);
  let scroll=0,restoring=false,lastWidth=0,previousOpen=false,openAnimationTimer;
  list.addEventListener('scroll',()=>{if(!restoring&&list.clientWidth===lastWidth)scroll=list.scrollLeft;},{passive:true});
  function restore(){restoring=true;lastWidth=list.clientWidth;list.scrollLeft=scroll;requestAnimationFrame(()=>requestAnimationFrame(()=>{restoring=false;}));}
  new ResizeObserver(restore).observe(list);
  function resetOverall(){const key=kind==='district'?'전체':'all';const live=[...source.querySelectorAll(selector)].find(node=>(kind==='district'?node.dataset.district:node.dataset.fuel)===key);live?.click();}
  button.onclick=()=>{if(isOpen(kind)){resetOverall();if(kind==='fuel')fuelOpen=false;else districtOpen=false;}else if(kind==='fuel')fuelOpen=true;else districtOpen=true;state();};
  function sync(){
   if(isOpen(kind)&&!restoring&&list.clientWidth===lastWidth)scroll=list.scrollLeft;
   const selected=current(),open=isOpen(kind),value=kind==='district'?(selected?.dataset.district==='전체'?null:selected?.dataset.district):(selected?.textContent||null);
   button.classList.toggle('has-region-selection',kind==='district'&&!!selected);button.dataset.overallSelected=String(kind==='district'?selected?.dataset.district==='전체':!selected);
   if(open!==previousOpen){clearTimeout(openAnimationTimer);if(open){wrap.dataset.enter='true';openAnimationTimer=setTimeout(()=>{delete wrap.dataset.enter;},180);}else delete wrap.dataset.enter;previousOpen=open;}
   if(kind==='fuel'){button.id='mobile-fuel-toggle';button.classList.toggle('has-fuel-selection',!!selected);if(selected)button.style.setProperty('--fuel-color',getComputedStyle(selected).getPropertyValue('--fuel-color'));else button.style.removeProperty('--fuel-color');}
   const text=document.createElement('span');text.className='mobile-picker-label';text.textContent=open?label:(value||label);
   button.replaceChildren(text);button.title=value?label+' · '+value:label;button.setAttribute('aria-label',label+' 선택'+(value?' · '+value:''));button.setAttribute('aria-expanded',String(open));
   const existing=new Map([...list.querySelectorAll('[data-picker-key]')].map(item=>[item.dataset.pickerKey,item]));
   const items=[...source.querySelectorAll(selector)].filter(original=>toolbar.dataset.pickerState==='both'||(kind==='district'?original.dataset.district!=='전체':original.dataset.fuel!=='all')).map(original=>{const key=kind==='district'?original.dataset.district:original.dataset.fuel,item=existing.get(key)||document.createElement('button');item.type='button';item.dataset.pickerKey=key;if(kind==='fuel')item.style.setProperty('--fuel-color',getComputedStyle(original).getPropertyValue('--fuel-color'));item.textContent=kind==='district'?(key==='전체'?'대전 전체':key):original.textContent;item.setAttribute('aria-pressed',String(kind==='fuel'&&key==='all'?!selected:original===selected));item.onclick=()=>{if(kind==='district'?key==='전체':key==='all'){resetOverall();if(kind==='fuel')fuelOpen=false;else districtOpen=false;state();return;}const live=[...source.querySelectorAll(selector)].find(node=>(kind==='district'?node.dataset.district:node.dataset.fuel)===key);live?.click();sync();};return item;});
   const nodes=items;
   if(nodes.length!==list.children.length||nodes.some((node,i)=>list.children[i]!==node))list.replaceChildren(...nodes);
   list.hidden=!open;wrap.classList.toggle('is-open',open);restore();
  }
  new MutationObserver(()=>{sync();schedule();}).observe(source,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','class']});
  return{wrap,button,list,sync,resetScroll(){scroll=0;list.scrollLeft=0;}};
 }
 const district=picker('district','대전 전체',districts,'[data-district]',()=>districts.querySelector('.active')),fuel=picker('fuel','유종',options,'[data-fuel]',()=>window.GasMapFuel.filterFuel?options.querySelector('[data-fuel="'+window.GasMapFuel.filterFuel+'"]'):null);
 toolbar.append(districts.closest('.district-summary'),district.wrap,options.closest('.map-fuel-reveal'),fuel.wrap,wash);
 const ruler=document.createElement('canvas').getContext('2d');
 function measure(node){const style=getComputedStyle(node),number=value=>parseFloat(value)||0;ruler.font=style.fontWeight+' '+Math.max(12,parseFloat(style.fontSize)||12)+'px '+style.fontFamily;let width=ruler.measureText(node.textContent.trim()).width+number(style.paddingLeft)+number(style.paddingRight)+number(style.borderLeftWidth)+number(style.borderRightWidth);const icon=node.querySelector('.cashback-switch');if(icon){const s=getComputedStyle(icon);width+=number(s.width)+number(s.marginLeft)+number(s.marginRight)+number(style.columnGap);}return Math.ceil(width)+2;}
 // Widths come from the content box, not device or pointer classification.
 // The original picker state and native source-button events remain independent.
 function filterPlan(available,cash,districtWidth,fuelWidth,washWidth,dButton,fButton,single,dOpen,fOpen){
  const gap=4,safety=12;
  const wrap=cash+districtWidth+washWidth+gap*2+safety<=available&&fuelWidth+safety<=available;
  const districtExpanded=wrap||cash+districtWidth+fButton+washWidth+gap*3+safety<=available;
  const fuelExpanded=districtExpanded&&(cash+districtWidth+fuelWidth+washWidth+gap*3+safety<=available||wrap);
  const dShown=!districtExpanded&&dOpen,fShown=!fuelExpanded&&fOpen;
  const inline=dShown!==fShown,rows=dShown&&fShown?3:1;
  return {districtExpanded,fuelExpanded,dShown,fShown,inline,rows,wrap:wrap&&fuelExpanded&&cash+districtWidth+fuelWidth+washWidth+gap*3+safety>available};
 }
 const total=nodes=>[...nodes].reduce((sum,node)=>sum+measure(node),0)+Math.max(0,nodes.length-1)*3;
 let layoutPending=false;
 function layout(){
  const style=getComputedStyle(host),available=Math.max(0,host.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0));
  const cash=Math.max(88,measure(toolbar.querySelector('[for=cashbackOnly]'))),d=Math.max(56,measure(district.button)),f=Math.max(46,measure(fuel.button)),w=Math.max(50,measure(wash));
  const districtItems=[...districts.querySelectorAll('[data-district]')],fuelItems=[...options.querySelectorAll('[data-fuel]')];
  const dw=Math.max(70,measure(districtItems[0]))+5*Math.max(44,...districtItems.slice(1).map(measure))+15,fw=fuelItems.length*Math.max(44,...fuelItems.map(measure))+Math.max(0,fuelItems.length-1)*3;
  const plan=filterPlan(available,cash,dw,fw,w,d,f,!!window.GasPreferences?.read()?.fuel,districtOpen,fuelOpen);
  host.dataset.restoredFilters='true';host.dataset.districtExpanded=String(plan.districtExpanded);host.dataset.fuelExpanded=String(plan.fuelExpanded);host.dataset.responsiveFilters=String(!plan.districtExpanded);
  toolbar.dataset.inlineChoices=String(plan.inline);toolbar.dataset.filterRows=String(plan.rows);toolbar.dataset.fuelEnabled='true';toolbar.dataset.compact='false';toolbar.dataset.homeFuelWrap='false';
  const both=plan.dShown&&plan.fShown;
  let columns,fColumn=3,wColumn=4;
  if(plan.inline){
   const compactCash=Math.max(88,cash-8),districtColumn=plan.districtExpanded?'minmax('+dw+'px,1fr)':d+'px';
   columns=plan.dShown?[compactCash+'px','minmax(0,1fr)',f+'px',w+'px']:[compactCash+'px',districtColumn,'minmax(0,1fr)',w+'px'];
  }else if(plan.districtExpanded){
   const count=1+6+(plan.fuelExpanded?6:1)+1,minimum=cash+dw+(plan.fuelExpanded?fw:f)+w+12,extra=Math.max(0,(available-minimum)/count);
   columns=[(cash+extra)+'px',(dw+6*extra)+'px',((plan.fuelExpanded?fw:f)+(plan.fuelExpanded?6:1)*extra)+'px',(w+extra)+'px'];
  }else columns=['minmax('+cash+'px,1.4fr)','minmax('+d+'px,1fr)','minmax('+f+'px,1fr)','minmax('+w+'px,1fr)'];
  toolbar.dataset.autoWrap=String(plan.wrap);
  if(plan.wrap)columns=[cash+'px','minmax(0,1fr)',w+'px'];
  toolbar.style.setProperty('--restored-columns',columns.join(' '));toolbar.style.setProperty('--restored-height',(plan.wrap?76:plan.rows*36+(plan.rows-1)*4)+'px');
  toolbar.style.setProperty('--restored-fuel-column',fColumn);toolbar.style.setProperty('--restored-wash-column',wColumn);
  toolbar.style.setProperty('--restored-district-list-column','1 / -1');toolbar.style.setProperty('--restored-district-list-row','2');
  toolbar.style.setProperty('--restored-fuel-list-column','1 / -1');toolbar.style.setProperty('--restored-fuel-list-row','3');
  toolbar.dataset.singleOpen=plan.inline?(plan.dShown?'district':'fuel'):'none';
  const location=document.getElementById('currentLocationButton'),search=host.querySelector('.search-row');
  host.style.setProperty('--filter-location-reserve',(Math.max(112,location?.offsetWidth||0)+8)+'px');
  if(search)host.style.setProperty('--filter-location-top',((search.offsetTop||8)+(search.offsetHeight||44)+44)+'px');
  wash.hidden=false;host.dataset.bothFilters=String(both);host.style.setProperty('--filter-location-both-top',(toolbar.offsetTop+toolbar.offsetHeight+4)+'px');
  // Desktop mounts this action inside search; mobile leaves it in mapViewport.
  // Measure against its actual positioning parent, excluding search bottom padding.
  if(location){location.dataset.bothFilters=String(both);if(both&&document.body.classList.contains('map-fullscreen')){const parent=location.offsetParent;location.style.setProperty('--filter-location-both-top',(toolbar.getBoundingClientRect().bottom-(parent?.getBoundingClientRect().top||0)-(parent?.clientTop||0)+(parent?.scrollTop||0)+4)+'px');}else location.style.removeProperty('--filter-location-both-top');}

 }
 function state(){
  // Do not close the other picker, including during resize and preference updates.
  toolbar.dataset.pickerState=districtOpen?(fuelOpen?'both':'district'):(fuelOpen?'fuel':'closed');
  district.sync();fuel.sync();layout();syncWash();
 }
 function schedule(){if(layoutPending)return;layoutPending=true;requestAnimationFrame(()=>{layoutPending=false;state();});}
 new ResizeObserver(schedule).observe(host);window.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
 new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']});
 window.addEventListener('gasmap:home-returned',()=>{districtOpen=false;fuelOpen=false;district.resetScroll();fuel.resetScroll();state();});
 window.addEventListener('gasmap:blank-map',()=>{districtOpen=false;fuelOpen=false;state();});window.addEventListener('gasmap:fuel-display',state);state();schedule();
})();
