import {fuelPlan} from './plan.js';
export const codes=['B027','D047','B034','K015','C004'];
export const slots=['01:30','02:30','09:30','12:30','16:30','19:30'];
export const dispatchReady=env=>env.OPINET_ENABLED==='true'&&env.OPINET_API_PROFILE_VERIFIED==='true'&&!!env.FUEL_DB&&!!env.FUEL_QUEUE;
export const collectionReady=env=>dispatchReady(env)&&!!env.OPINET_API_KEY;
export const approvedMapping=fuelPlan.mapping;
export const queryPlan=[...fuelPlan.queries,{api:'avgSidoPrice',params:{sido:'17'}},{api:'avgSigunPrice',params:{sido:'17'}},{api:'avgAllPrice',params:{}}];
export function slotAt(now){const iso=new Date(now+32400000).toISOString();return {day:iso.slice(0,10),time:iso.slice(11,16)};}
export function nextCollection(now){const {day}=slotAt(now);const candidates=[];for(let i=0;i<2;i++)for(const slot of slots){const date=new Date(Date.parse(day+'T00:00:00+09:00')+i*86400000);const localDay=new Date(date.getTime()+32400000).toISOString().slice(0,10);const t=Date.parse(localDay+'T'+slot+':00+09:00');if(t>now)candidates.push(t);}return new Date(Math.min(...candidates)).toISOString();}
export function periodFor(env,now){
 if(env.OPINET_RESET_VERIFIED!=='true'&&env.OPINET_CONSERVATIVE_QUOTA==='true')return slotAt(now).day;
 if(env.OPINET_RESET_VERIFIED!=='true'||!['Asia/Seoul','UTC'].includes(env.OPINET_RESET_ZONE)||!/^\d{2}:\d{2}$/.test(env.OPINET_RESET_TIME||''))throw Error('quota_reset_unverified');
 const [h,m]=env.OPINET_RESET_TIME.split(':').map(Number);if(h>23||m>59)throw Error('quota_reset_unverified');
 const shifted=now+(env.OPINET_RESET_ZONE==='Asia/Seoul'?32400000:0)-(h*60+m)*60000;return new Date(shifted).toISOString().slice(0,10);
}
const allowed=new Set(approvedMapping.filter(s=>s.uniId).map(s=>s.uniId));
export function normalizeResponse(query,body,now){
 if(!body?.RESULT||!Array.isArray(body.RESULT.OIL))throw Error('invalid_response');
 if(body.RESULT.OIL.length>1000)throw Error('response_too_large');
 const out=[];
 function add(kind,region,uni,row){const price=Number(row.PRICE);if(!codes.includes(row.PRODCD)||!Number.isFinite(price)||price<=0||price>Number.MAX_SAFE_INTEGER)return;
  const registered=(row.TRADE_DT?String(row.TRADE_DT)+(row.TRADE_TM?' '+String(row.TRADE_TM):''):row.DATE?String(row.DATE):null);
  out.push({key:[kind,region,uni,row.PRODCD].join(':'),kind,region,uni_id:uni,fuel:row.PRODCD,price,registered_at:registered,collected_at:now,official_diff:kind!=='station'&&row.DIFF!==null&&row.DIFF!==undefined&&String(row.DIFF).trim()!==''&&Number.isFinite(Number(row.DIFF))?Number(row.DIFF):null,diff_basis:kind!=='station'?'opinet_previous_day':null,source_api:query.api});
 }
 for(const row of body.RESULT.OIL){
  if(query.api==='aroundAll'){if(allowed.has(row.UNI_ID))add('station','17',row.UNI_ID,{...row,PRODCD:query.params.prodcd});}
  else if(query.api==='detailById'){if(row.UNI_ID!==query.params.id)throw Error('identity_mismatch');if(allowed.has(row.UNI_ID))for(const price of row.OIL_PRICE||[])add('station','17',row.UNI_ID,price);}
  else if(query.api==='avgSidoPrice'){if(row.SIDOCD!=='17')throw Error('region_mismatch');add('daejeon','17','',row);}
  else if(query.api==='avgSigunPrice'){if(!['1701','1702','1703','1704','1705'].includes(row.SIGUNCD))throw Error('region_mismatch');add('district',row.SIGUNCD,'',row);}
  else if(query.api==='avgAllPrice')add('national','00','',row);
 }
 if(!out.length)throw Error('no_valid_prices');return out;
}
export function makeSnapshot(rows,{now=Date.now(),state='observed',local=false}={}){
 const snapshot={version:1,source:'한국석유공사 오피넷',mode:local?'local_import':'server_stored',queriedAt:new Date(now).toISOString(),nextCollectionAt:nextCollection(now),averages:{daejeon:{},districts:{},national:{}},recent:[],stations:{},coverage:{complete:false,note:'관측된 유종만 제공. 가격 누락은 미판매 판정이 아님.'}};
 const byUni=new Map();
 for(const row of rows){const p={price:row.price,state,registeredAt:row.registered_at,collectedAt:new Date(row.collected_at).toISOString(),lastSuccessAt:new Date(row.collected_at).toISOString(),source:'opinet',officialDiff:Number.isFinite(row.official_diff)?row.official_diff:null,diffBasis:row.diff_basis||null,observationDay:row.observation_day||null,observationSlot:row.observation_slot||null,...(row.kind==='station'?{movement:row.movement||null}:{})};
  if(row.kind==='station'){if(!byUni.has(row.uni_id))byUni.set(row.uni_id,{});byUni.get(row.uni_id)[row.fuel]=p;}
  else if(row.kind==='daejeon')snapshot.averages.daejeon[row.fuel]=p;
  else if(row.kind==='district'){snapshot.averages.districts[row.region]??={};snapshot.averages.districts[row.region][row.fuel]=p;}
  else if(row.kind==='national')snapshot.averages.national[row.fuel]=p;
  else if(row.kind==='national_recent')snapshot.recent.push({day:row.region,fuel:row.fuel,...p});
 }
 for(const s of approvedMapping.filter(s=>s.visible)){snapshot.stations[s.id]={uniId:s.uniId,fuels:byUni.get(s.uniId)||{}};}
 snapshot.coverage.linked=Object.values(snapshot.stations).filter(s=>Object.keys(s.fuels).length).length;snapshot.coverage.total=Object.keys(snapshot.stations).length;return snapshot;
}
