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

import {test} from 'node:test';
import {collectOperations,pruneOperations} from '../functions/_lib/operations-schedule.js';
import {handleMetrics} from '../functions/_lib/metrics.js';
import vm from 'node:vm';
test('operator refresh keeps navigation silent and real auth denial visible',async()=>{
 const source=fs.readFileSync('assets/ops.js','utf8'),nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,textContent:'',replaceChildren(){}});return nodes.get(id);};
 const context=vm.createContext({version:0,citizenVersion:0,lastSources:{},lastData:{},dashboardRequests:new Map(),$:node,render(){},fetch:async()=>new Response('{}',{status:403})});
 vm.runInContext(source.slice(source.indexOf('function expired('),source.indexOf('async function read('))+'\nlet collectionPending;\n'+source.slice(source.indexOf('async function refreshCollection('),source.indexOf("$('opsRefresh').onclick=async")),context);
 vm.runInContext('expired(false)',context);assert.equal(node('sessionNotice').hidden,true);assert.equal(context.lastData,null);
 assert.equal(await vm.runInContext('refreshCollection()',context),false);assert.equal(node('sessionNotice').hidden,false);
 node('sessionNotice').hidden=true;context.fetch=async()=>new Response('{}',{status:503});assert.equal(await vm.runInContext('refreshCollection()',context),true);assert.equal(node('sessionNotice').hidden,true);
 let resolve;context.fetch=()=>new Promise(r=>resolve=r);const pending=vm.runInContext('refreshCollection()',context);context.version++;resolve(new Response('{}',{status:403}));assert.equal(await pending,false);assert.equal(node('sessionNotice').hidden,true);
 assert(source.includes("pagehide',()=>expired(false)"));
 const html=fs.readFileSync('ops/index.html','utf8');assert(html.includes('href="https://daejeongasmap.kr/" target="_blank"'));assert(!html.includes('href="/ops/map/" target="_blank"'));
});
test('operator refresh preserves caller auth checks and distinguishes downstream denial',async()=>{
 const origin='http://127.0.0.1:8802',token='isolated-local-admin-token-long-enough',env={LOCAL_TEST_MODE:'true',PUBLIC_ORIGIN:origin,LOCAL_ADMIN_TEST_TOKEN:token,OPS_COLLECTOR:{fetch:async()=>new Response('{}',{status:403})}},request=new Request(origin+'/api/metrics/refresh',{method:'POST',headers:{Origin:origin,'X-Local-Admin':token}});
 assert.equal((await handleMetrics({request,env,operatorRoute:true})).status,503);
 assert.equal((await handleMetrics({request:new Request(origin+'/api/metrics/refresh',{method:'POST',headers:{Origin:origin}}),env,operatorRoute:true})).status,403);
});
function scopedFixture(){const fixture=createDatabase();fixture.sql.exec(fs.readFileSync('migrations/operations-002.sql','utf8'));return fixture;}
test('scoped daily scheduler, bounded retries, shared lease and authenticated refresh',async()=>{
 const f=scopedFixture(),now=Date.parse('2026-12-23T09:00:00+09:00'),env={METRICS_DB:f.DB,OPS_COLLECTOR_ENABLED:'true'};let calls=0;
 const collector=async()=>{calls++;return {status:'success'};};
 try{
  assert.equal((await collectOperations(env,{now:now-60000,scheduled:true,collector})).status,'not_due');
  await Promise.all([collectOperations(env,{now,scheduled:true,collector}),collectOperations(env,{now,collector})]);assert.equal(calls,1);
  await collectOperations(env,{now:now+600000,scheduled:true,collector});assert.equal(calls,1);
  await collectOperations(env,{now:now+600000,collector});assert.equal(calls,2);
  for(let i=0;i<4;i++)await collectOperations(env,{now:now+86400000+i*600000,scheduled:true,collector:async()=>{calls++;return {status:'partial'};}});assert.equal(calls,5);
  let forwarded=0;const origin='http://127.0.0.1:8802',token='local-only-authorization-token-32-characters',auth={LOCAL_TEST_MODE:'true',PUBLIC_ORIGIN:origin,LOCAL_ADMIN_TEST_TOKEN:token,OPS_COLLECTOR:{fetch:async()=>{forwarded++;return Response.json({status:'success'});}}};
  const request=(headers={})=>new Request(origin+'/api/metrics/refresh',{method:'POST',headers:{Origin:origin,...headers}});
  assert.equal((await handleMetrics({request:request(),env:auth,operatorRoute:true})).status,403);
  assert.equal((await handleMetrics({request:request({'X-Local-Admin':token}),env:auth})).status,404);
  assert.equal((await handleMetrics({request:request({'X-Local-Admin':token,Origin:'https://invalid.example'}),env:auth,operatorRoute:true})).status,403);
  assert.equal((await handleMetrics({request:request({'X-Local-Admin':token}),env:auth,operatorRoute:true})).status,200);assert.equal(forwarded,1);
 }finally{f.close();}
});
test('scoped retention keeps daily snapshots, their current versions and active runs',async()=>{
 const f=scopedFixture(),now=Date.parse('2026-12-23T09:00:00+09:00'),old=now-20*86400000;
 try{
  f.sql.prepare("INSERT INTO ops_snapshots VALUES('cloudflare.rum','2026-12-01','Asia/Seoul','{}','latest',?,'confirmed',1)").run(old);
  for(const fingerprint of ['latest','superseded'])f.sql.prepare("INSERT INTO ops_snapshot_versions VALUES('cloudflare.rum','2026-12-01',?,'{}',?,'confirmed',1)").run(fingerprint,old);
  for(const[id,status,at]of [['expired','success',old],['active','running',old],['recent','success',now]])f.sql.prepare('INSERT INTO ops_runs VALUES(?,?,?,?,?)').run(id,at,at,status,'{}');
  const result=await pruneOperations(f.DB,now);assert.equal(result.versionsExamined,2);
  assert.deepEqual(f.sql.prepare('SELECT fingerprint FROM ops_snapshot_versions').all().map(r=>r.fingerprint),['latest']);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM ops_snapshots WHERE source='cloudflare.rum'").get().n,1);
  assert.deepEqual(f.sql.prepare('SELECT id FROM ops_runs ORDER BY id').all().map(r=>r.id),['active','recent']);
 }finally{f.close();}
});
