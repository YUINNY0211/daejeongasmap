// Keep browser page zoom separate from the SDK's gestures on the map surface.
// Do not stop propagation: Naver's touch/pointer handlers still receive input.
(() => {
 const surface=document.getElementById('map');
 if(!surface)return;
 const preventPageGesture=event=>{if(event.cancelable)event.preventDefault();};
 // Safari gesture events are a fallback alongside the scoped touch-action rule.
 surface.addEventListener('gesturestart',preventPageGesture,{passive:false});
 surface.addEventListener('gesturechange',preventPageGesture,{passive:false});
})();
