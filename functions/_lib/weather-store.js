import {mergeMediumForecast} from './insight-collectors.js';
// Each publication is stored once. Hourly observations never rewrite the weekly forecast.
const targets=[['weather','normalized'],['weather','forecast'],['weather','medium_forecast'],['weather','observation'],['weather','hub_observation'],['weather','aws_rain'],['weather','weather-context'],['weather','weather-ultra'],['weather','daily_extrema'],['air','observation'],['air','forecast'],['air','weekly']];
export const latestWeatherSQL="WITH targets(provider,kind) AS (VALUES "+targets.map(([p,k])=>"('"+p+"','"+k+"')").join(',')+") SELECT r.* FROM targets t JOIN insight_records r ON r.provider=t.provider AND r.kind=t.kind AND r.issued_at=(SELECT MAX(s.issued_at) FROM insight_records s WHERE s.provider=t.provider AND s.kind=t.kind)";
export async function readWeatherState(db,now=Date.now()){
 if(!db)return{payload:{},collectedAt:null};const rows=(await db.prepare(latestWeatherSQL).all()).results,find=(p,k)=>rows.find(r=>r.provider===p&&r.kind===k),parse=r=>{try{return r?JSON.parse(r.payload):null;}catch{return null;}},base=find('weather','normalized');let payload=parse(base)||{};
 const short=parse(find('weather','forecast'));if(short&&Date.parse(short.forecastIssuedAt)>Date.parse(payload.forecastIssuedAt||0))payload={...payload,...short};
 const medium=parse(find('weather','medium_forecast'));if(medium&&Date.parse(medium.mediumIssuedAt)>Date.parse(payload.mediumIssuedAt||0))payload={...payload,...medium,mediumIssueUnverified:false,days:mergeMediumForecast(payload,medium,now)};
 const newer=(next,current,key)=>next&&Number.isFinite(Date.parse(next[key]))&&Date.parse(next[key])<=now&&(!current||!Number.isFinite(Date.parse(current[key]))||Date.parse(next[key])>=Date.parse(current[key]));
 for(const[kind,key]of [['observation','current'],['hub_observation','hub'],['aws_rain','awsRain']]){const row=find('weather',kind),value=parse(row);if(newer(value,payload[key],'observedAt'))payload={...payload,[key]:{...value,...(key==='awsRain'?{lastGoodRain:value.lastGoodRain||value.rain||payload.awsRain?.lastGoodRain||payload.awsRain?.rain||null}:{}),collectedAt:new Date(row.collected_at).toISOString()}};}
 const context=parse(find('weather','weather-context'));if(context&&Date.parse(context.warningsCheckedAt)>=Date.parse(payload.warningsCheckedAt||0))payload={...payload,...context};
 const ultra=parse(find('weather','weather-ultra'));if(ultra&&Date.parse(ultra.ultraIssuedAt)>Date.parse(payload.ultraIssuedAt||0))payload={...payload,...ultra};
 const airRow=find('air','observation'),air=parse(airRow);if(newer(air,payload.air,'observedAt'))payload={...payload,air:{...air,collectedAt:new Date(airRow.collected_at).toISOString()}};
 const airForecast=parse(find('air','forecast'));if(airForecast?.length&&Date.parse(airForecast[0].issuedAt)>Date.parse(payload.airForecast?.[0]?.issuedAt||0))payload={...payload,airForecast};
 const weekly=parse(find('air','weekly'));if(weekly)payload={...payload,...weekly};
 const collectedAt=rows.length?Math.max(...rows.map(r=>r.collected_at)):null;return{payload,collectedAt};
}
