import {handleMetrics} from '../../../_lib/metrics.js';
// Same Access application/audience as /ops. Public config/batch stay outside /ops.
export async function onRequest(context){
 const url=new URL(context.request.url),name=url.pathname.replace(/^\/ops\/api\/metrics\/?/,'');
 if(!['refresh','achievements','summary','csv','report','citizen','integrations','daily-report','reports'].includes(name))return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 url.pathname='/api/metrics/'+name;
 const response=await handleMetrics({...context,operatorRoute:true,request:new Request(url,context.request)}),headers=new Headers(response.headers);headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
 return new Response(response.body,{status:response.status,headers});
}
