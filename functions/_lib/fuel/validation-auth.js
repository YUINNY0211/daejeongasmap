import {Fault} from '../security.js';
const cache=new Map(),deny=()=>{throw new Fault(403,'admin_denied');};
const decode=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))deny();return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));};
export async function verifyFuelAdmin(request,env,fetcher=fetch){
 if(new URL(request.url).origin!=='https://daejeongasmap.kr'||env.LOCAL_TEST_MODE==='true')deny();
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER||'')||!env.ACCESS_AUD||env.ADMIN_EMAILS!=='daejeongasmap@gmail.com')deny();
 try{const raw=request.headers.get('Cf-Access-Jwt-Assertion')||'';if(raw.length>16384)deny();const parts=raw.split('.');if(parts.length!==3)deny();const head=JSON.parse(new TextDecoder().decode(decode(parts[0]))),claim=JSON.parse(new TextDecoder().decode(decode(parts[1])));
  if(head.alg!=='RS256'||typeof head.kid!=='string'||head.crit)deny();let keys=cache.get(env.ACCESS_ISSUER);
  if(!keys||keys.until<Date.now()){const r=await fetcher(env.ACCESS_ISSUER+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)deny();keys={until:Date.now()+300000,keys:(await r.json()).keys};cache.set(env.ACCESS_ISSUER,keys);}
  const jwk=keys.keys.find(k=>k.kid===head.kid&&k.kty==='RSA'&&(!k.use||k.use==='sig'));if(!jwk)deny();const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))deny();
  const now=Math.floor(Date.now()/1000),aud=Array.isArray(claim.aud)?claim.aud:[claim.aud];
  if(claim.iss!==env.ACCESS_ISSUER||!aud.includes(env.ACCESS_AUD)||!Number.isFinite(claim.exp)||claim.exp<=now||!Number.isFinite(claim.iat)||claim.iat>now+30||claim.exp<=claim.iat||(claim.nbf!==undefined&&(!Number.isFinite(claim.nbf)||claim.nbf>now))||claim.email?.toLowerCase()!==env.ADMIN_EMAILS)deny();
  return true;
 }catch{deny();}
}
