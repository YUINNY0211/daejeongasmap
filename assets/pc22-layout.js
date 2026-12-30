// Move existing nodes only on desktop. Comment anchors preserve the mobile order.
// Each page CSS owns its enable flag, allowing CSS-only, page-specific rollback.
(()=>{
 const desktop=matchMedia('(min-width:960px)');
 const enabled=scope=>desktop.matches&&getComputedStyle(document.documentElement).getPropertyValue('--pc22-'+scope).trim()==='1';
 const anchors=new Map();
 const logical=node=>node?.id==='fuelCalculator'?window.GasHomeCalculator?.homeNode||node:node;
 const positioned=node=>{if(node?.id==='fuelCalculator')window.dispatchEvent(new Event('gasmap:calculator-home-positioned'));};
 const remember=node=>{if(!anchors.has(node)){const marker=document.createComment('pc22-original');logical(node).before(marker);anchors.set(node,marker);}return node;};
 const restore=node=>{const marker=anchors.get(node);if(marker?.isConnected){marker.before(logical(node));positioned(node);}};
 const columns=(parent,name)=>{let box=parent.querySelector(':scope>.pc22-'+name+'-columns');if(!box){box=document.createElement('div');box.className='pc22-'+name+'-columns';for(let i=0;i<2;i++){const c=document.createElement('div');c.className='pc22-'+name+'-column';box.append(c);}parent.prepend(box);}return box;};
 const place=(parent,node)=>{if(node){remember(node);parent.append(logical(node));positioned(node);}};
 let oil=null,weather=null;
 function home(){
  const host=document.getElementById('driverInsights');if(!host)return;
  const newOil=host.querySelector(':scope>.oil-insight-banner'),newWeather=host.querySelector(':scope>.weather-wash-banner');
  if(newOil&&newOil!==oil){if(oil){anchors.get(oil)?.remove();anchors.delete(oil);oil.remove();}oil=newOil;}
  if(newWeather&&newWeather!==weather){if(weather){anchors.get(weather)?.remove();anchors.delete(weather);weather.remove();}weather=newWeather;}
  const ids=['fuelTripComparison','fuelCalculator','ontongFaqHighlights','feedbackLookupHome','feedback'];
  let box=document.querySelector('.pc22-home-columns');
  if(enabled('main')){
   if(!box){box=columns(host.parentElement,'home');host.before(box);}
   const [left,right]=box.children;left.classList.add('desktop-home-left');right.classList.add('desktop-home-right');
   // Keep the approved independent columns; mobile uses only the original anchors.
   box.classList.remove('pc22-home-sequence');
   [oil,document.getElementById('fuelTripComparison'),document.getElementById('ontongFaqHighlights')].forEach(n=>place(left,n));
   [weather,document.getElementById('fuelCalculator'),document.getElementById('feedbackLookupHome'),document.getElementById('feedback')].forEach(n=>place(right,n));
  }else if(box){[oil,weather,...ids.map(id=>document.getElementById(id))].filter(Boolean).forEach(restore);box.remove();}
 }
 function weatherPage(){
  const content=document.querySelector('#washWeatherData .wd-content');if(!content)return;
  let box=content.querySelector(':scope>.pc22-weather-columns');
  const nodes=['.wd-current','.wd-hour-card','.wd-week','.wd-advice','.wd-metrics','.wd-air'].map(s=>content.querySelector(s));
  if(enabled('weather')){box=box||columns(content,'weather');const [left,right]=box.children;nodes.slice(0,3).forEach(n=>place(left,n));nodes.slice(3).forEach(n=>place(right,n));}
  else if(box){nodes.filter(Boolean).forEach(restore);box.remove();}
 }
 function lowest(){
  const main=document.querySelector('.lowest-wrap');if(!main)return;
  let box=main.querySelector(':scope>.pc22-lowest-left');
  const nodes=['.lowest-section-heading','#lowestRoll','#lowestRollTabs'].map(s=>main.querySelector(s));
  if(enabled('lowest')){if(!box){box=document.createElement('div');box.className='pc22-lowest-left';nodes[0].before(box);}nodes.forEach(n=>place(box,n));}
  else if(box){nodes.filter(Boolean).forEach(restore);box.remove();}
 }
 function sync(){home();weatherPage();lowest();}
 desktop.addEventListener('change',sync);
 let pending=false;window.addEventListener('resize',()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;sync();});});
 for(const id of ['driverInsights','washWeatherData']){const host=document.getElementById(id);if(host)new MutationObserver(sync).observe(host,{childList:true});}
 sync();
})();
