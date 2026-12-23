// Shared, persisted comparison evidence. Public reads never write or call Opinet.
export const comparisonCacheKey='station_comparison_v1';
export function stationVersion(rows){return JSON.stringify(rows.filter(r=>r.kind==='station').map(r=>[r.key,r.collected_at,r.price]).sort((a,b)=>a[0].localeCompare(b[0])));}
export async function queryStationPrevious(db){
 const history="SELECT p.key,(SELECT json_object('key',h.key,'price',h.price,'collected_at',h.collected_at) FROM fuel_price_history h WHERE h.key=p.key AND h.series_basis IN ('observation','archive_observation') AND h.collected_at<p.collected_at ORDER BY h.collected_at DESC LIMIT 1) previous";
 try{return (await db.prepare(history+",(SELECT json_object('key',d.key,'price',d.price,'collected_at',d.collected_at) FROM fuel_station_daily d WHERE d.key=p.key AND d.collected_at<p.collected_at ORDER BY d.collected_at DESC LIMIT 1) daily_previous FROM fuel_prices p WHERE p.kind='station'").all()).results;}
 catch(e){if(!String(e.message).includes('no such table: fuel_station_daily'))throw e;return (await db.prepare(history+" FROM fuel_prices p WHERE p.kind='station'").all()).results;}
}
export async function readStationPrevious(db,rows){
 const saved=await db.prepare('SELECT value FROM fuel_meta WHERE key=?').bind(comparisonCacheKey).first();
 if(saved){try{const c=JSON.parse(saved.value);if(c.version===stationVersion(rows)&&Array.isArray(c.previous))return c.previous;}catch{}}
 return queryStationPrevious(db);
}
export async function refreshStationComparison(db){
 const rows=(await db.prepare("SELECT key,kind,collected_at,price FROM fuel_prices WHERE kind='station'").all()).results;
 const previous=await queryStationPrevious(db),value=JSON.stringify({version:stationVersion(rows),previous});
 await db.prepare('INSERT INTO fuel_meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(comparisonCacheKey,value).run();
 return {stations:rows.length,bytes:new TextEncoder().encode(value).length};
}
