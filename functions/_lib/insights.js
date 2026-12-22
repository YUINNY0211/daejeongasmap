import {readWeatherState} from './weather-store.js';
import {detailData} from '../../assets/weather-detail-model.js';
import {oilAnalysis,weatherAnalysis,insightRules,oilTrendRules,calendarStart} from '../../assets/insight-model.js';
import {trendPayload,averageKeys} from './fuel/trends.js';
export async function readInsights(env,now=Date.now()){
 const db=env.INSIGHTS_DB;let points=[],state={payload:{},collectedAt:null},publication=null;if(db){points=(await db.prepare("SELECT day,price FROM insight_oil_points WHERE provider='EIA' AND series='RWTC' AND day>=? ORDER BY day").bind(calendarStart(now,3)).all()).results;publication=await db.prepare("SELECT payload FROM insight_records WHERE provider='EIA' AND kind='publication_metadata' ORDER BY collected_at DESC LIMIT 1").first();state=await readWeatherState(db,now);}
 let domestic=[],city=[];try{const keys=averageKeys.filter(k=>k.endsWith('B027')),from=calendarStart(now,3),history=(await env.FUEL_DB.prepare('SELECT * FROM fuel_price_history WHERE key IN (?,?) AND observation_day>=? ORDER BY collected_at').bind(...keys,from).all()).results,current=(await env.FUEL_DB.prepare('SELECT * FROM fuel_prices WHERE key IN (?,?)').bind(...keys).all()).results,t=trendPayload(history,current,{period:'all',now});domestic=t.series?.B027?.national||[];city=t.series?.B027?.daejeon||[];}catch{}
 const row=state.collectedAt?{collected_at:state.collectedAt}:null,weatherData=state.payload,oil=oilAnalysis(points,domestic,city,now,publication?JSON.parse(publication.payload):null);
 // A new publication starts after its issue hour. Preserve only that current
 // hour from a still-fresh, earlier official receipt. The same forecast field
 // is shared by the wash decision and detailed forecast; actual observations stay separate.
 let washData=weatherData;
 const currentHour=Math.floor(now/3600000)*3600000;
 if(db&&weatherData.forecastIssuedAt&&!(weatherData.hours||[]).some(h=>Date.parse(h.at)===currentHour&&Number.isFinite(h.pop))){
  const saved=await db.prepare("SELECT payload FROM insight_records WHERE provider='weather' AND kind='forecast' AND issued_at<? AND issued_at>=? ORDER BY issued_at DESC LIMIT 1").bind(Date.parse(weatherData.forecastIssuedAt),now-12*3600000).first();
  const previous=saved?JSON.parse(saved.payload):null,point=previous?.hours?.find(h=>Date.parse(h.at)===currentHour&&['temp','pop','pty','rainMm'].every(k=>Number.isFinite(h[k])));
  if(point){const latest=(weatherData.hours||[]).find(h=>Date.parse(h.at)===currentHour)||{},merged={...point,...Object.fromEntries(Object.entries(latest).filter(([,value])=>value!==null&&value!==undefined)),popIssuedAt:Number.isFinite(latest.pop)?weatherData.forecastIssuedAt:previous.forecastIssuedAt};washData={...weatherData,hours:[merged,...(weatherData.hours||[]).filter(h=>Date.parse(h.at)!==currentHour)]};}
 }
 const weather=weatherAnalysis(washData,now);
 return {version:1,generatedAt:new Date(now).toISOString(),oil:{...oil,internationalSource:{provider:'EIA',series:'WTI Cushing 현물',unit:'USD/배럴',url:'https://www.eia.gov/dnav/pet/hist/RWTCd.htm',latestDay:points.at(-1)?.day||null,...(publication?JSON.parse(publication.payload):{})},domesticSource:{provider:'한국석유공사 오피넷',series:'전국·대전 휘발유 평균',unit:'원/L',url:'https://www.opinet.co.kr/'}},weather:{...weather,detail:detailData(washData,now),nationalWarnings:weatherData.nationalWarnings||[],localWarnings:weatherData.localWarnings||[],weatherInformation:weatherData.weatherInformation||[],airWeekly:weatherData.airWeekly||[],importedSource:weatherData.importedSource||null,mediumIssueUnverified:weatherData.mediumIssueUnverified===true,ultraHours:weatherData.ultraHours||[],ultraIssuedAt:weatherData.ultraIssuedAt||null,current:weatherData.current||null,air:weatherData.air||null,airForecast:weatherData.airForecast||[],forecastIssuedAt:weatherData.forecastIssuedAt||null,mediumIssuedAt:weatherData.mediumIssuedAt||null,collectedAt:row?new Date(row.collected_at).toISOString():null,sourceState:row?'stored':'not_connected',sources:{weather:'기상청',air:'에어코리아'},limitations:weatherData.limitations||['공식 예보·관측 자료를 아직 확보하지 못했습니다.','대전 관련 기상특보·황사·안개 자료는 확인되지 않은 경우 판단에서 제외합니다.']},rules:{...insightRules,oil:oilTrendRules}};
}
export async function rotateWeather(db,now){
 const cutoff=now-14*86400000,weatherCutoff=now-24*3600000;
 const results=await db.batch([
  db.prepare("DELETE FROM insight_records WHERE rowid IN (SELECT r.rowid FROM insight_records r WHERE r.provider IN('weather','air') AND r.collected_at<? AND (r.kind LIKE 'raw_%' OR r.kind LIKE 'collection_metrics_%' OR r.kind='imported_raw' OR r.issued_at NOT IN (SELECT s.issued_at FROM insight_records s WHERE s.provider=r.provider AND s.kind=r.kind ORDER BY s.issued_at DESC LIMIT 2)) ORDER BY r.collected_at LIMIT 256)").bind(weatherCutoff),
  db.prepare('DELETE FROM insight_job_failures WHERE failed_at<?').bind(cutoff),
  db.prepare('DELETE FROM insight_decisions WHERE issued_at<? AND issued_at NOT IN (SELECT issued_at FROM insight_decisions ORDER BY issued_at DESC LIMIT 2)').bind(weatherCutoff),
  db.prepare("DELETE FROM insight_jobs WHERE provider IN('weather','weather-medium','weather-hub','weather-aws-rain','weather-retention','weather-context','weather-ultra','weather-ultra-adapter-repair','weather-current','weather-day-extrema','air','air-forecast','air-weekly') AND attempted_at<?").bind(cutoff)
 ]);return {pastHours:24,lastGoodPerKind:2,maxRecordDeletes:256,recordsDeleted:results[0].meta.changes,errorLogDays:14};
}
