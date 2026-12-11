// Selection uses displayed won prices. District balancing never crosses a price
// boundary and never admits candidates from a different cashback/fuel condition.
const names=new Intl.Collator('ko-KR',{usage:'sort',sensitivity:'variant'});
export function selectTop5(candidates,{allDistricts=false,districtOrder=[]}={}){
 const buckets=new Map();
 for(const item of candidates){const raw=item?.quote?.price;if(!Number.isFinite(raw)||raw<=0)continue;const price=Math.round(raw);if(!buckets.has(price))buckets.set(price,[]);buckets.get(price).push(item);}
 const items=[];let cheaper=0,overflowCount=0;
 for(const [price,group] of [...buckets].sort((a,b)=>a[0]-b[0])){
  let ordered;
  if(allDistricts){
   const districts=new Map();for(const item of group){const key=item.station.district;if(!districts.has(key))districts.set(key,[]);districts.get(key).push(item);}
   for(const queue of districts.values())queue.sort((a,b)=>names.compare(a.station.name,b.station.name)||a.station.id-b.station.id);
   const order=[...districtOrder.filter(d=>districts.has(d)),...[...districts.keys()].filter(d=>!districtOrder.includes(d)).sort(names.compare)];
   ordered=[];for(let round=0;ordered.length<group.length;round++)for(const district of order){const item=districts.get(district)[round];if(item)ordered.push(item);}
  }else ordered=[...group].sort((a,b)=>a.station.id-b.station.id);
  const chosen=ordered.slice(0,5-items.length);items.push(...chosen.map(x=>({...x,rank:cheaper+1})));
  if(items.length===5){overflowCount=allDistricts?group.length-chosen.length:0;break;}
  cheaper+=group.length;
 }
 return {items,overflowCount};
}
