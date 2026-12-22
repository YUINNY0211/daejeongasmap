// Local preview only. The arrow scrolls this list; it never selects a fuel.
// Pointer feedback also works while mobile browsers defer their :active state.
(()=>{
 let pressed=null;const clear=()=>{pressed?.removeAttribute('data-local-pressed');pressed?.style.removeProperty('--local-press-bg');pressed=null;};
 document.addEventListener('pointerdown',e=>{clear();if(!e.isPrimary||e.button!==0)return;let target=e.target.closest('.fuel-calculator .calc-primary,#top5Play,#lowestPlay,[data-roll-toggle],#allRefresh,#allMore,#allCollapse');const title=e.target.closest('.fuel-calculator .calc-title');if(title){const arrow=title.querySelector('.calc-arrow'),r=arrow?.getBoundingClientRect();if(r&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)target=arrow;}if(target&&!target.disabled){pressed=target;const bg=getComputedStyle(target).backgroundColor;target.style.setProperty('--local-press-bg',bg==='rgba(0, 0, 0, 0)'?'#fff':bg);target.setAttribute('data-local-pressed','');}},{passive:true});
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,clear,{passive:true});
 document.addEventListener('scroll',clear,{passive:true,capture:true});window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);
})();
(()=>{
 const options=document.getElementById('mapFuelOptions'),reveal=options?.parentElement;if(!options||!reveal)return;
 const button=document.createElement('button');button.type='button';button.className='map-fuel-scroll-next';button.textContent='›';button.setAttribute('aria-label','오른쪽 유종 더 보기');button.setAttribute('aria-controls','mapFuelOptions');reveal.append(button);
 button.onclick=()=>{const edge=options.getBoundingClientRect().left,tab=[...options.children].find(item=>item.getBoundingClientRect().right>edge+1);if(tab)options.scrollBy({left:tab.getBoundingClientRect().width+(parseFloat(getComputedStyle(options).columnGap)||0),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});};
 const update=()=>{button.disabled=!reveal.classList.contains('is-open')||options.scrollWidth-options.clientWidth-options.scrollLeft<=2;};
 options.addEventListener('scroll',update,{passive:true});new ResizeObserver(update).observe(options);new MutationObserver(update).observe(reveal,{attributes:true,attributeFilter:['class']});update();
})();
