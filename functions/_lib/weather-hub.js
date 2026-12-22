// Server-side ASOS 133. Never serialize credentials or request URLs.
export const hubFields='TM STN WD WS GST_WD GST_WS GST_TM PA PS PT PR TA TD HM PV RN RN_DAY RN_JUN RN_INT SD_HR3 SD_DAY SD_TOT WC WP WW CA_TOT CA_MID CH_MIN CT CT_TOP CT_MID CT_LOW VS SS SI ST_GD TS TE_005 TE_01 TE_02 TE_03 ST_SEA WH BF IR IX'.split(' ');
const hour=3600000;
function safeBody(text,key){if(!key)return true;let decoded=key;try{decoded=decodeURIComponent(key);}catch{}return ![key,decoded,encodeURIComponent(key)].filter(Boolean).some(v=>text.includes(v));}
export function hubSlot(now){return new Date(Math.floor((now-10*60000)/hour)*hour+32400000).toISOString().slice(0,13).replace(/[-T:]/g,'')+'00';}
// AWS RN_DAY is independent of ASOS rain sentinels and hourly RN values.
export function parseAwsRain(text,{now=Date.now(),slot=hubSlot(now)}={}){
 if(typeof text!=='string'||text.length>500000)throw Error('aws_invalid_response');
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(lines.some(s=>!s.startsWith('#')&&!/^\d{12}\s/.test(s)&&!/^(?:START\d*|\d*END)$/.test(s)))throw Error('aws_invalid_response');
 const rows=lines.filter(s=>/^\d{12}\s/.test(s));
 if(rows.length!==1)throw Error('aws_no_unique_row');
 const r=rows[0].split(/\s+/),tm=r[0];
 if(r.length!==14||tm!==slot||r[1]!=='133'||!/^\d{10}00$/.test(tm)||r.slice(1).some(v=>!/^[-+]?\d+(?:\.\d+)?$/.test(v)))throw Error('aws_station_or_time_mismatch');
 const at=tm.slice(0,4)+'-'+tm.slice(4,6)+'-'+tm.slice(6,8)+'T'+tm.slice(8,10)+':00:00+09:00',value=Number(r[4]);
 if(!Number.isFinite(Date.parse(at))||Date.parse(at)>now||new Date(Date.parse(at)+32400000).toISOString().replace(/[-T:]/g,'').slice(0,12)!==tm||!Number.isFinite(value))throw Error('aws_invalid_values');
 // AWS day resets at 00:01 KST: the exact 00:00 reading closes yesterday.
 const date=new Date(Date.parse(at)-(tm.slice(8)==='0000'?86400000:0)+32400000).toISOString().slice(0,10);
 return {station:133,observedAt:at,collectedAt:new Date(now).toISOString(),rainRaw:value,rainStatus:value<0?'missing':'valid',rain:value>=0?{value,unit:'mm',day:date,at,basis:'daily_accumulated',source:'KMA_AWS_RN_DAY'}:null};
}
export async function collectAwsRain(env,{now=Date.now(),fetcher=fetch}={}){
 const slot=hubSlot(now),u=new URL('https://apihub.kma.go.kr/api/typ01/url/awsh.php');
 for(const [k,v]of Object.entries({var:'RN',tm:slot,stn:'133',help:'0',authKey:env.KMA_HUB_KEY}))u.searchParams.set(k,v);
 let r;try{r=await fetcher(u,{signal:AbortSignal.timeout(15000)});}catch{throw Error('aws_network_error');}
 if(!r.ok)throw Error('aws_http_error');let text;try{text=await r.text();}catch{throw Error('aws_read_error');}
 if(!safeBody(text,env.KMA_HUB_KEY))throw Error('aws_unsafe_response');return parseAwsRain(text,{now,slot});
}
export function parseHubRows(text,now=Date.now()){
 if(typeof text!=='string'||text.length>500000)throw Error('hub_invalid_response');
 const lines=text.trim().split(/\r?\n/),header=lines.find(s=>/^#\s*YYMMDDHHMI\s+STN\s/.test(s)||/^#\s*TM\s+STN\s/.test(s));
 if(!header)throw Error('hub_schema_missing');
 const names=header.replace(/^#\s*/,'').trim().split(/\s+/);names[0]='TM';
 const flat=names.length===46&&names.every((v,i)=>v===hubFields[i]);
 // ASOS text responses use a two-line header: RN + DAY, GST + WD, etc.
 // Validate both complete rows before applying the fixed 46-field positions.
 const suffix=lines[lines.indexOf(header)+1]?.replace(/^#\s*/,'').trim().replace(/\s+/g,' ');
 const officialSuffix='KST ID 16 m/s WD WS TM hPa hPa - hPa C C % hPa mm DAY JUN INT HR3 DAY TOT -- -- ---------------------- TOT MID MIN -------- TOP MID LOW GD C 5 10 20 30 SEA m -- - -';
 const split=names.length===46&&names.every((v,i)=>v===hubFields[i].split('_')[0])&&suffix===officialSuffix;
 if(!flat&&!split)throw Error('hub_schema_mismatch');
 const rows=lines.filter(s=>s.trim()&&!s.trim().startsWith('#')).map(s=>s.trim().split(/\s+/));
 if(!rows.length||rows.some(r=>r.length!==46))throw Error('hub_no_valid_rows');
 const parsed=rows.map(r=>{if(r[1]!=='133'||!/^\d{12}$/.test(r[0]))throw Error('hub_station_or_time');const tm=r[0],at=tm.slice(0,4)+'-'+tm.slice(4,6)+'-'+tm.slice(6,8)+'T'+tm.slice(8,10)+':'+tm.slice(10,12)+':00+09:00';if(!Number.isFinite(Date.parse(at))||Date.parse(at)>now||new Date(Date.parse(at)+32400000).toISOString().replace(/[-T:]/g,'').slice(0,12)!==tm)throw Error('hub_invalid_time');const vs=Number(r[32]),rain=Number(r[16]);if(!Number.isFinite(vs)||!Number.isFinite(rain))throw Error('hub_invalid_values');const midnight=tm.slice(8)==='0000',rainDay=new Date(Date.parse(at)-(midnight?86400000:0)+32400000).toISOString().slice(0,10);return {station:133,observedAt:at,collectedAt:new Date(now).toISOString(),visibility:vs>=0?{value:vs/100,unit:'km',raw:vs,at}:null,rain:rain>=0?{value:rain,unit:'mm',day:rainDay,at,basis:'daily_accumulated'}:null,rainStatus:rain<0?'unconfirmed_negative':'valid',rainRaw:rain,ir:r[44],fields:Object.fromEntries(['RN','RN_DAY','RN_JUN','RN_INT','SD_HR3','SD_DAY','SD_TOT','WC','WP','WW','IR','IX'].map(key=>[key,r[hubFields.indexOf(key)]]))};});
 return parsed.sort((a,b)=>Date.parse(a.observedAt)-Date.parse(b.observedAt));
}
export const parseHub=(text,now=Date.now())=>parseHubRows(text,now).at(-1);
export function mergeHub(previous,next){if(previous&&Date.parse(next.observedAt)<Date.parse(previous.observedAt))throw Error('hub_out_of_order');return {...next,lastGoodVisibility:next.visibility||previous?.lastGoodVisibility||previous?.visibility||null,lastGoodRain:next.rain||previous?.lastGoodRain||previous?.rain||null};}
export async function collectHub(env,{now=Date.now(),fetcher=fetch,previous}={}){
 const u=new URL('https://apihub.kma.go.kr/api/typ01/url/kma_sfctm2.php');u.searchParams.set('tm',hubSlot(now));u.searchParams.set('stn','133');u.searchParams.set('help','1');u.searchParams.set('authKey',env.KMA_HUB_KEY);
 let r;try{r=await fetcher(u,{signal:AbortSignal.timeout(15000)});}catch{throw Error('hub_network_error');}if(!r.ok)throw Error('hub_http_error');let text;try{text=await r.text();}catch{throw Error('hub_read_error');}if(!safeBody(text,env.KMA_HUB_KEY))throw Error('hub_unsafe_response');const parsed=parseHub(text,now);if(new Date(Date.parse(parsed.observedAt)+32400000).toISOString().replace(/[-T:]/g,'').slice(0,12)!==hubSlot(now))throw Error('hub_requested_time_mismatch');if(now-Date.parse(parsed.observedAt)>3*hour)throw Error('hub_stale_response');return mergeHub(previous,parsed);
}
// Recovery only for a known gap, never a visitor request or a bulk historical import.
export async function collectHubRange(env,{start,end,now=Date.now(),fetcher=fetch}={}){
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||end>now||start<now-14*86400000)throw Error('hub_invalid_range');
 const format=at=>new Date(at+32400000).toISOString().replace(/[-T:]/g,'').slice(0,12),u=new URL('https://apihub.kma.go.kr/api/typ01/url/kma_sfctm3.php');for(const[k,v]of Object.entries({tm1:format(start),tm2:format(end),stn:'133',help:'1',authKey:env.KMA_HUB_KEY}))u.searchParams.set(k,v);
 let r;try{r=await fetcher(u,{signal:AbortSignal.timeout(15000)});}catch{throw Error('hub_network_error');}if(!r.ok)throw Error('hub_http_error');let text;try{text=await r.text();}catch{throw Error('hub_read_error');}if(!safeBody(text,env.KMA_HUB_KEY))throw Error('hub_unsafe_response');const rows=parseHubRows(text,now);if(rows.some(p=>Date.parse(p.observedAt)<start||Date.parse(p.observedAt)>end)||new Set(rows.map(p=>p.observedAt)).size!==rows.length)throw Error('hub_range_mismatch');return rows;
}
