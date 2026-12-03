export const openingDay='2026-11-24';
export const kstDay=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const iso=d=>d.toISOString().slice(0,10),at=s=>new Date(s+'T00:00:00Z');
export const offsetDay=(s,n)=>iso(new Date(Date.parse(s+'T00:00:00Z')+n*86400000));
export function periodRange(mode,anchor=kstDay(),today=kstDay()){
 let start,end;const d=at(anchor);
 if(mode==='today')start=end=today;
 else if(mode==='7'||mode==='30'){end=today;start=offsetDay(today,1-Number(mode));}
 else if(mode==='week'){start=offsetDay(anchor,-(d.getUTCDay()+6)%7);end=offsetDay(start,6);}
 else if(mode==='month'){start=anchor.slice(0,7)+'-01';end=iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)));}
 else if(mode==='year'){start=anchor.slice(0,4)+'-01-01';end=anchor.slice(0,4)+'-12-31';}
 else if(mode==='cumulative'){start=openingDay;end=today;}
 else throw Error('Unsupported period');
 if(start>today)throw Error('Future period');if(end>today)end=today;
 return {mode,start,end,period:['year','cumulative'].includes(mode)?'month':'day',defaultDashboard:mode==='today',tableStart:mode==='today'?offsetDay(today,-6):start,label:({today:'오늘','7':'최근 7일','30':'최근 30일',week:'주별',month:'월별',year:'연간',cumulative:'누적'})[mode]};
}
export function shiftAnchor(mode,anchor,step){const d=at(anchor);if(mode==='week')return offsetDay(anchor,7*step);if(mode==='month')return iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+step,1)));if(mode==='year')return iso(new Date(Date.UTC(d.getUTCFullYear()+step,0,1)));throw Error('Unsupported shift');}
export function customRange(start,end,today=kstDay()){if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||iso(at(start))!==start||iso(at(end))!==end||start>end||end>today)throw Error('올바른 과거~오늘 날짜를 선택해 주세요.');return {mode:'custom',start,end,tableStart:start,period:(Date.parse(end)-Date.parse(start))/86400000+1>62?'month':'day',defaultDashboard:false,label:'직접 선택'};}
export function setupPeriods({onApply,getApplied}){
 const $=id=>document.getElementById(id);let draft=periodRange('today'),anchor=kstDay();
 function render(){const applied=getApplied();document.querySelectorAll('[data-period-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.periodMode===draft.mode);b.setAttribute('aria-pressed',String(b.dataset.periodMode===draft.mode));});$('opsStart').value=draft.start;$('opsEnd').value=draft.end;$('opsStart').max=$('opsEnd').max=kstDay();$('periodDates').hidden=draft.mode!=='custom';$('periodNavigator').hidden=!['week','month','year'].includes(draft.mode);$('periodRangeText').hidden=['today','custom'].includes(draft.mode);$('periodRangeText').textContent=draft.start.replaceAll('-','.')+' ~ '+draft.end.replaceAll('-','.');$('opsApply').hidden=draft.mode==='today';$('periodPending').hidden=draft.mode===applied.mode&&draft.start===applied.start&&draft.end===applied.end;$('periodPending').textContent='선택 중 · 적용 전';const picker=$('periodPicker');picker.type=draft.mode==='month'?'month':draft.mode==='year'?'number':'date';picker.value=draft.mode==='month'?anchor.slice(0,7):draft.mode==='year'?anchor.slice(0,4):anchor;picker.max=draft.mode==='month'?kstDay().slice(0,7):draft.mode==='year'?kstDay().slice(0,4):kstDay();picker.min=draft.mode==='year'?'2000':'';try{periodRange(draft.mode,shiftAnchor(draft.mode,anchor,1));$('periodNext').disabled=false;}catch{$('periodNext').disabled=true;}}
 document.querySelectorAll('[data-period-mode]').forEach(b=>b.onclick=()=>{const mode=b.dataset.periodMode;anchor=kstDay();draft=mode==='custom'?customRange(getApplied().start,getApplied().end):periodRange(mode,anchor);if(mode==='today')onApply({...draft});render();});
 for(const [id,step]of [['periodPrevious',-1],['periodNext',1]])$(id).onclick=()=>{try{anchor=shiftAnchor(draft.mode,anchor,step);draft=periodRange(draft.mode,anchor);render();}catch{}};
 $('periodPicker').onchange=()=>{const value=$('periodPicker').value;try{anchor=draft.mode==='year'?value+'-01-01':draft.mode==='month'?value+'-01':value;draft=periodRange(draft.mode,anchor);render();}catch{$('periodPicker').reportValidity();}};
 for(const id of ['opsStart','opsEnd'])$(id).oninput=()=>{$('periodPending').hidden=false;};
 $('opsFilters').onsubmit=e=>{e.preventDefault();try{if(draft.mode==='custom')draft=customRange($('opsStart').value,$('opsEnd').value);onApply({...draft});render();}catch(error){$('opsStatus').textContent=error.message;$('opsStatus').classList.add('period-error');}};
 render();return {render};
}
