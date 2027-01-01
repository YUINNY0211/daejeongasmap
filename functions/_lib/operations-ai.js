// Optional, explicitly approved free-tier adapter. No calls by default.
export async function analyzeReport(env,report,now=Date.now()){
 if(env.OPS_AI_ENABLED!=='true'||env.OPS_AI_FREE_ONLY_VERIFIED!=='true'||!env.AI)return report.analysis;
 const db=env.OPS_ARCHIVE_DB||env.METRICS_DB;if(!db)return report.analysis;
 const model='@cf/meta/llama-3.2-1b-instruct';
 const facts={day:report.day,timezone:report.timezone,status:report.status,comparisons:report.comparisons,routes:report.routes,feature_state:report.features.state,features:report.features.rows.map(r=>({metric:r.metric,dimension:['naver','kakao','tmap','kakaonavi',''].includes(r.dimension)?r.dimension:'bounded_category',value:r.value})),attention:report.attention};
 const input=JSON.stringify(facts).slice(0,10000),fingerprint=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)))].map(n=>n.toString(16).padStart(2,'0')).join('');
 const existing=await db.prepare('SELECT status,result FROM ops_ai_runs WHERE day=?').bind(report.day).first();if(existing){const previous=JSON.parse(existing.result);return existing.status==='complete'&&previous.source_fingerprint===fingerprint?previous:{status:'AI 자료 갱신 대기 · 중복 호출 차단',note:'기존 요약과 현재 원자료가 다르거나 이전 실행이 미완료. 자동 재호출 없음.'};}
 const claim=await db.prepare('INSERT OR IGNORE INTO ops_ai_runs(day,started_at,status,result) VALUES(?,?,?,?)').bind(report.day,now,'pending','{}').run();if(!claim.meta.changes)return {status:'AI 중복 실행 차단'};
 try{const output=await env.AI.run(model,{messages:[{role:'system',content:'한국어 운영 보고 분석. 제공된 집계만 사용하고 누락은 0으로 추정하지 마세요. 잠정값과 요청 횟수의 한계를 표시하세요. 개인정보/원인/성과를 추측하지 말고 확인할 점 3개 이내로 답하세요. 수치 생성 금지.'},{role:'user',content:input}],max_tokens:256,temperature:0});
  if(typeof output.response!=='string')throw Error();const result={status:'AI 요약',model,source_fingerprint:fingerprint,text:output.response.slice(0,3000),note:'자동 생성 제안. 운영 변경을 실행하지 않음. 검증된 집계와 구분하여 검토.'};await db.prepare('UPDATE ops_ai_runs SET status=?,result=? WHERE day=?').bind('complete',JSON.stringify(result),report.day).run();return result;
 }catch{await db.prepare('UPDATE ops_ai_runs SET status=? WHERE day=?').bind('failed',report.day).run();return {status:'AI 실패 · 규칙 기반 요약 유지',facts:report.attention};}
}
