// Native scrolling inside a temporary overlay; restore the exact prior page position.
export function lockOverlayScroll(surface){
 const body=document.body,html=document.documentElement,x=window.scrollX,y=window.scrollY;
 const props=['position','top','left','right','width','overflow'],saved=props.map(k=>[k,body.style.getPropertyValue(k),body.style.getPropertyPriority(k)]),overflow=[html.style.getPropertyValue('overflow'),html.style.getPropertyPriority('overflow')];
 Object.assign(body.style,{position:'fixed',top:-y+'px',left:-x+'px',right:'0',width:'100%',overflow:'hidden'});html.style.overflow='hidden';
 const outside=e=>{if(!surface.contains(e.target)&&(!e.touches||e.touches.length===1))e.preventDefault();};
 document.addEventListener('touchmove',outside,{passive:false});document.addEventListener('wheel',outside,{passive:false});
 let released=false;return ()=>{if(released)return;released=true;document.removeEventListener('touchmove',outside);document.removeEventListener('wheel',outside);for(const[k,v,p]of saved)if(v)body.style.setProperty(k,v,p);else body.style.removeProperty(k);if(overflow[0])html.style.setProperty('overflow',...overflow);else html.style.removeProperty('overflow');window.scrollTo(x,y);};
}
export function containNativeScroll(surface){
 let touchY=null;
 surface.addEventListener('touchstart',e=>{touchY=e.touches[0]?.clientY??null;e.stopPropagation();},{passive:true});
 surface.addEventListener('touchmove',e=>{e.stopPropagation();if(e.touches.length!==1||touchY===null)return;const y=e.touches[0].clientY,dy=y-touchY;touchY=y;if((surface.scrollTop<=0&&dy>0)||(surface.scrollTop+surface.clientHeight>=surface.scrollHeight-1&&dy<0))e.preventDefault();},{passive:false});
 surface.addEventListener('wheel',e=>{e.stopPropagation();if((surface.scrollTop<=0&&e.deltaY<0)||(surface.scrollTop+surface.clientHeight>=surface.scrollHeight-1&&e.deltaY>0))e.preventDefault();},{passive:false});
}
export function bindModalPickers(root,onChange){
 const entries=[...root.querySelectorAll('[data-stage-toggle]')].map(button=>({button,menu:button.nextElementSibling,parent:button.parentElement}));let active=null,release=null;
 function close(){if(!active)return;const{button,menu,parent}=active;menu.hidden=true;button.setAttribute('aria-expanded','false');parent.append(menu);active=null;release?.();release=null;}
 function position(){if(!active)return;const{button,menu}=active,r=button.getBoundingClientRect(),v=window.visualViewport,left=v?.offsetLeft||0,top=v?.offsetTop||0,width=v?.width||innerWidth,height=v?.height||innerHeight,below=top+height-r.bottom-12,above=r.top-top-12,up=below<140&&above>below,w=Math.min(r.width,Math.max(1,width-16));
  menu.classList.remove('opens-up');menu.style.width=w+'px';menu.style.left=Math.max(left+8,Math.min(left+width-w-8,r.left))+'px';menu.style.maxHeight=Math.max(1,Math.min(240,up?above:below))+'px';menu.style.top=(up?'auto':r.bottom+4+'px');menu.style.bottom=up?Math.max(8,innerHeight-r.top+4)+'px':'auto';
 }
 function open(entry){const opening=active!==entry;close();if(!opening)return;active=entry;const{button,menu}=entry;document.body.append(menu);menu.classList.add('settings-number-menu');menu.hidden=false;menu.tabIndex=-1;button.setAttribute('aria-expanded','true');release=lockOverlayScroll(menu);position();const selected=menu.querySelector('[aria-selected="true"]');if(selected)menu.scrollTop=Math.max(0,selected.offsetTop-(menu.clientHeight-selected.offsetHeight)/2);menu.focus({preventScroll:true});}
 function keydown(e,entry){const{button,menu}=entry,options=[...menu.children];if(e.key==='Escape'){e.preventDefault();close();button.focus({preventScroll:true});}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();if(active!==entry)open(entry);let i=options.indexOf(document.activeElement);i=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[i]?.focus({preventScroll:true});options[i]?.scrollIntoView({block:'nearest'});}else if(e.key==='Tab')close();}
 for(const entry of entries){const{button,menu}=entry;containNativeScroll(menu);button.addEventListener('click',()=>open(entry));button.addEventListener('keydown',e=>keydown(e,entry));menu.addEventListener('keydown',e=>keydown(e,entry));menu.addEventListener('click',e=>{const option=e.target.closest('[data-stage-value]');if(!option)return;const key=option.dataset.stageKey,value=option.dataset.stageValue;e.stopPropagation();close();onChange(key,value);button.focus({preventScroll:true});});}
 document.addEventListener('pointerdown',e=>{if(active&&!active.button.contains(e.target)&&!active.menu.contains(e.target))close();});
 window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);window.visualViewport?.addEventListener('scroll',position);window.addEventListener('pagehide',close);return close;
}
