import {handle} from '../../_lib/citizen.js';
export async function onRequest(context){
 const url=new URL(context.request.url);
 // New production administration is under Access-protected /ops only.
 // Prevent an old bearer-only entry point bypassing the Access session policy.
 if(url.pathname.startsWith('/api/citizen/admin/')){
  const local=context.env.LOCAL_TEST_MODE==='true'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(context.env.PUBLIC_ORIGIN||'')&&url.origin===context.env.PUBLIC_ORIGIN;
  if(!local)return new Response('Use the protected administrator path',{status:403,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 }
 return handle(context);
}
