import {fuels,calculateFuel} from './fuel-calculator-core.js';
import {currentPolicy} from './cashback-policy.js?v=20270101-navi-metrics';
export class FuelCalculator {
 constructor(){this.fuel='B027';this.amount=50000;this.type='general';this.manual=new Map();this.snapshot=null;this.station=null;}
 selectFuel(code){if(!fuels.some(f=>f.code===code))throw Error('Unknown fuel');this.fuel=code;}
 selectStation(station,fuel=this.fuel){
  this.selectFuel(fuel);this.manual.clear();this.station=station?{id:station.id,name:String(station.name||''),cashback:station.cashback===true}:null;
  if(station&&station.cashback!==true)this.type='none';
 }
 update(snapshot){if(snapshot?.version!==1)throw Error('Unsupported shared fuel snapshot');this.snapshot=snapshot;}
 price(){
  if(this.manual.has(this.fuel)){const value=this.manual.get(this.fuel);return {price:Number.isFinite(value)&&value>0?value:null,source:'manual',state:'manual',at:null};}
  const entry=this.station?this.snapshot?.stations?.[String(this.station.id)]?.fuels?.[this.fuel]:this.snapshot?.averages?.daejeon?.[this.fuel];
  const at=entry?.lastSuccessAt||entry?.collectedAt;
  const good=entry&&['observed','ok','stale','failed'].includes(entry.state)&&Number.isFinite(Date.parse(at||''))&&Number.isFinite(entry.price)&&entry.price>0&&entry.price<=Number.MAX_SAFE_INTEGER;
  return {price:good?entry.price:null,source:this.station?'station':'daejeon',state:good?(entry.state||'observed'):(entry?.state||'unavailable'),at:entry?.lastSuccessAt||entry?.collectedAt||null,registeredAt:entry?.registeredAt||null};
 }
 result(now=Date.now()){
  const policy=currentPolicy(undefined,now),rate=this.type==='none'?0:this.type==='welfare'?policy.welfareRate:policy.generalRate,price=this.price();
  return {price,policy,rate,...calculateFuel({price:price.price,amount:this.amount,rate})};
 }
}
