// Pure browser calculations. This module performs no I/O and retains no location.
window.GasNearbyRules={
 distance(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad,x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlng/2)**2;return 6371008.8*2*Math.atan2(Math.sqrt(x),Math.sqrt(Math.max(0,1-x)));},
 candidates(stations,origin,price,{radius=2000,sort='price'}={}){
  if(!origin)return[];
  const rows=stations.filter(s=>s.visible!==false&&Number.isFinite(s.lat)&&Number.isFinite(s.lng)).map(station=>({station,quote:price(station.id),distance:this.distance(origin,station)})).filter(x=>Number.isFinite(x.quote?.price)&&x.quote.price>0&&x.distance<=radius);
  return rows.sort((a,b)=>sort==='distance'?a.distance-b.distance||a.quote.price-b.quote.price||a.station.id-b.station.id:a.quote.price-b.quote.price||Number(b.station.cashback===true)-Number(a.station.cashback===true)||a.distance-b.distance||a.station.id-b.station.id);
 }
};
// Same litres for every candidate; common Daejeon price converts both amount and travel fuel.
window.GasNearbyRules.economy=function(rows,average,{amount=50000,efficiency=12,now=Date.now()}={}){
 const stamp=q=>q?.at||q?.lastSuccessAt||q?.collectedAt,day=at=>Number.isFinite(Date.parse(at))?new Date(Date.parse(at)+32400000).toISOString().slice(0,10):null,reference=day(stamp(average));
 if(!['observed','ok','stale','failed'].includes(average?.state)||!Number.isFinite(average.price)||average.price<=0||!reference||Date.parse(stamp(average))>now||!Number.isFinite(amount)||amount<=0||!Number.isFinite(efficiency)||efficiency<=0)return [];
 const seen=new Set(),valid=rows.filter(x=>{const id=x.station.uniId||x.station.id;if(seen.has(id)||!['observed','ok','stale','failed'].includes(x.quote?.state)||!Number.isFinite(x.quote.price)||x.quote.price<=0||!Number.isFinite(x.distance)||x.distance<0||day(stamp(x.quote))!==reference||Date.parse(stamp(x.quote))>now)return false;seen.add(id);return true;}).map(x=>({...x,comparisonDay:reference,totalCost:amount/average.price*x.quote.price+(x.distance/1000)/efficiency*average.price}));
 if(!valid.length)return [];const worst=Math.max(...valid.map(x=>x.totalCost));return valid.map(x=>({...x,saving:Math.max(0,worst-x.totalCost)})).sort((a,b)=>a.totalCost-b.totalCost||a.distance-b.distance||a.quote.price-b.quote.price||a.station.id-b.station.id);
};
