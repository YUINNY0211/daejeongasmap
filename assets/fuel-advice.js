import {FUELS} from './fuel-trend-model.js';
import {priceChange,mergePoints,money,changeAmount,kstDay,updateBadge,DAY} from './fuel-trend-model.js';
export function flowFor(points,days,now=Date.now()){
 const rows=mergePoints(points).filter(p=>p.basis==='official_daily'&&p.day<kstDay(now)).slice(-days);
 if(rows.length!==days||rows.at(-1).day!==kstDay(now-DAY)||rows.some((p,i)=>i&&Date.parse(p.day)-Date.parse(rows[i-1].day)!==DAY))return {state:'insufficient',days:rows.length};
 const directions=new Set(rows.slice(1).map((p,i)=>Math.sign(p.price-rows[i].price)));
 return {state:directions.size>1?'mixed':directions.has(1)?'up':directions.has(-1)?'down':'flat',days};
}
// One shared interpretation for home and trends. Only an actual prior KST day is compared.
export function adviceFor(current,points,now=Date.now(),{official=[],national=null,fuels={},fuel='B027'}={}){
 const fuelName=FUELS.find(([code])=>code===fuel)?.[1]||'휘발유';
 const comparison=priceChange(current,points,now,{official}),delta=comparison.delta;
 const fuelDirections=Object.fromEntries(Object.entries(fuels).map(([f,p])=>[f,Number.isFinite(p?.officialDiff)?Math.sign(p.officialDiff):null])),directions=new Set(Object.values(fuelDirections).filter(v=>v!==null));
 const evidence={comparisonBasis:comparison.basis,sevenDay:flowFor(official,7,now),thirtyDay:flowFor(official,30,now),fuelDirections,marketState:directions.size>1?'mixed':directions.has(1)?'up':directions.has(-1)?'down':directions.has(0)?'flat':'insufficient',nationalGap:current&&national?Math.round((current.price-national.price)*100)/100:null,recommendation:null,decisionThresholds:null};
 if(!current)return {state:'insufficient',text:'대전의 유가 변동 데이터를 수집하고 있어요.',...evidence};
 if(comparison.basis==='official_daily_previous_day')return {state:delta>0?'up':delta<0?'down':'flat',text:'대전 평균 '+fuelName+' '+money(current.price)+'원. '+comparison.day.slice(5).replace('-','/')+' 공식 일평균은 '+(delta===0?'전일과 동일해요.':'전일보다 '+changeAmount(Math.abs(delta))+'원 '+(delta<0?'내렸어요.':'올랐어요.')),...evidence};
 if(delta===null)return {state:'insufficient',text:(kstDay(Date.parse(current.at))===kstDay(now)?'오늘 대전 평균 '+fuelName+' 가격은':'마지막 정상 수집된 대전 평균 '+fuelName+' 가격은')+' '+money(current.price)+'원이에요.',...evidence};
 const today=kstDay(Date.parse(current.at))===kstDay(now),failed=['failed','stale'].includes(current.state);
 const subject=today&&!failed?'오늘 대전 평균 '+fuelName+' 가격은':'마지막 정상 수집된 대전 평균 '+fuelName+' 가격은';
 if(delta===0)return {state:'flat',text:subject+' 어제와 동일해요.',...evidence};
 return {state:delta<0?'down':'up',text:subject+' '+money(current.price)+'원으로, 어제보다 '+changeAmount(Math.abs(delta))+'원 '+(delta<0?'내렸어요.':'올랐어요.'),...evidence};
}
export function renderAdvice(root,current,points,now=Date.now(),options={}){
 if(!root)return;
 const value=adviceFor(current,points,now,options);root.dataset.adviceState=value.state;root.dataset.comparisonBasis=value.comparisonBasis;root.dataset.sevenDayState=value.sevenDay.state;root.dataset.thirtyDayState=value.thirtyDay.state;
 const names={up:'상승',down:'하락',flat:'보합',mixed:'방향 혼재'},flow=[];
 for(const [days,item]of [[7,value.sevenDay],[30,value.thirtyDay]])if(item.state!=='insufficient')flow.push('최근 '+days+'일 공식 일평균: '+names[item.state]);
 root.querySelector('[data-advice-text]').textContent=value.text+(flow.length?' '+flow.join(' · ')+'.':' 추이를 판단할 연속 자료가 부족해요.');
 const time=root.querySelector('[data-advice-time]');if(time)updateBadge(time,current,now);
}

// Automatic per-fuel evidence, independent of graph/tab selection. No forecasts or invented gaps.
export function allFuelAdvice(view,history,now=Date.now()){
 return FUELS.map(([fuel,label])=>{const current=view.city[fuel],national=view.national[fuel],official=history?.official?.[fuel]?.daejeon||[],parts=[];
  if(!current)return {fuel,label,current:null,text:'정상 가격 자료 없음'};
  for(const days of [7,30]){const flow=flowFor(official,days,now);if(flow.state==='insufficient'){parts.push(days+'일 비교 자료 부족');continue;}
   const rows=mergePoints(official).filter(p=>p.basis==='official_daily'&&p.day<kstDay(now)).slice(-days),delta=Math.round(rows.at(-1).price)-Math.round(rows[0].price);
   parts.push(days+'일 '+(Math.abs(delta)<.5?'보합':(delta>0?'▲':'▼')+money(Math.abs(delta))+'원'));
  }
  if(national){const gap=Math.round(current.price)-Math.round(national.price);parts.push(Math.abs(gap)<.5?'전국과 동일':'전국보다 '+money(Math.abs(gap))+'원 '+(gap<0?'저렴':'높음'));}
  return {fuel,label,current,text:parts.join(' · ')};
 });
}
export function renderAllAdvice(root,view,history,now=Date.now()){
 if(!root)return;const rows=allFuelAdvice(view,history,now),node=root.querySelector('[data-advice-text]');
 if(!root.querySelector('.fuel-advice-basis')){const note=document.createElement('p');note.className='fuel-advice-basis';note.textContent='7·30일 변동은 기간 첫 확정 일평균 대비입니다.';root.append(note);}node.classList.add('fuel-advice-list');node.replaceChildren(...rows.map(row=>{const p=document.createElement('p');p.className='fuel-advice-item';const strong=document.createElement('strong');strong.textContent=row.label+(row.current?' '+money(row.current.price)+'원':'')+' · ';p.append(strong,document.createTextNode(row.text));return p;}));
 const valid=rows.map(r=>r.current).filter(Boolean).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)),time=root.querySelector('[data-advice-time]');if(time)updateBadge(time,valid[0]||null,now);
}
