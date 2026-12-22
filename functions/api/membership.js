import {readMembership} from '../_lib/membership.js';
export async function onRequest({request,env}){if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});try{return Response.json(await readMembership(env.DB),{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'membership_unavailable'},{status:503});}}
