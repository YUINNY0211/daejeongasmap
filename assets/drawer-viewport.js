import {lockOverlayScroll,containNativeScroll} from './scroll-overlay.js?v=20261222-post-device';
export function drawerPeekHeight(sourceTop,sourceHeight,borderBottom=0){return sourceTop+sourceHeight*.4+borderBottom;}
export function manageDrawerViewport(drawer){
 let release=null;containNativeScroll(drawer);
 function layout(){if(drawer.hidden)return;const v=window.visualViewport;drawer.style.setProperty('--drawer-viewport-height',(v?.height||innerHeight)+'px');drawer.style.setProperty('--drawer-viewport-top',(v?.offsetTop||0)+'px');
  if(matchMedia('(max-width:767px), (pointer:coarse)').matches){const source=drawer.querySelector('[data-menu-key="sources"]');if(source){const top=source.getBoundingClientRect().top-drawer.getBoundingClientRect().top+drawer.scrollTop,border=parseFloat(getComputedStyle(drawer).borderBottomWidth)||0;drawer.style.setProperty('--drawer-peek-height',drawerPeekHeight(top,source.getBoundingClientRect().height,border)+'px');}}
  else drawer.style.removeProperty('--drawer-peek-height');
 }
 function sync(){if(drawer.hidden){release?.();release=null;return;}if(!release){drawer.scrollTop=0;release=lockOverlayScroll(drawer);}layout();}
 new MutationObserver(sync).observe(drawer,{attributes:true,attributeFilter:['hidden','class']});window.addEventListener('resize',layout);window.visualViewport?.addEventListener('resize',layout);window.visualViewport?.addEventListener('scroll',layout);window.addEventListener('pagehide',()=>{release?.();release=null;});sync();
}
