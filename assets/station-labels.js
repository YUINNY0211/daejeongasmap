// Shared name placement for original and price pins; station coordinates stay unchanged.
(()=>{
 const overlap=(a,b)=>a.left<b.right+5&&a.right>b.left-5&&a.top<b.bottom+5&&a.bottom>b.top-5;
 function layout(map,host){
  const area=host.getBoundingClientRect(),zoom=map.getZoom();if(!(area.width>0&&area.height>0))return;
  const close=zoom>=18,scales=[1,1.2,1.35,1.45,1.5,1.65],level=Math.max(0,Math.min(5,zoom-12)),lo=Math.floor(level),scale=scales[lo]+(scales[Math.min(5,lo+1)]-scales[lo])*(level-lo);
  host.style.setProperty('--pin-scale',scale);
  if(window.GasMapFuel?.enabled)window.GasMapFuel.settlePricePins?.(host);
  const pins=[...host.querySelectorAll('.pin')],placed=[];
  const points=pins.map(pin=>{const r=pin.getBoundingClientRect(),priced=pin.classList.contains('price-pin');return {pin,priced,r,x:r.left+(priced?45:12),y:r.top+(priced?18:29-17*scale)};});
  const boxes=points.map(p=>({pin:p.pin,priced:p.priced,left:p.x-(p.priced?45:13.5*scale),right:p.x+(p.priced?45:13.5*scale),top:p.y-(p.priced?18:13.5*scale),bottom:p.y+(p.priced?18:13.5*scale)}));
  for(const p of points){if(p.priced)continue;
   const visual=p.pin.querySelector('.pin-visual');if(visual)visual.style.transform='scale('+scale+')';
   const room=points.filter(o=>o!==p).reduce((n,o)=>Math.min(n,Math.max(Math.abs(o.x-p.x),Math.abs(o.y-p.y))*.85),56);
   p.pin.style.setProperty('--pin-hit',Math.max(27*scale,Math.min(44+Math.max(0,zoom-13)*3,56,room))+'px');
  }
  points.sort((a,b)=>Number(b.pin.classList.contains('sel'))-Number(a.pin.classList.contains('sel'))||a.pin.textContent.localeCompare(b.pin.textContent));
  const limit=zoom<13?0:zoom<16?Math.max(4,Math.floor(area.width/110)):Infinity;let count=0;
  for(const p of points){
   const {pin,priced,r}=p,label=pin.querySelector('b');if(!label)continue;
   const selected=pin.classList.contains('sel');pin.classList.remove('label-visible');
   if(!selected&&(((priced||window.GasMapFuel?.enabled)&&zoom<15)||count>=limit))continue;
   if(r.right<=area.left||r.left>=area.right||r.bottom<=area.top||r.top>=area.bottom)continue;
   label.title=label.textContent;pin.classList.toggle('label-full',zoom>=16||selected);
   label.style.setProperty('--label-max',Math.max(40,Math.min(zoom>=16?280:140,area.width-16))+'px');
   // Hidden price labels have display:none; make them measurable first.
   pin.classList.add('label-visible');label.style.transform='none';
   const w=label.offsetWidth,h=label.offsetHeight,own=boxes.find(b=>b.pin===pin);if(!(w>0&&h>0)){pin.classList.remove('label-visible');continue;}
   const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
   const above=[p.x-w/2,own.top-h-7],below=[p.x-w/2,own.bottom+7];
   const positions=[...(priced?[below,above]:[above,below]),[own.right+7,p.y-h/2],[own.left-w-7,p.y-h/2]];
   let chosen=null;
   for(const [x,y] of positions){const left=clamp(x,area.left+4,area.right-w-4),top=clamp(y,area.top+4,area.bottom-h-4),box={left,right:left+w,top,bottom:top+h};
    // Close zoom retains every on-screen name. Other levels try multiple sides
    // before suppressing overlaps, and exclude the pin itself from collision tests.
    const priceBlocked=boxes.some(b=>b.pin!==pin&&b.priced&&overlap(box,b));
    if(!priceBlocked&&(close||selected||(!placed.some(b=>overlap(box,b))&&!boxes.some(b=>b.pin!==pin&&overlap(box,b))))){chosen=box;break;}
   }
   if(!chosen){pin.classList.remove('label-visible');continue;}
   label.style.left=(chosen.left-r.left)+'px';label.style.top=(chosen.top-r.top)+'px';
   label.style.setProperty('--tail-left',clamp(p.x-chosen.left-4,7,w-13)+'px');placed.push(chosen);count++;
  }
  window.GasTop5?.layout(map,host);
 }
 window.GasStationLabels={layout};
 window.installStationLabels=function(map){
  const host=document.getElementById('map');if(host.__stationLabels)return host.__stationLabels;
  let timer,frame;const update=()=>{frame=requestAnimationFrame(()=>layout(map,host));};
  const schedule=()=>{clearTimeout(timer);cancelAnimationFrame(frame);timer=setTimeout(update,40);};
  const mutation=new MutationObserver(schedule);mutation.observe(host,{childList:true,subtree:true});
  const resize=window.ResizeObserver?new window.ResizeObserver(schedule):null;resize?.observe(host);
  naver.maps.Event.addListener(map,'idle',schedule);naver.maps.Event.addListener(map,'zoom_changed',schedule);
  window.addEventListener('gasmap:markers-rendered',schedule);document.fonts?.ready?.then(schedule);
  host.__stationLabels={schedule};schedule();return host.__stationLabels;
 };
})();
