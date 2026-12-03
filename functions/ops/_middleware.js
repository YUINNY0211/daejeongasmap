import {authorize} from '../_lib/metrics.js';
export async function onRequest(context){
 const operator=/^\/ops\/map(?:\/|$)/.test(new URL(context.request.url).pathname);
 const secure={'Cache-Control':operator?'private, no-store, no-transform':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'};
 try{await authorize(context.request,context.env);const response=await context.next();const headers=new Headers(response.headers);for(const [key,value] of Object.entries(secure))headers.set(key,value);return new Response(response.body,{status:response.status,headers});}
 catch{return new Response('관리자 인증이 필요하거나 인증이 만료되었습니다. 운영 Cloudflare Access 설정을 확인해 주세요.',{status:403,headers:{...secure,'X-Content-Type-Options':'nosniff'}});}
}
