import {handleMetrics} from '../../_lib/metrics.js';
export async function onRequest(context){
 const url=new URL(context.request.url),name=url.pathname.replace(/^\/api\/metrics\/?/,'');
 const local=context.env.LOCAL_TEST_MODE==='true'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(context.env.PUBLIC_ORIGIN||'')&&url.origin===context.env.PUBLIC_ORIGIN;
 // Production administrator data must pass through the Access-protected /ops path.
 if(!['config','batch'].includes(name)&&!local)return new Response('Use the protected administrator path',{status:403,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive'}});
 const response=await handleMetrics(context);const headers=new Headers(response.headers);headers.set('X-Robots-Tag','noindex, nofollow, noarchive');return new Response(response.body,{status:response.status,headers});
}
