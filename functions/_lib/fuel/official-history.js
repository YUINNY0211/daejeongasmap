import {codes} from './contract.js';
export const historyAPIs=new Set(['avgRecentPrice','areaAvgRecentPrice','dateAvgRecentPrice','dateAreaAvgRecentPrice']);
export function normalizeOfficialHistory(api,body,{region='00',retrievedAt,sourceRef}){
 if(!historyAPIs.has(api)||!['00','17'].includes(region)||!Number.isSafeInteger(retrievedAt)||!sourceRef)throw Error('invalid_history_request');
 if(api.includes('Area')||api.startsWith('area')){if(region!=='17')throw Error('region_mismatch');}else if(region!=='00')throw Error('region_mismatch');
 if(!Array.isArray(body?.RESULT?.OIL))throw Error('invalid_history_response');
 const rows=[],seen=new Set();
 for(const r of body.RESULT.OIL){
  if(region==='17'&&String(r.AREA_CD??r.SIDOCD)!=='17')throw Error('region_mismatch');
  const raw=String(r.DATE||''),day=raw.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'),at=Date.parse(day+'T00:00:00+09:00'),price=Number(r.PRICE);
  if(!/^\d{8}$/.test(raw)||!Number.isFinite(at)||new Date(at+32400000).toISOString().slice(0,10)!==day||!codes.includes(r.PRODCD)||!Number.isFinite(price)||price<=0||price>Number.MAX_SAFE_INTEGER||day>=new Date(retrievedAt+32400000).toISOString().slice(0,10))continue;
  const kind=region==='17'?'daejeon':'national',key=[kind,region,'',r.PRODCD].join(':'),identity=key+':'+day;
  if(seen.has(identity))throw Error('duplicate_official_response');seen.add(identity);
  // For official daily statistics this is a nominal period key, NOT a collection timestamp.
  // Actual receipt time is kept separately in retrieved_at and exposed as retrievedAt.
  rows.push({key,kind,region,uni_id:'',fuel:r.PRODCD,price,registered_at:raw,collected_at:at,observation_day:day,observation_slot:'official_daily',series_basis:'official_daily',source_api:api,source_ref:sourceRef,retrieved_at:retrievedAt});
 }
 return rows;
}
export async function saveOfficialHistory(db,rows){
 const fields=['key','kind','region','uni_id','fuel','price','registered_at','collected_at','observation_day','observation_slot','series_basis','source_api','source_ref','retrieved_at'];
 for(let i=0;i<rows.length;i+=40)await db.prepare('INSERT OR IGNORE INTO fuel_price_history('+fields.join(',')+') SELECT '+fields.map(f=>"json_extract(value,'$."+f+"')").join(',')+' FROM json_each(?)').bind(JSON.stringify(rows.slice(i,i+40))).run();
}
