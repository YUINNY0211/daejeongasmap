// Pure browser calculations. This module performs no I/O and retains no location.
window.GasNearbyRules={
 distance(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlng=(b.lng-a.lng)*rad,x=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlng/2)**2;return 6371008.8*2*Math.atan2(Math.sqrt(x),Math.sqrt(Math.max(0,1-x)));},
 candidates(stations,origin,price,{radius=2000,sort='price'}={}){
  if(!origin)return[];
  const rows=stations.filter(s=>s.visible!==false&&Number.isFinite(s.lat)&&Number.isFinite(s.lng)).map(station=>({station,quote:price(station.id),distance:this.distance(origin,station)})).filter(x=>Number.isFinite(x.quote?.price)&&x.quote.price>0&&x.distance<=radius);
  return rows.sort((a,b)=>sort==='distance'?a.distance-b.distance||a.quote.price-b.quote.price||a.station.id-b.station.id:a.quote.price-b.quote.price||Number(b.station.cashback===true)-Number(a.station.cashback===true)||a.distance-b.distance||a.station.id-b.station.id);
 }
};
