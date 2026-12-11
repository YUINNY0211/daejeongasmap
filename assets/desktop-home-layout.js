// Move existing home cards only on desktop. Their state and handlers stay attached.
(()=>{
 const desktop=matchMedia('(min-width:768px) and (hover:hover) and (pointer:fine)');
 const main=document.querySelector('main.wrap'),calculator=document.getElementById('fuelCalculator'),top5=document.getElementById('top5'),lookup=document.getElementById('feedbackLookupHome'),feedback=document.getElementById('feedback');
 if(!main||!calculator||!top5||!lookup||!feedback)return;
 const slots=new Map();
 for(const node of [calculator,top5,lookup,feedback]){const slot=document.createComment('desktop-layout-original-'+node.id);node.before(slot);slots.set(node,slot);}
 const lower=document.createElement('div');lower.className='desktop-home-lower';
 const left=document.createElement('div');left.className='desktop-home-left';
 const right=document.createElement('div');right.className='desktop-home-right';lower.append(left,right);
 const controls=document.getElementById('search-section'),nearby=document.getElementById('currentLocationButton'),nearbySlot=document.createComment('desktop-nearby-original');nearby.before(nearbySlot);
 let applied=false,defaultOpened=false,mobileExpanded=false;
 function openDesktopDefault(){
  if(!applied||defaultOpened||calculator.parentElement!==left)return;
  const arrow=calculator.querySelector('.calc-arrow');if(!arrow)return;
  defaultOpened=true;if(!calculator.classList.contains('is-open'))arrow.click();
 }
 function homeMarker(){const walker=document.createTreeWalker(main,NodeFilter.SHOW_COMMENT);let node;while(node=walker.nextNode())if(node.data==='calculator-home')return node;return null;}
 function sync(){
  if(desktop.matches===applied)return;
  const marker=homeMarker();
  if(desktop.matches){
   mobileExpanded=calculator.classList.contains('is-open');defaultOpened=false;
   slots.get(calculator).before(top5,lower);
   if(marker)left.append(marker);
   if(calculator.parentElement===main)left.append(calculator);
   right.append(lookup,feedback);controls.append(nearby);
  }else{
   // A station comparison can temporarily own the form; restore only its home anchor.
   if(marker)slots.get(calculator).after(marker);
   if(calculator.parentElement===left)(marker||slots.get(calculator)).after(calculator);
   for(const node of [top5,lookup,feedback])slots.get(node).after(node);
   nearbySlot.after(nearby);
   if(calculator.parentElement===main&&calculator.classList.contains('is-open')!==mobileExpanded)calculator.querySelector('.calc-arrow')?.click();
   lower.remove();
  }
  applied=desktop.matches;
  openDesktopDefault();
 }
 window.addEventListener('gasmap:calculator-rendered',openDesktopDefault);
 desktop.addEventListener('change',sync);sync();
})();
