import {validateMetric,DIMENSIONS} from './metrics-contract.js?v=20270101-navi-metrics';
// No visitor ID/cookie/third party. Optional date-only storage needs explicit opt-in.
let enabled=false,pending=[],sending=null,retry=null,observeVisits=null;
const batchId=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
function record(metric,dimension=''){
 if(!['favorite_add','settings_save','coupang_click'].includes(metric))try{window.GasGA4?.recordMetric(metric);}catch{}
 if(!enabled||['address_copy','phone_request'].includes(metric))return;
 try{const event=validateMetric({metric,dimension});if(pending.length<100)pending.push(event);if(['route_request','phone_request','opinet_request','coupang_click'].includes(metric))flush();}catch{}
}
async function flush(force=false){
 if(!enabled||sending||!force&&document.visibilityState==='hidden')return;
 const batch=retry||{batchId:batchId(),createdAt:Date.now(),events:pending.splice(0,20)};
 if(!batch.events.length)return;
 if(Date.now()-batch.createdAt>600000){retry=null;return;}
 sending=true;
 try{const r=await fetch('/api/metrics/batch',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(batch),keepalive:true});if(r.ok)retry=null;else if(r.status>=500)retry=batch;else retry=null;}catch{retry=batch;}finally{sending=false;}
}
window.GasMetrics={record,flush};
async function init(){
 if(window.GasOperatorMode?.excluded===true)return;
 let config;
 try{const r=await fetch('/api/metrics/config',{cache:'no-store',credentials:'same-origin'});if(!r.ok)return;config=await r.json();enabled=config.enabled===true;}catch{return;}
 if(!enabled)return;
 if(config.visitClassificationEnabled||config.homeLaunchEnabled){const {collectVisitObservation}=await import('./visit-observation.js');observeVisits=()=>collectVisitObservation(config).catch(()=>{});observeVisits();}
 // One activation listener per event type; iframe contents/purchases are never observed.
 const productClick=event=>{if(event.defaultPrevented||event.type==='auxclick'&&event.button!==1)return;const a=event.target.closest?.('a[data-coupang-product]');if(a&&a.hostname==='link.coupang.com')record('coupang_click',a.dataset.coupangProduct);};
 document.addEventListener('click',productClick);document.addEventListener('auxclick',productClick);
 const page=location.pathname.split('/').filter(Boolean)[0]?.replace(/\.html$/,'');
 if(DIMENSIONS.page.includes(page))record('info_page',page);
 document.addEventListener('click',event=>{
  const target=event.target.closest?.('a.phone-link,a[href="https://www.opinet.co.kr"],#dockMenu,#menuToggle,[data-install-guide],.faq-item summary');
  if(!target||event.defaultPrevented)return;
  if(target.matches('a.phone-link'))record('phone_request');
  else if(target.matches('a[href="https://www.opinet.co.kr"]'))record('opinet_request');
  else if(target.matches('#dockMenu,#menuToggle'))record('menu_open');
  else if(target.matches('[data-install-guide]'))record('install_guide');
 });
 document.addEventListener('toggle',event=>{if(!event.target.matches?.('.faq-item')||!event.target.open)return;const id=event.target.id?.match(/faq-(\d+)/)?.[1]||(page==='faq'?String([...document.querySelectorAll('.faq-item')].indexOf(event.target)+1):null);if(id)record('faq_item',id);},true);
 const panel=document.getElementById('stationPanel');let visibleKey='';
 if(panel)new MutationObserver(()=>{const key=panel.hidden?'':panel.dataset.stationId||'';if(key&&key!==visibleKey)record('station_detail',key);visibleKey=key;}).observe(panel,{attributes:true,attributeFilter:['hidden','data-station-id']});
 setInterval(()=>{flush();observeVisits?.();},5000);
 document.addEventListener('visibilitychange',()=>flush(document.visibilityState==='hidden'));
 window.addEventListener('pagehide',()=>flush(true));
}
init();
