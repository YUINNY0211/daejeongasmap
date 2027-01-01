import {currentPolicy} from './cashback-policy.js?v=20270101-navi-metrics';
import {calculateFuel} from './fuel-calculator-core.js';
import {FuelCalculator} from './fuel-calculator-model.js?v=20270101-navi-metrics';
export const examplePrices={without:1720,with:1780,litre:1800,amount:50000};
export function benefitView(policy=currentPolicy(),type='general'){
 const active=policy.state==='active'&&policy.policy?.approved===true&&[policy.generalRate,policy.welfareRate].every(r=>Number.isFinite(r)&&r>=0&&r<=1),p=policy.policy;
 const rate=active?(type==='welfare'?policy.welfareRate:policy.generalRate):null,general=active?policy.generalRate:null,welfare=active?policy.welfareRate:null,limit=Number.isFinite(p?.monthlyChargeLimit)?p.monthlyChargeLimit:null;
 const cashback=amount=>active&&limit>=amount?calculateFuel({price:examplePrices.with,amount,rate}).cashback:null;
 const reward=cashback(examplePrices.amount),effective=reward===null?null:examplePrices.with*(1-rate);
 return {active,state:policy.state,policy:p,rate,general,welfare,limit,generalMax:active&&limit!==null?Math.round(limit*general):null,welfareMax:active&&limit!==null?Math.round(limit*welfare):null,rows:[30000,40000,50000,70000,100000].map(amount=>({amount,cashback:cashback(amount),cost:cashback(amount)===null?null:amount-cashback(amount)})),litreDiscount:active?examplePrices.litre*rate:null,comparison:{cashback:reward,cost:reward===null?examplePrices.amount:examplePrices.amount-reward,effective,delta:effective===null?null:examplePrices.with*(1-rate)-examplePrices.without}};
}
// Same calculator model as the map/home; only this view's fixed example prices differ.
export function comparisonCalculator(amount,type='general',now=Date.now()){
 const without=new FuelCalculator(),withCashback=new FuelCalculator();
 without.amount=withCashback.amount=amount;without.type='none';withCashback.type=type==='welfare'?'welfare':'general';
 without.manual.set('B027',examplePrices.without);withCashback.manual.set('B027',examplePrices.with);
 const a=without.result(now),b=withCashback.result(now),eligible=b.policy.state==='active'&&Number.isFinite(amount)&&amount>=0&&b.policy.policy.monthlyChargeLimit>=amount;
 return {without:a,withCashback:b,eligible,effective:eligible?examplePrices.with-b.savingsPerLitre:null,delta:eligible?(examplePrices.with-b.savingsPerLitre)-examplePrices.without:null};
}
