import {authorize} from '../../_lib/metrics.js';
import {readMembership,verifyMembership} from '../../_lib/membership.js';
export async function onRequest({request,env}){
 try{const actor=await authorize(request,env);if(request.method==='GET')return Response.json({...await readMembership(env.DB,{admin:true}),writesEnabled:env.MEMBERSHIP_WRITES_ENABLED==='true'&&env.OPS_ADMIN_WRITES_ENABLED==='true'},{headers:{'Cache-Control':'private, no-store'}});
 if(request.method!=='POST')return new Response('Method not allowed',{status:405});
 if(env.MEMBERSHIP_WRITES_ENABLED!=='true'||env.OPS_ADMIN_WRITES_ENABLED!=='true')return new Response('Not approved',{status:403});
 if(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return new Response('Forbidden',{status:403});
 if(!request.headers.get('Content-Type')?.startsWith('application/json')||Number(request.headers.get('Content-Length')||0)>60000)return new Response('Invalid body',{status:400});
 const raw=await request.text();if(raw.length>60000)return new Response('Invalid body',{status:400});return Response.json(await verifyMembership(env.DB,JSON.parse(raw),typeof actor==='string'?actor:'authenticated-operator'));
 }catch(e){return Response.json({error:e.status?e.message:'membership_unavailable'},{status:e.status||503});}
}
