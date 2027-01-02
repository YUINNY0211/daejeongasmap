import {calculateFuel} from './fuel-calculator-core.js';
import {stationRegion} from './lowest-stations-data.js?v=20270102-membership';
// Shared, stored-price-only comparisons. No requests, writes or policy guesses.
export const FUEL_COLORS={B027:'#15945b',D047:'#65A9D9',B034:'#d18a43',K015:'#9471ca',C004:'#ae926b'};
export const DISTRICTS=['대전 전체','서구','유성구','중구','동구','대덕구'];
export function validQuote(entry){const at=entry?.lastSuccessAt||entry?.collectedAt;return entry&&['observed','ok','stale','failed'].includes(entry.state)&&Number.isFinite(entry.price)&&entry.price>0&&Number.isFinite(Date.parse(at))?{...entry,at}:null;}
export function storedQuote(snapshot,station,fuel){const item=snapshot?.stations?.[station.id];if(item?.uniId&&station.uniId&&item.uniId!==station.uniId)return null;return validQuote(item?.fuels?.[fuel]);}
export function candidates(stations,getQuote,{cashback=null,district='대전 전체'}={}){return stations.filter(s=>s.visible!==false&&(cashback===null||(cashback?s.cashback===true:s.cashback!==true))&&(district==='대전 전체'||s.district===district)).map(station=>({station,quote:getQuote(station)})).filter(x=>x.quote&&Number.isFinite(x.quote.price)&&x.quote.price>0);}
export function lowest(rows){if(!rows.length)return {price:null,stations:[],at:null};const price=Math.min(...rows.map(x=>x.quote.price)),matches=rows.filter(x=>x.quote.price===price).sort((a,b)=>a.station.id-b.station.id);return {price,stations:matches.map(x=>x.station),at:matches.map(x=>x.quote.at||x.quote.lastSuccessAt||x.quote.collectedAt).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b))[0]||null};}
export function comparison(rows,average){const prices=rows.map(x=>Math.round(x.quote.price));return {low:prices.length?Math.min(...prices):null,high:prices.length?Math.max(...prices):null,average:average?.price??null,spread:prices.length?Math.max(...prices)-Math.min(...prices):null};}
export function benefits(price,average,policy,eligible,amount=50000){const valid=Number.isFinite(price)&&price>0&&Number.isFinite(average)&&average>0;const knownRate=eligible&&policy?.state==='active'&&Number.isFinite(policy.generalRate)&&Number.isFinite(policy.policy?.monthlyChargeLimit)&&policy.policy.monthlyChargeLimit>=amount;return {saving:valid?amount/price*(average-price):null,extraLitres:valid?amount/price-amount/average:null,effectivePrice:knownRate&&Number.isFinite(price)&&price>0?price*(1-policy.generalRate):null,rate:knownRate?policy.generalRate:null};}
// Presentation-only assumed cashback scenario. Never alters station eligibility or ranking.
export function previewBenefits(price,average,policy,eligible,amount=50000){const result=benefits(price,average,policy,true,amount),effectivePrice=result.rate!==null?calculateFuel({price,amount,rate:result.rate}).effectivePrice:null;return {...result,effectivePrice,assumed:effectivePrice!==null&&!eligible};}
export function stationURL(station,fuel){return '/?station='+encodeURIComponent(station.id)+'&fuel='+encodeURIComponent(fuel)+'&from=lowest';}
export const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Use the site's approved address-derived dong; never guess from station names.
export function stationDong(s){return stationRegion(s).legalDong||String(s.legalDongVerified===true?s.legalDong||'':s.dong||'').trim();}
