import {performanceAbout} from './public-performance.js';
import {readMembership} from './membership.js';
import {authorize} from './metrics.js';
import {handleMetrics} from './metrics.js';
import {handle as citizen} from './citizen.js';
import {handleFuel} from './fuel/api.js';
import {onRequest as place} from '../api/place.js';
import {onRequest as insights} from '../api/insights.js';
import {onRequestGet as stationChanges} from '../api/fuel/station-changes.js';
export const operatorPrefix='/ops/map';
export const operatorHeaders={'Cache-Control':'private, no-store, no-transform','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'};
export function isPublicPage(path){return /^\/(?:index\.html|faq(?:\.html|\/)?|(?:about|car-washes|membership|cashback-guide|contact|notice|privacy|sources|terms|updates|oil-outlook|wash-weather|ontong|lowest|fuel-trends|station-prices|my-settings|fuel-news)\/?|notice\/(?:current-location)\/?)?$/.test(path);}
export function operatorHtml(html){
 // Read the same live asset. Never create a second map/data copy.
 return html.replace(/<script\b[^>]*src=["'][^"']*(?:cloudflareinsights\.com\/[^"']*|\/assets\/(?:metrics-client|ga4-client)\.js[^"']*)["'][^>]*>[\s\S]*?<\/script>/gi,'')
 .replace(/<head([^>]*)>/i,'<head$1><meta name="gasmap-operator-mode" content="excluded"><script src="/assets/operator-map.js?v=20261231-preview"></script>')
 .replaceAll('location.assign(pageRoutes[key])','location.assign(window.GasOperatorMode.url(pageRoutes[key]))');
}
export async function handleOperatorMap(context,deps={}){
 try{await authorize(context.request,context.env);}catch{return new Response('관리자 인증이 필요합니다.',{status:403,headers:operatorHeaders});}
 const url=new URL(context.request.url),path=url.pathname.slice(operatorPrefix.length)||'/';
 if(!url.pathname.startsWith(operatorPrefix+'/')&&url.pathname!==operatorPrefix)return new Response('Not found',{status:404,headers:operatorHeaders});
 if(context.request.headers.get('Sec-Fetch-Site')==='cross-site')return new Response('Forbidden',{status:403,headers:operatorHeaders});
 url.pathname=path;
 const scoped={...context,request:new Request(url,context.request),env:{...context.env,METRICS_ENABLED:'false',METRICS_OUTBOX_ENABLED:'false',OPS_STATISTICS_EXCLUDED:true}};
 let response;
 if(path.startsWith('/api/metrics/')){
  if(path==='/api/metrics/config')response=Response.json({enabled:false,excluded:true,version:1,timezone:'Asia/Seoul',visitor_tracking:false});
  else if(path==='/api/metrics/batch')response=Response.json({ok:true,excluded:true});
  else response=new Response('Not found',{status:404});
 }else if(path.startsWith('/api/citizen/'))response=await (deps.citizen||citizen)(scoped);
 else if(path==='/api/membership')response=Response.json(await readMembership(context.env.DB));
 else if(path==='/api/fuel/prices')response=await handleFuel(scoped);
 else if(path==='/api/fuel/station-changes')response=context.request.method==='GET'?await (deps.stationChanges||stationChanges)(scoped):new Response('Method not allowed',{status:405});
 else if(path==='/api/insights')response=await (deps.insights||insights)(scoped);
 else if(path==='/api/place')response=await (deps.place||place)(scoped);
 else if(isPublicPage(path)){
  if(!['GET','HEAD'].includes(context.request.method))return new Response('Method not allowed',{status:405,headers:operatorHeaders});
  const assetRequest=new Request(url,{method:context.request.method,cache:'no-store'}),assets=deps.assets||context.env.ASSETS;
  response=context.request.method==='GET'&&['/','/index.html','/about','/about/'].includes(path)?await (deps.performance||performanceAbout)({...scoped,request:assetRequest,next:request=>assets.fetch(request||assetRequest)}):await assets.fetch(assetRequest);
  const headers=new Headers(response.headers),redirect=headers.get('Location');
  if(redirect){const target=new URL(redirect,url);if(target.origin===url.origin&&isPublicPage(target.pathname)){target.pathname=operatorPrefix+target.pathname;headers.set('Location',target.href);}else return new Response('Unexpected asset redirect',{status:502,headers:operatorHeaders});}
  if(response.ok&&context.request.method!=='HEAD'&&(headers.get('Content-Type')||'').includes('text/html')){
   headers.delete('Content-Length');headers.delete('Content-Encoding');headers.delete('ETag');
   response=new Response(operatorHtml(await response.text()),{status:response.status,headers});
  }else response=new Response(response.body,{status:response.status,headers});
 }else response=new Response('Not found',{status:404});
 const headers=new Headers(response.headers);for(const [k,v]of Object.entries(operatorHeaders))headers.set(k,v);
 return new Response(response.body,{status:response.status,headers});
}
