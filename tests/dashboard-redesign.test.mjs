import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dashboardDays,dayModel,periodModel,dashboardCsv,encodeCsv} from '../assets/ops-dashboard-model.js';
import {trafficSnapshot} from '../functions/_lib/operations-sources.js';
import {handleMetrics,ingest} from '../functions/_lib/metrics.js';
import {createDatabase,origin} from './helpers/local-api.mjs';
const payload=(day,visits,mobile)=>({day,partial:false,data:{total:[{count:visits*2,sum:{visits}}],devices:[{dimensions:{deviceType:'mobile'},sum:{visits:mobile}},{dimensions:{deviceType:'desktop'},sum:{visits:visits-mobile}}],referrers:[{dimensions:{refererHost:'naver.com'},sum:{visits}}]}});
const rum={days:[payload('2026-11-29',10,7),payload('2026-11-30',20,8),payload('2026-12-01',0,0)]},traffic=trafficSnapshot(rum,'2026-11-29','2026-12-02');
const rows=[{day:'2026-11-29',source:'client',metric:'station_detail',dimension:'222',value:3},{day:'2026-11-30',source:'client',metric:'district_filter',dimension:'서구',value:0},{day:'2026-11-30',source:'client',metric:'route_request',dimension:'naver',value:2},{day:'2026-11-30',source:'client',metric:'search',dimension:'',value:4}];
const days=dashboardDays('2026-11-29','2026-12-02',traffic,rows,{'222':'=검증용 주유소'});
assert.deepEqual(days.map(d=>d.visits),[10,20,0,null]);assert.equal(days[0].devices[0].percent,70);assert.equal(days[1].devices[0].percent,40);
assert.equal(days[1].features.district_filter,0);assert.equal(days[0].features.district_filter,null);assert.equal(days[1].features.station_detail,null);
assert.equal(days[1].apps[0].percent,100);assert.equal(days[1].apps[1].value,null);assert.equal(days[1].detail.some(r=>r.metric==='search'),false);
assert.equal(days[0].home,null);assert.equal(days[0].returning,null);assert.equal(periodModel(days).visits,null);assert.equal(periodModel(days.slice(0,2)).visits,30);
const summary=dashboardCsv(days),detail=dashboardCsv(days,'details');assert.ok(summary.startsWith('\ufeff'));assert.equal(summary.split('\r\n').length,5);assert.ok(summary.includes('미수집'));
assert.ok(detail.includes("'=검증용 주유소"));assert.ok(!detail.includes('현재 위치'));assert.ok(!detail.includes('주소 복사'));assert.ok(!detail.includes('전화 연결'));assert.equal(detail.split('\r\n').length,21);
assert.ok(encodeCsv([['\t=1+1','\n@SUM(A1)','한글,"값"']]).includes("'\t=1+1"));
const db=createDatabase();db.sql.exec(fs.readFileSync('migrations/operations-001.sql','utf8'));db.sql.exec(fs.readFileSync('migrations/operations-002.sql','utf8'));
const env={METRICS_DB:db.DB,DB:db.DB,METRICS_ENABLED:'true',LOCAL_TEST_MODE:'true',LOCAL_ADMIN_TEST_TOKEN:'t'.repeat(32),PUBLIC_ORIGIN:origin,OPS_SOURCE_LOADER:async()=>({rum})};
for(const r of rows)db.sql.prepare('INSERT INTO metric_daily VALUES(?,?,?,?,?,?)').run(r.day,r.source,r.metric,r.dimension,r.value,Date.now());
const get=(route,auth=true)=>handleMetrics({env,request:new Request(origin+'/api/metrics/'+route,{headers:auth?{'X-Local-Admin':'t'.repeat(32)}:{}})});
assert.equal((await get('csv?start=2026-11-29&end=2026-11-30',false)).status,403);
for(const period of ['day','week','month','year','cumulative']){const res=await get('summary?start=2026-11-29&end=2026-11-30&period='+period);assert.equal(res.status,200);const body=await res.json();assert.equal(body.period,period);assert.equal(body.daily_rows.length,4);assert.equal(body.stations['222'],'검증용 주유소');}
for(const kind of ['summary','details']){const res=await get('csv?start=2026-11-29&end=2026-11-30&kind='+kind);assert.equal(res.status,200);const bytes=new Uint8Array(await res.arrayBuffer());assert.deepEqual([...bytes.slice(0,3)],[239,187,191]);const value=new TextDecoder().decode(bytes);assert.ok(!value.includes('2026-12-01'));assert.ok(!value.includes('주소 복사'));}
assert.equal((await get('summary?start=2026-11-30&end=2026-11-29')).status,400);
assert.equal((await get('csv?start=2026-11-29&end=2026-11-30&kind=bad')).status,400);
const ignored=await ingest(env,{id:'excluded_new_metric_12345',events:[{metric:'address_copy'},{metric:'phone_request'}]});assert.equal(ignored.ignored,true);assert.equal(db.sql.prepare("SELECT COUNT(*) n FROM metric_daily WHERE metric IN ('address_copy','phone_request')").get().n,0);
const isolated=await handleMetrics({env:{...env,LOCAL_DASHBOARD_REAL_ONLY:'true'},request:new Request(origin+'/api/metrics/summary?start=2026-11-29&end=2026-11-30',{headers:{'X-Local-Admin':'t'.repeat(32)}})});assert.deepEqual((await isolated.json()).daily_rows,[]);
db.close();console.log('PASS date isolation, missing/zero, dimensions, periods, CSV/BOM/injection, auth, excluded ingestion, local-test isolation');
