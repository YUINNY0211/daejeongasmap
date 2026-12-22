const source='https://www.eia.gov/dnav/pet/hist/RWTCd.htm';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
 if(request.method!=='POST')return json({error:'method_not_allowed'},405);
 if(!env.EIA_PUBLISH_SECRET||!env.INSIGHTS_DB)return json({error:'not_configured'},503);
 const time=request.headers.get('X-Publish-Time'),sig=request.headers.get('X-Publish-Signature');
 if(!/^\d{13}$/.test(time||'')||Math.abs(Date.now()-Number(time))>300000||!/^[a-f0-9]{64}$/.test(sig||''))return json({error:'unauthorized'},401);
 if(Number(request.headers.get('Content-Length'))>65536)return json({error:'too_large'},413);
 const reader=request.body?.getReader();if(!reader)return json({error:'invalid_body'},400);const chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();return json({error:'too_large'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}const text=new TextDecoder().decode(bytes);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.EIA_PUBLISH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),v=>parseInt(v,16)),new TextEncoder().encode(time+'.'+text)))return json({error:'unauthorized'},401);
 let p;try{p=JSON.parse(text);}catch{return json({error:'invalid_json'},400);}
 const at=Date.parse(p.retrievedAt),today=new Date().toISOString().slice(0,10);
 if(p.provider!=='EIA'||p.series!=='RWTC'||p.source!==source||p.unit!=='USD/barrel'||!Number.isFinite(at)||at>Date.now()+300000||at<Date.now()-14*86400000||!/^[a-f0-9]{64}$/.test(p.sourceSha256||'')||!Array.isArray(p.points)||!p.points.length||p.points.length>125)return json({error:'invalid_publication'},400);
 const seen=new Set();for(const row of p.points){if(!/^\d{4}-\d{2}-\d{2}$/.test(row.day||'')||!Number.isFinite(Date.parse(row.day+'T00:00:00Z'))||new Date(row.day+'T00:00:00Z').toISOString().slice(0,10)!==row.day||row.day>today||!Number.isFinite(row.price)||row.price<=0||seen.has(row.day)||at-Date.parse(row.day+'T00:00:00Z')>122*86400000)return json({error:'invalid_observation'},400);seen.add(row.day);}
 for(const name of ['publicationDay','nextReleaseDay'])if(p[name]!==null&&p[name]!==undefined&&(!/^\d{4}-\d{2}-\d{2}$/.test(p[name])||!Number.isFinite(Date.parse(p[name]+'T00:00:00Z'))))return json({error:'invalid_metadata'},400);
 const old=await env.INSIGHTS_DB.prepare("SELECT payload FROM insight_records WHERE provider='EIA' AND kind='publication_metadata' ORDER BY collected_at DESC LIMIT 1").first();
 if(old&&Date.parse(JSON.parse(old.payload).retrievedAt)>=at)return json({state:'already_current'});
 const sql="INSERT INTO insight_oil_points(provider,series,day,price,retrieved_at,source_ref) SELECT 'EIA','RWTC',json_extract(value,'$.day'),json_extract(value,'$.price'),?,? FROM json_each(?) WHERE 1 ON CONFLICT(provider,series,day) DO UPDATE SET price=excluded.price,retrieved_at=excluded.retrieved_at,source_ref=excluded.source_ref WHERE excluded.retrieved_at>insight_oil_points.retrieved_at";
 await env.INSIGHTS_DB.batch([
  env.INSIGHTS_DB.prepare(sql).bind(at,source+';sha256='+p.sourceSha256,JSON.stringify(p.points)),
  env.INSIGHTS_DB.prepare("INSERT OR IGNORE INTO insight_records VALUES('EIA','publication_metadata',?,?,?)").bind(at,at,JSON.stringify({publicationDay:p.publicationDay||null,nextReleaseDay:p.nextReleaseDay||null,retrievedAt:p.retrievedAt,sourceSha256:p.sourceSha256,method:'official XLS / established Python parser'}))
 ]);
 return json({state:'saved',observations:p.points.length,retrievedAt:p.retrievedAt});
}
