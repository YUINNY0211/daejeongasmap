// Structure only. No advertising SDK, network, storage, location or filter input.
(()=>{
 'use strict';
 function plan(resultCount,afterResult='off'){
  const count=typeof resultCount==='number'&&Number.isInteger(resultCount)?Math.max(0,Math.min(5,resultCount)):0;
  const after=[1,2,3].includes(afterResult)?afterResult:null;
  const rows=[];
  for(let index=0;index<count;index++){
   rows.push(Object.freeze({kind:'result',index,order:index+1}));
   if(index+1===after)rows.push(Object.freeze({kind:'insertion',afterResult:after}));
  }
  return Object.freeze(rows);
 }
 function render({container,resultCount,afterResult='off',createResult,createInsertion}){
  const nodes=[],results=[];let hasInsertion=false;
  for(const row of plan(resultCount,afterResult)){
   if(row.kind==='result'){
    const node=createResult(row.index,row.order);if(node){nodes.push(node);results.push(node);}
   }else if(typeof createInsertion==='function'){
    // The optional, separately approved renderer can receive only the ordinal.
    // It never receives station rows, coordinates, distances, filters or state.
    const node=createInsertion(Object.freeze({afterResult:row.afterResult}));
    if(node){const wrapper=document.createElement('li');wrapper.dataset.nearbyInsertion=String(row.afterResult);wrapper.style.maxWidth='100%';wrapper.style.overflow='hidden';wrapper.append(node);nodes.push(wrapper);hasInsertion=true;}
   }
  }
  if(container.style.height)container.style.removeProperty('height');
  if(container.style.flex)container.style.removeProperty('flex');
  if(hasInsertion){
   // Measure the result-only list first. Any future insertion must share that
   // existing scroll area instead of increasing the result card's height.
   container.replaceChildren(...results);
   const height=container.getBoundingClientRect().height;
   container.style.height=height+'px';container.style.flex='0 1 '+height+'px';
  }
  container.replaceChildren(...nodes);
 }
 window.GasNearbyListLayout=Object.freeze({plan,render});
})();
