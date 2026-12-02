import assert from 'node:assert/strict';import fs from 'node:fs';
import {createDatabase} from './helpers/local-api.mjs';
import {scheduledRun} from '../workers/operations/index.js';
import {analyzeReport} from '../functions/_lib/operations-ai.js';
import {countGmail} from '../functions/_lib/operations-google.js';
const f=createDatabase();for(const file of ['operations-001.sql','operations-002.sql'])f.sql.exec(fs.readFileSync('migrations/'+file,'utf8'));
const now=Date.parse('2026-11-30T00:10:00Z');
assert.equal((await scheduledRun({},{})).status,'disabled');
const originalFetch=globalThis.fetch;globalThis.fetch=async url=>{if(url==='https://www.cloudflarestatus.com/api/v2/status.json')return Response.json({status:{indicator:'none'}});throw Error('Network forbidden');};
try{await scheduledRun({OPS_COLLECTOR_ENABLED:'true',OPS_REPORTS_ENABLED:'true',DB:f.DB,METRICS_DB:f.DB},{scheduledTime:now});assert.equal(f.sql.prepare('SELECT day FROM ops_reports').get().day,'2026-11-29');}finally{globalThis.fetch=originalFetch;}
const report={day:'2026-11-29',timezone:'Asia/Seoul',status:'provisional',comparisons:{},routes:[],features:{state:'unknown',rows:[]},attention:['source missing'],analysis:{status:'AI 미연동'}};let calls=0;
const env={METRICS_DB:f.DB,AI:{run:async()=>{calls++;return {response:'검증용 요약'};}}};
await analyzeReport(env,report,now);assert.equal(calls,0);
env.OPS_AI_ENABLED='true';env.OPS_AI_FREE_ONLY_VERIFIED='true';await analyzeReport(env,report,now);await analyzeReport(env,report,now);assert.equal(calls,1);
const changed=await analyzeReport(env,{...report,attention:['updated data']},now);assert.match(changed.status,/갱신 대기/);assert.equal(calls,1);
const urls=[];const mail=await countGmail({OPS_GOOGLE_ACCESS_TOKEN:'TEST_ONLY',OPS_GMAIL_ACCOUNT:'test@example.com'},'2026-11-29',async url=>{urls.push(url);if(url.endsWith('/profile'))return Response.json({emailAddress:'test@example.com'});return Response.json({messages:[]});},now);
assert.equal(mail.matched_received,0);assert.equal(mail.inquiry_count,null);assert.equal(mail.pending_inquiries,null);assert.ok(urls.every(url=>!url.includes('format=full')));
f.close();console.log('PASS UTC/KST 09:00 catch-up report, disabled-by-default AI, daily call dedupe/revision guard and Gmail classification unknown-vs-zero');
