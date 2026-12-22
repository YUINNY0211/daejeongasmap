import {solarTimes,freshAt} from './weather-detail-model.js';
// Shared service illustration. Local review uses this same renderer, without service inputs.
let serial=0;
export function weatherArt(type,small=false){
 const id='wa'+(++serial), supported=['sun','cloud','cloudy','overcast','fog','dust','pollution','rain','snow','wind'];
 if(!supported.includes(type))type='unknown';
 const ref=n=>'url(#'+id+n+')', gradient=(n,stops,radial=false)=>'<'+(radial?'radialGradient':'linearGradient')+' id="'+id+n+'" '+(radial?'cx="40%" cy="32%" r="70%"':'x1="0" y1="0" x2=".3" y2="1"')+'>'+stops.map((s,i)=>'<stop offset="'+i/(stops.length-1)+'" stop-color="'+s+'"/>').join('')+'</'+(radial?'radialGradient':'linearGradient')+'>',
 cloud=(x,y,s,fill,cls)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><g class="'+cls+'"><path d="M17 49C1 49 0 27 14 24C14 5 39 0 49 17C66 9 82 22 78 37C90 47 77 58 64 55H20Z" fill="'+ref(fill)+'"/><path d="M15 29C18 13 39 10 45 23" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round"/></g></g>',
 sun=(muted=false)=>'<g class="wa-halo"><circle cx="67" cy="43" r="39" fill="'+ref('halo')+'"/></g><g class="wa-rays" stroke="'+(muted?'#C5AD77':'#EFB345')+'" stroke-width="2.7" stroke-linecap="round">'+Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,r=28,l=i%2?6:10;return '<path d="M'+(67+Math.cos(a)*r).toFixed(2)+' '+(43+Math.sin(a)*r).toFixed(2)+'L'+(67+Math.cos(a)*(r+l)).toFixed(2)+' '+(43+Math.sin(a)*(r+l)).toFixed(2)+'"/>';}).join('')+'</g><circle cx="67" cy="43" r="23" fill="'+ref(muted?'dustSun':'sun')+'"/>',
 particles=kind=>'<g>'+Array.from({length:kind==='dust'?33:31},(_,i)=>'<circle class="wa-particle" cx="'+(8+(i*37)%105)+'" cy="'+(28+(i*19)%76)+'" r="'+(.6+(i%4)*.35)+'" fill="'+(kind==='dust'?'#B69A5D':'#88999F')+'" style="--duration:'+(2.7+i%7*.4)+'s;--delay:'+(-i*.31)+'s;--travel:'+(12+i%5*3)+'px"/>').join('')+'</g>';
 let art='';
 if(type==='sun')art=sun();
 if(type==='cloud'||type==='cloudy')art=sun()+cloud(17,38,.95,'white','wa-cloud-front')+(type==='cloudy'?cloud(-3,56,.7,'gray','wa-cloud-back'):'');
 if(type==='overcast')art=cloud(29,15,.94,'gray','wa-cloud-back')+cloud(0,36,.9,'dark','wa-cloud-mid')+cloud(29,49,.95,'white','wa-cloud-front');
 if(type==='fog')art=cloud(12,18,1,'white','wa-cloud-back')+'<g filter="'+ref('softFog')+'">'+Array.from({length:4},(_,i)=>'<g transform="translate('+(4+i%2*7)+' '+(49+i*14)+')"><path class="wa-fog" d="M8 1C25-3 34 3 49 0S80-2 98 2Q108 6 97 10C77 14 67 8 49 11S21 13 8 10Q-4 6 8 1Z" fill="'+ref('mist')+'" style="--delay:'+(-i*.8)+'s"/></g>').join('')+'</g>';
 if(type==='dust')art=sun(true)+cloud(5,38,1.1,'sand','wa-cloud-front')+particles(type);
 if(type==='pollution')art='<ellipse cx="60" cy="61" rx="55" ry="46" fill="'+ref('mist')+'"/>'+cloud(24,22,.95,'gray','wa-cloud-back')+cloud(3,45,1.07,'gray','wa-cloud-front')+particles(type);
 if(type==='rain'||type==='snow')art=cloud(25,9,.94,'dark','wa-cloud-back')+cloud(3,25,1.06,'gray','wa-cloud-front')+'<g>'+Array.from({length:10},(_,i)=>'<g transform="translate('+(21+i*8)+' '+(61+i%3*7)+')"><g class="'+(type==='rain'?'wa-drop':'wa-flake')+'" style="--delay:'+(-i*(type==='rain'?.17:.37))+'s">'+(type==='rain'?'<path d="M0 0l-3 10" stroke="#74A9CE" stroke-width="2" stroke-linecap="round"/>':'<path d="M-3 0h6M0-3v6m-2-2 4 4m0-4-4 4" stroke="#ADC9DC" stroke-width="2.1" stroke-linecap="round"/><path d="M-3 0h6M0-3v6m-2-2 4 4m0-4-4 4" stroke="white" stroke-width="1" stroke-linecap="round"/>')+'</g></g>').join('')+'</g>';
 if(type==='wind')art=cloud(6,14,1,'gray','wa-cloud-front')+'<g class="wa-wind" fill="none" stroke="#819EAE" stroke-width="3" stroke-linecap="round"><path d="M8 70h72c24 0 23-22 9-19M26 84h67c16 0 14 17 3 14M13 96h49"/></g>';
 if(type==='unknown')art='<circle cx="60" cy="60" r="33" fill="#F4F8FA" stroke="#C4D4DF"/><path d="M49 49c0-16 25-15 24 0 0 9-13 9-13 19m0 10v1" fill="none" stroke="#8FA3B5" stroke-width="4" stroke-linecap="round"/>';
 return '<span class="weather-art '+(small?'is-small':'')+'" data-weather-art="'+type+'" aria-hidden="true"><svg viewBox="0 0 120 120"><defs>'+gradient('sun',['#FFF6C6','#FFDC76','#EFB345'],true)+gradient('dustSun',['#F8EDD0','#DCC481','#C5AD77'],true)+gradient('white',['#FFFFFF','#F4F8FA','#C4D4DF'])+gradient('gray',['#E8EEF4','#BDCAD6','#8FA3B5'])+gradient('dark',['#BDCAD6','#8FA3B5','#6F8498'])+gradient('sand',['#F8EDD0','#DDC99A','#C5AD77'])+gradient('mist',['#F4F8FA','#BDCAD6','#E8EEF4'])+'<filter id="'+id+'softFog" x="-15%" y="-40%" width="130%" height="180%"><feGaussianBlur stdDeviation="1.5"/></filter><radialGradient id="'+id+'halo"><stop stop-color="#FFDC76" stop-opacity=".5"/><stop offset="1" stop-color="#FFF6C6" stop-opacity="0"/></radialGradient></defs>'+art+'</svg></span>';
}

let observer;
const observed=new Set();
export function observeWeather(root=document){
 if(typeof IntersectionObserver==='undefined')return;
 observer ||= new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle('is-offscreen',!e.isIntersecting)),{rootMargin:'0px'});
 for(const el of observed)if(!el.isConnected){observer.unobserve(el);observed.delete(el);}
 root.querySelectorAll('.weather-art:not(.is-small),.weather-summary[data-weather-background]').forEach(el=>{if(!observed.has(el)){el.classList.add('is-offscreen');observer.observe(el);observed.add(el);}});
}
if(typeof document!=='undefined'){const visibility=()=>document.documentElement.classList.toggle('weather-page-hidden',document.hidden);document.addEventListener('visibilitychange',visibility);visibility();}

// Shared, bounded CSS decoration. No data requests, canvas loop, or AI calls.
export function weatherBackgroundState(w,now=Date.now()){
 const d=w.detail;if(!d)return 'neutral';
 const observed=freshAt(w.current?.observedAt,now,3*3600000)&&['rain','snow'].includes(w.current?.condition),near=freshAt(d.conditionAt,now+90*60000,3*3600000);
 const type=observed?w.current.condition:w.effect==='fog'&&w.phenomena?.some(p=>p.type==='fog')?'fog':near?d.condition:'unknown';
 const solar=solarTimes(now),night=now<solar.sunrise||now>=solar.sunset;
 return type==='sun'?(night?'clear-night':'clear-day'):['cloud','cloudy','overcast'].includes(type)?(night?'cloud-night':'cloud-day'):['rain','snow','fog'].includes(type)?type:'neutral';
}
export function weatherBackground(state){
 if(state==='neutral')return '';
 return '<span class="weather-background" aria-hidden="true"><i class="wb-glow"></i>'+Array.from({length:3},(_,i)=>'<i class="wb-cloud" style="--n:'+i+'"></i>').join('')+Array.from({length:14},(_,i)=>'<i class="wb-particle" style="--x:'+(7+i*37%89)+'%;--y:'+(i*29%97)+'%;--delay:'+(-i*.71)+'s;--n:'+(i%5)+'"></i>').join('')+'</span>';
}
if(typeof document!=='undefined'){
 const phase=()=>{if(document.hidden)return;const now=Date.now(),solar=solarTimes(now),night=now<solar.sunrise||now>=solar.sunset;
  for(const el of document.querySelectorAll('[data-weather-background]')){const state=el.dataset.weatherBackground;if(/^(clear|cloud)-(day|night)$/.test(state))el.dataset.weatherBackground=state.split('-')[0]+(night?'-night':'-day');}
 };
 setInterval(phase,60000);document.addEventListener('visibilitychange',phase);
}
