// Pure arithmetic only: no DOM, network, storage, analytics or policy guesses.
export const fuels=Object.freeze([{code:'B027',label:'휘발유'},{code:'D047',label:'경유'},{code:'B034',label:'고급유'},{code:'K015',label:'LPG'},{code:'C004',label:'등유'}].map(Object.freeze));
const valid=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER;
const rounded=value=>valid(value)?Math.round(value):null;
export function calculateFuel({price,amount,rate}){
 const knownRate=valid(rate)&&rate<=1,knownAmount=valid(amount),knownPrice=valid(price)&&price>0;
 const cashback=knownRate&&knownAmount?rounded(amount*rate):null;
 return {effectivePrice:knownPrice&&knownRate?rounded(price*(1-rate)):null,cashback,effectiveCost:cashback!==null?amount-cashback:null,litres:knownPrice&&knownAmount&&valid(amount/price)?amount/price:null,savingsPerLitre:knownPrice&&knownRate?price*rate:null};
}
