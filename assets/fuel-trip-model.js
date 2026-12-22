import {storedQuote} from './lowest-model.js?v=20261222-post-device';
const day=at=>Number.isFinite(Date.parse(at))?new Date(Date.parse(at)+32400000).toISOString().slice(0,10):null;
export function tripGains(a,b,efficiency=12){return [10000,30000,50000,70000,100000].map(amount=>({amount,delta:amount*(a-b)/a-1/efficiency*((a+b)/2)}));}
export function tripComparison(snapshot,stations,now=Date.now(),fuel='B027',efficiency=12){
 const today=new Date(now+32400000).toISOString().slice(0,10),average=snapshot?.averages?.daejeon?.[fuel],referenceDay=day(average?.lastSuccessAt||average?.collectedAt);
 if(!average||!['ok','observed','stale','failed'].includes(average.state)||!Number.isFinite(average.price)||average.price<=0||!referenceDay||referenceDay>today||Date.parse(average.lastSuccessAt||average.collectedAt)>now)return null;
 const seen=new Set();const rows=stations.filter(s=>{const id=s.uniId||s.id;if(s.visible===false||seen.has(id))return false;seen.add(id);return true;}).map(s=>({station:s,quote:storedQuote(snapshot,s,fuel)})).filter(x=>x.quote&&['observed','ok','stale','failed'].includes(x.quote.state)&&day(x.quote.at)===referenceDay&&Date.parse(x.quote.at)<=now&&x.quote.price<average.price).sort((a,b)=>a.quote.price-b.quote.price||a.station.id-b.station.id);
 if(!rows.length)return null;
 const a=average.price,b=rows.reduce((sum,x)=>sum+x.quote.price,0)/rows.length;
 return {day:referenceDay,isToday:referenceDay===today,a,b,lowerStationCount:rows.length,stationIds:rows.map(x=>x.station.id),rows:tripGains(a,b,efficiency)};
}
