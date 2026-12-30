import assert from 'node:assert/strict';
import fs from 'node:fs';
import {routeStats,observedTotal} from '../assets/ops-model.js';
import {handleMetrics} from '../functions/_lib/metrics.js';
import {onRequest} from '../functions/ops/_middleware.js';
const rows=[{metric:'route_request',dimension:'naver',source:'client',value:3},{metric:'route_request',dimension:'kakao',source:'client',value:1},{metric:'route_choice',dimension:'tmap',source:'client',value:9}];
const result=routeStats(rows);
assert.equal(result.total,4);assert.equal(result.apps[0].percent,75);assert.equal(result.apps[1].percent,25);assert.equal(result.apps[2].requests,null);assert.equal(result.apps[2].choices,9);
assert.equal(routeStats([]).total,null);assert.equal(observedTotal([], 'search'),null);
assert.equal(observedTotal([{metric:'search',source:'client',value:0}],'search'),0);
for(const host of ['https://preview.daejeongasmap.pages.dev','https://daejeongasmap.pages.dev','http://daejeongasmap.kr','https://daejeongasmap.kr:444','https://daejeongasmap.kr']){
 const request=new Request(host+'/api/metrics/summary');
 assert.equal((await handleMetrics({env:{METRICS_ENABLED:'true',METRICS_DB:{}},request})).status,403);
 const response=await onRequest({env:{},request:new Request(host+'/ops/'),next(){throw Error('unauthorized page exposed');}});
 assert.equal(response.status,403);assert.match(response.headers.get('X-Robots-Tag'),/noindex/);assert.equal(response.headers.get('Cache-Control'),'private, no-store, no-transform');
}
const html=fs.readFileSync('ops/index.html','utf8'),js=fs.readFileSync('assets/ops.js','utf8'),citizen=fs.readFileSync('citizen-page.js','utf8'),index=fs.readFileSync('index.html','utf8');
assert.ok(html.includes('id="dashboardKpis"')); // Runtime five-card coverage: dashboard-redesign local browser check.
assert.ok(html.includes('ops.css'));assert.ok(html.includes('route'));assert.ok(html.includes('noindex,nofollow,noarchive'));
assert.ok(citizen.includes('情報')===false);assert.ok(citizen.includes('정보 오류 및 개선사항'));
assert.ok(!index.includes('data-category="site"'));assert.ok(!citizen.includes('site_improvement'));
assert.ok(js.includes("r.metric!=='suggestion_site'"));assert.ok(!fs.readFileSync('assets/metrics-contract.js','utf8').includes('suggestion_site'));
console.log('PASS dashboard model, missing-vs-zero, 5 admin host gates, noindex headers, reference structure and merged opinion checks');
