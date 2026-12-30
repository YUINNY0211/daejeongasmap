// Authenticated operator route only. No cookie, IP rule, visitor ID or storage.
(()=>{
 const prefix='/ops/map';
 if(!location.pathname.startsWith(prefix)||!document.querySelector('meta[name="gasmap-operator-mode"][content="excluded"]'))return;
 const pages=/^\/(?:index\.html|faq(?:\.html|\/)?|(?:about|car-washes|membership|cashback-guide|contact|notice|privacy|sources|terms|updates|oil-outlook|wash-weather|ontong|lowest|fuel-trends|station-prices|my-settings|fuel-news)\/?|notice\/current-location\/?)?$/;
 function url(value){const u=new URL(value,location.href);if(u.origin===location.origin&&pages.test(u.pathname))u.pathname=prefix+u.pathname;return u.href;}
 window.GasOperatorMode=Object.freeze({excluded:true,url});
 window.GasMetrics=Object.freeze({record(){},flush(){}});
 window.GasGA4=Object.freeze({recordMetric(){},feature(){},enabled:false});
 window.gtag=()=>{};
 const fetchOriginal=window.fetch.bind(window);
 window.fetch=(input,init)=>{
  const u=new URL(input instanceof Request?input.url:input,location.href);
  if(u.origin===location.origin&&u.pathname.startsWith('/api/')){
   u.pathname=prefix+u.pathname;
   const request=new Request(u,new Request(input instanceof Request?input:new URL(input,location.href),init));
   // Public readers may omit credentials; this rewritten path requires Access auth.
   return fetchOriginal(new Request(request,{credentials:'same-origin'}));
  }
  return fetchOriginal(input,init);
 };
 const beaconOriginal=navigator.sendBeacon?.bind(navigator);
 if(beaconOriginal)navigator.sendBeacon=(value,data)=>{const u=new URL(value,location.href);if(u.hostname.endsWith('cloudflareinsights.com')||u.origin===location.origin&&/^\/(?:cdn-cgi\/rum|api\/metrics\/)/.test(u.pathname))return true;return beaconOriginal(value,data);};
 document.addEventListener('click',event=>{const a=event.target.closest?.('a[href]');if(a&&!a.hasAttribute('download'))a.href=url(a.href);},true);
 document.addEventListener('submit',event=>{if(event.target instanceof HTMLFormElement)event.target.action=url(event.target.action);},true);
 for(const method of ['pushState','replaceState']){const original=history[method].bind(history);history[method]=(state,unused,value)=>original(state,unused,value==null?value:url(value));}
})();
