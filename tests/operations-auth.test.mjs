import assert from 'node:assert/strict';
import {admin} from '../functions/_lib/security.js';
import {onRequest} from '../functions/ops/_middleware.js';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);jwk.kid='test-key';
const issuer='https://ops-unit-test.cloudflareaccess.com',now=Math.floor(Date.now()/1000),env={ACCESS_ISSUER:issuer,ACCESS_AUD:'test-audience',ADMIN_EMAILS:'admin@example.com',ABUSE_HMAC_SECRET:'a'.repeat(64)};
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function token(changes={}){const content=encode({alg:'RS256',kid:'test-key'})+'.'+encode({iss:issuer,aud:['test-audience'],email:'admin@example.com',iat:now-10,exp:now+3600,...changes}),signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(content));return content+'.'+Buffer.from(signature).toString('base64url');}
const valid=await token(),request=jwt=>new Request('https://daejeongasmap.kr/ops/',{headers:{'Cf-Access-Jwt-Assertion':jwt}});
const fetcher=async()=>Response.json({keys:[jwk]});
assert.equal((await admin(request(valid),env,fetcher)).length,64);
for(const changes of [{exp:now-1},{iat:now+60},{aud:['wrong']},{iss:'https://evil.test'},{email:'other@example.com'},{nbf:now+60}])await assert.rejects(admin(request(await token(changes)),env,fetcher),error=>error.status===403);
for(const host of ['https://test.pages.dev','https://preview.daejeongasmap.kr','http://daejeongasmap.kr','https://daejeongasmap.kr:444'])assert.equal((await onRequest({env,request:new Request(host+'/ops',{headers:{'Cf-Access-Jwt-Assertion':valid}}),next:()=>new Response('SHOULD NOT BE EXPOSED')})).status,403);
const approved=await onRequest({env,request:request(valid),next:()=>new Response('authorized')});assert.equal(approved.status,200);assert.equal(approved.headers.get('Cache-Control'),'no-store');
assert.equal((await onRequest({env:{...env,LOCAL_TEST_MODE:'true',PUBLIC_ORIGIN:'http://127.0.0.1:8801'},request:request(valid),next:()=>new Response('forbidden local configuration')})).status,403);
console.log('PASS signed JWT/email/audience/issuer/time checks, canonical/preview gates, cache protection and local-mode production fail-closed (mock keys only; actual OTP unverified)');
