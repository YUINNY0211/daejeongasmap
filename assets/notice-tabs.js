import {initPolicyDisplay} from './policy-display.js?v=20270101-navi-metrics';
export function initNoticeTabs(root){
 initPolicyDisplay(root);
 for(const group of root.querySelectorAll('[data-notice-tabs]')){
  if(group.dataset.tabsReady)continue;
  const buttons=[...group.querySelectorAll('[data-notice-tab]')],panels=[...group.querySelectorAll('[data-notice-panel]')];
  if(buttons.length!==panels.length||!buttons.length)continue;
  group.dataset.tabsReady='true';const list=group.querySelector('[data-tab-list]');list.setAttribute('role','tablist');
  function select(index,focus=false){buttons.forEach((button,i)=>{button.setAttribute('role','tab');button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;panels[i].setAttribute('role','tabpanel');});if(focus)buttons[index].focus();}
  for(const panel of panels){const items=[...panel.querySelectorAll('details')];const updates=items.filter(e=>e.dataset.updateDate);if(updates.length){const latest=[...updates].sort((a,b)=>b.dataset.updateDate.localeCompare(a.dataset.updateDate))[0];for(const item of updates)item.open=item===latest;}items.forEach(item=>item.addEventListener('toggle',()=>{if(item.open)items.forEach(other=>{if(other!==item)other.open=false;});}));}
  buttons.forEach((button,i)=>{button.addEventListener('click',()=>select(i));button.addEventListener('keydown',event=>{let n;if(event.key==='ArrowRight')n=(i+1)%buttons.length;else if(event.key==='ArrowLeft')n=(i+buttons.length-1)%buttons.length;else if(event.key==='Home')n=0;else if(event.key==='End')n=buttons.length-1;if(n!==undefined){event.preventDefault();select(n,true);}});});select(0);
  if(location.hash){const target=document.getElementById(location.hash.slice(1));if(target&&panels.some(p=>p.contains(target))){select(panels.findIndex(p=>p.contains(target)));if(target.tagName==='DETAILS')target.open=true;}}
 }
}
if(typeof document!=='undefined')initNoticeTabs(document);
