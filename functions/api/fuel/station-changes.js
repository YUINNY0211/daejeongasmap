import {readStationDaily} from '../../_lib/fuel/station-history.js';
export async function onRequestGet({request,env,waitUntil}){
 const url=new URL(request.url),fuel=url.searchParams.get('fuel')||'B027',stationId=url.searchParams.get('station');
 if(stationId!==null&&!/^\d{1,6}$/.test(stationId))return Response.json({error:'invalid_station'},{status:400});
 const cache=globalThis.caches?.default,key=new Request(url.origin+'/api/fuel/station-changes?fuel='+encodeURIComponent(fuel)+(stationId?'&station='+stationId:''));const hit=await cache?.match(key);if(hit)return hit;
 try{const response=Response.json(await readStationDaily(env,{fuel,stationId}),{headers:{'Cache-Control':'public, max-age=300'}});if(cache&&waitUntil)waitUntil(cache.put(key,response.clone()));return response;}catch(e){return Response.json({error:e.message==='invalid_fuel'?'invalid_fuel':'history_unavailable'},{status:e.message==='invalid_fuel'?400:503});}
}
