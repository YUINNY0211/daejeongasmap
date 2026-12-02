import {handleFuel} from '../../_lib/fuel/api.js';
export async function onRequest(context){
 // Explicit edge cache: Cache-Control alone does not ensure Functions responses are cached.
 const cache=globalThis.caches?.default,key=new Request(new URL('/api/fuel/prices',context.request.url),{method:'GET'});
 if(context.request.method==='GET'&&cache){const hit=await cache.match(key);if(hit)return hit;}
 const response=await handleFuel(context);
 if(context.request.method==='GET'&&response.status===200&&cache)context.waitUntil(cache.put(key,response.clone()));
 return response;
}
