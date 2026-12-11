// Upper-filter presentation only; original controls and filter events own all values.
(()=>{
 const host=document.getElementById('search-section'),toolbar=host.querySelector('.map-filter-toolbar'),districts=document.getElementById('districts'),options=document.getElementById('mapFuelOptions'),display=document.getElementById('fuelDisplay');
 toolbar.querySelector('[for=cashbackOnly]').after(districts.closest('.district-summary'));
 // Reuse the original whole-region action for an explicitly repeated district choice.
 districts.addEventListener('click',event=>{const item=event.target.closest('[data-district]');if(item&&item.dataset.district!=='전체'&&item.classList.contains('active')){event.preventDefault();event.stopImmediatePropagation();districts.querySelector('[data-district="전체"]')?.click();}},true);
 const desktop=matchMedia('(hover:hover) and (pointer:fine)');
 if(desktop.matches){host.dataset.responsiveFilters='false';return;}
 const media=matchMedia('(max-width:767px), (hover:none) and (pointer:coarse)');
 const responsive=()=>!desktop.matches&&media.matches;
 let districtOpen=false,fuelOpen=false,rowAnimationTimer;
 const isOpen=kind=>kind==='district'?districtOpen:fuelOpen;
 function picker(kind,label,source,selector,current){
  const wrap=document.createElement('div');wrap.className='mobile-picker mobile-'+kind+'-picker';
  const button=document.createElement('button');button.type='button';button.className='mobile-picker-toggle';
  const list=document.createElement('div');list.className='mobile-picker-list';list.id='mobile-'+kind+'-list';list.setAttribute('role','group');list.setAttribute('aria-label',label+' 목록');button.setAttribute('aria-controls',list.id);list.hidden=true;wrap.append(button,list);
  let scroll=0,restoring=false,lastWidth=0,previousOpen=false,openAnimationTimer;
  list.addEventListener('scroll',()=>{if(!restoring&&list.clientWidth===lastWidth)scroll=list.scrollLeft;},{passive:true});
  function restore(){restoring=true;lastWidth=list.clientWidth;list.scrollLeft=scroll;requestAnimationFrame(()=>requestAnimationFrame(()=>{restoring=false;}));}
  new ResizeObserver(restore).observe(list);
  function close(){if(kind==='district')districtOpen=false;else fuelOpen=false;state();}
  button.onclick=()=>{if(!responsive())return;const selected=current(),hasSelection=kind==='district'?selected&&selected.dataset.district!=='전체':!!selected;if(hasSelection){if(kind==='district'){districtOpen=false;districts.querySelector('[data-district="전체"]')?.click();}else{fuelOpen=false;window.GasMapFuel.resetFuelForHome();}}else if(kind==='district')districtOpen=!districtOpen;else fuelOpen=!fuelOpen;state();};
  function sync(){
   if(isOpen(kind)&&!restoring&&list.clientWidth===lastWidth)scroll=list.scrollLeft;
   const selected=current(),open=isOpen(kind),value=kind==='district'?(selected?.dataset.district==='전체'?null:selected?.dataset.district):(selected?.textContent||null);
   if(open!==previousOpen){clearTimeout(openAnimationTimer);if(open){wrap.dataset.enter='true';openAnimationTimer=setTimeout(()=>{delete wrap.dataset.enter;},180);}else delete wrap.dataset.enter;previousOpen=open;}
   const text=document.createElement('span');text.className='mobile-picker-label';text.textContent=open?label:(value||label);
   button.replaceChildren(text);button.title=value?label+' · '+value:label;button.setAttribute('aria-label',label+' 선택'+(value?' · '+value:''));button.setAttribute('aria-expanded',String(open));
   const existing=new Map([...list.querySelectorAll('[data-picker-key]')].map(item=>[item.dataset.pickerKey,item]));
   const items=[...source.querySelectorAll(selector)].filter(original=>kind!=='district'||original.dataset.district!=='전체').map(original=>{const key=kind==='district'?original.dataset.district:original.dataset.fuel,item=existing.get(key)||document.createElement('button');item.type='button';item.dataset.pickerKey=key;item.textContent=kind==='district'?key:original.textContent;item.setAttribute('aria-pressed',String(original===selected));item.onclick=()=>{const live=[...source.querySelectorAll(selector)].find(node=>(kind==='district'?node.dataset.district:node.dataset.fuel)===key);live?.click();sync();};return item;});
   const nodes=items;
   if(nodes.length!==list.children.length||nodes.some((node,i)=>list.children[i]!==node))list.replaceChildren(...nodes);
   list.hidden=!open;wrap.classList.toggle('is-open',open);restore();
  }
  new MutationObserver(sync).observe(source,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','class']});
  return{wrap,button,list,sync,resetScroll(){scroll=0;list.scrollLeft=0;}};
 }
 const district=picker('district','대전 전체',districts,'[data-district]',()=>districts.querySelector('.active')),fuel=picker('fuel','유종',options,'[data-fuel]',()=>options.querySelector('[aria-pressed=true]'));
 toolbar.append(district.wrap,fuel.wrap);
 const ruler=document.createElement('canvas').getContext('2d');
 function measure(node){const style=getComputedStyle(node),number=value=>parseFloat(value)||0;ruler.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;let width=ruler.measureText(node.textContent.trim()).width+number(style.paddingLeft)+number(style.paddingRight)+number(style.borderLeftWidth)+number(style.borderRightWidth);const icon=node.querySelector('.cashback-switch');if(icon){const s=getComputedStyle(icon);width+=number(s.width)+number(s.marginLeft)+number(s.marginRight)+number(style.columnGap);}return Math.ceil(width)+2;}
 function layout(){if(!responsive())return;const home=!document.body.classList.contains('map-fullscreen'),style=getComputedStyle(host),padding=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0),cash=measure(toolbar.querySelector('[for=cashbackOnly]')),price=measure(toolbar.querySelector('[for=fuelDisplay]')),d=Math.max(44,measure(district.button)),f=Math.max(44,measure(fuel.button)),gap=4,available=Math.min(host.clientWidth-padding,home?document.getElementById('mapViewport').clientWidth:Infinity);
  const full=control=>[...control.list.children].reduce((sum,node)=>sum+node.offsetWidth,0)+Math.max(0,control.list.children.length-1)*3;
  toolbar.style.setProperty('--cash-width',cash+'px');toolbar.style.setProperty('--price-width',price+'px');toolbar.style.setProperty('--district-width',d+'px');toolbar.style.setProperty('--fuel-width',f+'px');toolbar.style.setProperty('--switch-width',Math.max(cash,price)+'px');toolbar.style.setProperty('--opener-width',Math.max(d,f)+'px');
  const minimumChoices=control=>[...control.list.children].slice(0,2).reduce((sum,node)=>sum+Math.max(44,node.offsetWidth),0)+3+16;
  const compact=available<cash+price+d+f+minimumChoices(district)+minimumChoices(fuel)+gap*5,homeFuelWrap=home&&fuelOpen&&!districtOpen&&available<cash+d+price+f+44+gap*4;toolbar.dataset.compact=String(compact);toolbar.dataset.fuelEnabled=String(window.GasMapFuel.enabled);toolbar.dataset.homeFuelWrap=String(homeFuelWrap);
  let width=Math.min(470,available);if(districtOpen&&fuelOpen)width=compact?width:Math.min(available,cash+price+d+f+full(district)+full(fuel)+gap*5);else if(districtOpen)width=Math.min(available,cash+d+(window.GasMapFuel.enabled?f:price)+full(district)+gap*3);else if(fuelOpen&&!homeFuelWrap)width=Math.min(available,cash+d+price+f+full(fuel)+gap*4);
  toolbar.style.width=width+'px';
 }
 let wasEnabled=window.GasMapFuel.enabled;
 function state(){const enabled=window.GasMapFuel.enabled;if(!enabled)fuelOpen=false;host.dataset.responsiveFilters=String(responsive());const next=districtOpen?(fuelOpen?'both':'district'):(fuelOpen?'fuel':'closed');if(toolbar.dataset.pickerState!==next){clearTimeout(rowAnimationTimer);if(next==='both'){toolbar.dataset.enteringRow='true';rowAnimationTimer=setTimeout(()=>{delete toolbar.dataset.enteringRow;},180);}else delete toolbar.dataset.enteringRow;}toolbar.dataset.pickerState=next;district.sync();fuel.sync();fuel.wrap.classList.toggle('is-disabled',!enabled);fuel.button.classList.toggle('is-disabled',!enabled);fuel.button.inert=!enabled;fuel.button.setAttribute('aria-hidden',String(!enabled));layout();if(enabled&&!wasEnabled&&responsive()&&!matchMedia('(prefers-reduced-motion:reduce)').matches)fuel.button.animate([{opacity:0},{opacity:1}],{duration:160});wasEnabled=enabled;}
 new ResizeObserver(layout).observe(host);
 window.addEventListener('gasmap:home-returned',()=>{if(!responsive())return;districtOpen=false;fuelOpen=false;if(!display.checked)display.click();district.resetScroll();fuel.resetScroll();state();});
 window.addEventListener('gasmap:fuel-display',state);media.addEventListener('change',state);desktop.addEventListener('change',state);state();
})();
