// Move existing nodes only on desktop. Comment anchors preserve the mobile order.
// Each page CSS owns its enable flag, allowing CSS-only, page-specific rollback.
(()=>{
 const desktop=matchMedia('(min-width:1100px) and (hover:hover) and (pointer:fine)');
 const enabled=scope=>desktop.matches&&getComputedStyle(document.documentElement).getPropertyValue('--pc22-'+scope).trim()==='1';
 const anchors=new Map();
 const remember=node=>{if(!anchors.has(node)){const marker=document.createComment('pc22-original');node.before(marker);anchors.set(node,marker);}return node;};
 const restore=node=>{const marker=anchors.get(node);if(marker?.isConnected&&node.nextSibling!==marker)marker.before(node);};
 const columns=(parent,name)=>{let box=parent.querySelector(':scope>.pc22-'+name+'-columns');if(!box){box=document.createElement('div');box.className='pc22-'+name+'-columns';for(let i=0;i<2;i++){const c=document.createElement('div');c.className='pc22-'+name+'-column';box.append(c);}parent.prepend(box);}return box;};
 const place=(parent,node)=>{if(node)parent.append(remember(node));};
 let oil=null,weather=null;
 function home(){
  const host=document.getElementById('driverInsights');if(!host)return;
  const newOil=host.querySelector(':scope>.oil-insight-banner'),newWeather=host.querySelector(':scope>.weather-wash-banner');
  if(newOil&&newOil!==oil){if(oil){anchors.get(oil)?.remove();anchors.delete(oil);oil.remove();}oil=newOil;}
  if(newWeather&&newWeather!==weather){if(weather){anchors.get(weather)?.remove();anchors.delete(weather);weather.remove();}weather=newWeather;}
  const ids=['fuelCalculator','ontongFaqHighlights','fuelTripComparison','feedbackLookupHome','feedback'];
  let box=document.querySelector('.pc22-home-columns');
  if(enabled('main')){
   if(!box){box=columns(host.parentElement,'home');host.before(box);}
   const [left,right]=box.children;left.classList.add('desktop-home-left');right.classList.add('desktop-home-right');
   const order=enabled('add-main')?[[oil,document.getElementById('fuelCalculator'),document.getElementById('fuelTripComparison')],[weather,document.getElementById('ontongFaqHighlights'),document.getElementById('feedbackLookupHome'),document.getElementById('feedback')]]:[[oil,...ids.slice(0,2).map(id=>document.getElementById(id))],[weather,...ids.slice(2).map(id=>document.getElementById(id))]];
   order[0].forEach(n=>place(left,n));order[1].forEach(n=>place(right,n));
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
 for(const id of ['driverInsights','washWeatherData']){const host=document.getElementById(id);if(host)new MutationObserver(sync).observe(host,{childList:true});}
 sync();
})();
