import {daily,mergePoints,money,exact,DAY} from './fuel-trend-model.js';
const ns='http://www.w3.org/2000/svg';let sequence=0;
export function renderChart(host,series,{period='7d',mini=false,cityColor='#11945c',todaySummary=false}={}){
 const normalize=p=>period==='today'?mergePoints(p):daily(p),city=normalize(series?.daejeon||[]),national=mini?[]:normalize(series?.national||[]);
 const all=[...city,...national];host.replaceChildren();
 if(!all.length){const n=document.createElement('p');n.className='trend-empty';n.textContent=mini?'7일 자료 미확보':'선택한 기간의 실제 저장 자료가 없습니다.';host.append(n);return;}
 if(period==='today'&&!mini&&(city.length<2||national.length<2)){
  if(todaySummary)return;
  const width=Math.max(260,host.clientWidth||760),svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+width+' 170');svg.setAttribute('role','img');svg.setAttribute('aria-label','전국과 대전의 당일 실제 최신 가격 비교');
  const rows=[['전국',national.at(-1),'#939da5'],['대전',city.at(-1),cityColor]],max=Math.max(...rows.map(r=>r[1]?.price||0));
  rows.forEach(([label,p,color],i)=>{const y=20+i*76,text=document.createElementNS(ns,'text');text.setAttribute('x','12');text.setAttribute('y',String(y));text.setAttribute('fill',color);text.setAttribute('font-size','13');text.textContent=label+' '+(p?money(p.price)+'원 · '+exact(p.at)+' KST':'자료 없음');svg.append(text);if(p){const bar=document.createElementNS(ns,'rect');for(const[k,v]of Object.entries({x:12,y:y+13,width:(width-24)*p.price/max,height:18,rx:5,fill:color}))bar.setAttribute(k,String(v));svg.append(bar);}});
  host.append(svg);return;
 }
 const svg=document.createElementNS(ns,'svg'),width=Math.max(mini?120:260,host.clientWidth|| (mini?180:760)),height=mini?106:Math.min(310,Math.max(235,width*.4)),pad=mini?{l:7,r:8,t:16,b:9}:{l:48,r:18,t:20,b:48};
 const xValue=p=>period==='today'?Date.parse(p.at):Date.parse(p.day+'T00:00:00+09:00');
 const xs=all.map(xValue),ys=all.map(p=>p.price),minX=Math.min(...xs),maxX=Math.max(...xs),margin=Math.max(6,(Math.max(...ys)-Math.min(...ys))*.18),low=Math.min(...ys)-margin,high=Math.max(...ys)+margin;
 const x=p=>minX===maxX?width/2:pad.l+(xValue(p)-minX)/(maxX-minX)*(width-pad.l-pad.r),y=p=>pad.t+(high-p.price)/(high-low)*(height-pad.t-pad.b);
 svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('role','img');svg.setAttribute('aria-label',mini?'실제 확보된 대전 휘발유 관측값':'전국 회색·대전 선택 유종색 평균 유가, 실제 저장 관측값');
 const add=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;svg.append(e);return e;};
 const id='fuel-gradient-'+(++sequence),defs=add('defs'),gradient=document.createElementNS(ns,'linearGradient');gradient.id=id;gradient.setAttribute('x1','0');gradient.setAttribute('y1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y2','1');
 for(const[offset,opacity]of[['0%','.22'],['100%','0']]){const s=document.createElementNS(ns,'stop');s.setAttribute('offset',offset);s.setAttribute('stop-color',cityColor);s.setAttribute('stop-opacity',opacity);gradient.append(s);}defs.append(gradient);
 if(!mini){
  for(let i=0;i<4;i++){const v=low+(high-low)*i/3,py=y({price:v});add('line',{x1:pad.l,y1:py,x2:width-pad.r,y2:py,stroke:'#edf2ef','stroke-width':1});add('text',{x:pad.l-10,y:py+4,'text-anchor':'end',fill:'#6e7f76','font-size':12},money(v));}
  const labels=[...new Map(all.sort((a,b)=>xValue(a)-xValue(b)).map(p=>[xValue(p),p])).values()];
  const step=Math.max(1,Math.ceil(labels.length/Math.max(2,Math.floor(width/100))));labels.filter((p,i)=>i%step===0||i===labels.length-1).forEach(p=>add('text',{x:x(p),y:height-14,'text-anchor':'middle',fill:'#6e7f76','font-size':12},period==='today'?exact(p.at).split(' ').slice(-1)[0]:p.day.slice(5).replace('-','/')));
 }
 function draw(points,color,fill){
  if(!points.length)return;let segments=[],segment=[];
  for(const p of points){if(segment.length&&period!=='today'&&(xValue(p)-xValue(segment.at(-1))>DAY)){segments.push(segment);segment=[];}segment.push(p);}if(segment.length)segments.push(segment);
  for(const part of segments){
   const path=part.map((p,i)=>(i?'L':'M')+x(p).toFixed(2)+','+y(p).toFixed(2)).join(' ');
   if(part.length>1){if(fill)add('path',{d:path+' L'+x(part.at(-1))+','+(height-pad.b)+' L'+x(part[0])+','+(height-pad.b)+' Z',fill:'url(#'+id+')'});add('path',{d:path,fill:'none',stroke:color,'stroke-width':mini?2.5:2.3,'stroke-linecap':'round','stroke-linejoin':'round'});}
   if(period==='7d'||period==='today'||part.length===1)for(const p of part)add('circle',{cx:x(p),cy:y(p),r:part.length===1?4:2.3,fill:'#fff',stroke:color,'stroke-width':1.7});
  }
  if(period!=='today')for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(xValue(b)-xValue(a)>DAY)add('path',{d:'M'+x(a)+','+y(a)+' L'+x(b)+','+y(b),fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':'4 4'});}
 }
 draw(national,'#939da5',false);draw(city,cityColor,true);host.append(svg);
 if(mini){if(city.length<2){const note=document.createElement('span');note.className='trend-mini-note';note.textContent='실제 확보 '+city.length+'일';host.append(note);}return;}
 const tooltip=document.createElement('p');tooltip.className='trend-tooltip';tooltip.setAttribute('role','status');host.append(tooltip);svg.setAttribute('tabindex','0');
 const dates=[...new Set(all.map(xValue))].sort((a,b)=>a-b);let selected=dates.length-1;
 function show(index){selected=Math.max(0,Math.min(dates.length-1,index));const day=dates[selected],parts=[];for(const[label,points]of[['대전',city],['전국',national]]){const p=points.find(p=>xValue(p)===day);if(p)parts.push(label+' '+money(p.price)+'원 ('+(p.basis==='official_daily'?p.day+' 공식 확정 일평균':exact(p.at)+' KST '+(p.basis==='archive_observation'?'보관 관측':'실제 관측'))+')');}tooltip.textContent=parts.join(' · ');}
 svg.addEventListener('pointermove',e=>{const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*width;let best=0;for(let i=1;i<dates.length;i++){const toX=v=>minX===maxX?width/2:pad.l+(v-minX)/(maxX-minX)*(width-pad.l-pad.r);if(Math.abs(toX(dates[i])-px)<Math.abs(toX(dates[best])-px))best=i;}show(best);});
 svg.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();show(e.key==='Home'?0:e.key==='End'?dates.length-1:selected+(e.key==='ArrowLeft'?-1:1));}});show(selected);
}
