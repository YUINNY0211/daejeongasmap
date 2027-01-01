import {operationsSources} from './operations-sources.js';
import {kstDay} from './operations-store.js';
import {analyzeReport} from './operations-ai.js';
export async function buildOperatingReport(env,day,now=Date.now()){
 const sources=await operationsSources(env,day,day),previous=kstDay(Date.parse(day+'T00:00:00+09:00')-86400000),prior=await operationsSources(env,previous,previous);
 let features=[],collection='미수집';
 if(env.METRICS_DB&&env.LOCAL_DASHBOARD_REAL_ONLY!=='true'){try{features=(await env.METRICS_DB.prepare('SELECT source,metric,dimension,value FROM metric_daily WHERE day=? ORDER BY source,metric,dimension').bind(day).all()).results;collection=env.LOCAL_TEST_MODE==='true'?'로컬 시험':'관측값';}catch{collection='조회 실패';}}
 const compare=key=>{const current=sources.traffic.total?.[key],before=prior.traffic.total?.[key];return {current:current??null,previous:before??null,difference:Number.isFinite(current)&&Number.isFinite(before)?current-before:null,percent:Number.isFinite(current)&&before>0?(current-before)/before*100:null};};
 const routes=['naver','kakao','tmap','kakaonavi'].map(app=>({app,requests:features.filter(r=>r.source==='client'&&r.metric==='route_request'&&r.dimension===app).reduce((n,r)=>n+r.value,0),observed:features.some(r=>r.source==='client'&&r.metric==='route_request'&&r.dimension===app)}));const total=routes.reduce((n,r)=>n+r.requests,0);
 const attention=[];if(!sources.traffic.total)attention.push('방문 통계 조회 범위 누락. 0건으로 해석 금지.');if(sources.traffic.days.some(d=>d.sampled))attention.push('Cloudflare 표본 추출 자료 포함.');if(sources.google.status==='미연동')attention.push('Google Search Console 미연동.');if(!sources.gmail.days?.length)attention.push('Gmail 해당일 조회 자료 없음.');if(collection==='로컬 시험')attention.push('기능별 지표는 로컬 시험 자료이며 시민 실적이 아님.');
 return {definition_version:2,title:'⛽ 대전가스맵 일일 운영 보고',day,timezone:'Asia/Seoul',generated_at:new Date(now).toISOString(),status:sources.traffic.days.length&&sources.traffic.days.every(d=>d.collection_state==='confirmed')?'confirmed':'provisional',comparisons:{visits:compare('visits'),page_views:compare('page_views')},sources,features:{state:collection,rows:features},routes:routes.map(r=>({...r,requests:r.observed?r.requests:null,percent:r.observed&&total>0?r.requests/total*100:null})),attention,analysis:{status:'규칙 기반 요약 · AI 미연동',facts:attention,note:'외부 AI·유료 API 호출 없음. 생성형 AI 분석은 별도 승인 후 연결.'},notes:['전일 마감 후 조회 자료도 정정 가능하므로 공식 확정 상태와 구분.','누적 최초 전사본을 API 일별 합계에 더하지 않음.','앱 실행 요청은 외부 앱 성공·목적지 도착이 아님.','Gmail 알림과 시민 DB를 합산하지 않음.']};
}
export async function saveDailyReport(env,day,now=Date.now()){
 const report=await buildOperatingReport(env,day,now);
 report.analysis=await analyzeReport(env,report,now);
 const db=env.OPS_ARCHIVE_DB||env.METRICS_DB;
 await db.prepare('INSERT INTO ops_reports(day,payload,generated_at,status) VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET payload=excluded.payload,generated_at=excluded.generated_at,status=excluded.status WHERE excluded.generated_at>=ops_reports.generated_at').bind(day,JSON.stringify(report),now,report.status).run();return report;
}
