import assert from 'node:assert/strict';import {test} from 'node:test';import fs from 'node:fs';
import {createDatabase} from './helpers/local-api.mjs';
import {queryPlan,codes} from '../functions/_lib/fuel/contract.js';
import {savePrices,pruneFuel,pruneStationObservations} from '../functions/_lib/fuel/store.js';
import {refreshFuelCapacity} from '../functions/_lib/fuel/capacity.js';
const now=Date.parse('2026-12-01T09:00:00Z');
test('scoped 30-day cleanup preserves averages, current rows and the last comparison reference',async()=>{
 const f=createDatabase(),now=Date.parse('2026-12-23T09:00:00+09:00');try{
  for(const file of ['fuel-001.sql','fuel-003.sql'])f.sql.exec(fs.readFileSync('migrations/'+file,'utf8'));
  f.sql.exec('CREATE INDEX fuel_history_station_window ON fuel_price_history(kind,fuel,collected_at)');
  for(const[key,kind]of [['a','station'],['b','station'],['avg','daejeon']]){
   for(const age of [40,35,1])f.sql.prepare('INSERT INTO fuel_price_history(key,kind,region,uni_id,fuel,price,collected_at) VALUES(?,?,?,?,?,?,?)').run(key,kind,'17',key,'B027',1800,now-age*86400000);
   f.sql.prepare('INSERT INTO fuel_prices(key,kind,region,uni_id,fuel,price,collected_at) VALUES(?,?,?,?,?,?,?)').run(key,kind,'17',key,'B027',1800,now);
  }
  f.sql.prepare("DELETE FROM fuel_price_history WHERE key='b' AND collected_at=?").run(now-86400000);
  await pruneStationObservations(f.DB,now);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_price_history WHERE key='avg'").get().n,3);
  assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM fuel_price_history WHERE key='a'").get().n,1);
  assert.equal(f.sql.prepare("SELECT collected_at FROM fuel_price_history WHERE key='b'").get().collected_at,now-35*86400000);
  assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_prices').get().n,3);
 }finally{f.close();}
});
function fixture(){const f=createDatabase();f.sql.exec(fs.readFileSync('migrations/fuel-001.sql','utf8'));return f;}
test('169 daily plan, latest only even when history requested; no recent-price jobs or writes',async()=>{
 const f=fixture();try{assert.equal(queryPlan.length,29);assert.equal(28*6+1,169);assert.ok(!queryPlan.some(q=>q.api==='avgRecentPrice'));
 const r={key:'daejeon:17::B027',kind:'daejeon',region:'17',uni_id:'',fuel:'B027',price:1835.81,registered_at:null,collected_at:now};
 await savePrices(f.DB,[r],{history:true});await savePrices(f.DB,[{...r,price:1840,collected_at:now+1}],{history:true});await savePrices(f.DB,[{...r,price:1,collected_at:now-1}]);await savePrices(f.DB,[{...r,key:'recent',kind:'national_recent'}]);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_prices').get().n,1);assert.equal(f.sql.prepare('SELECT price FROM fuel_prices').get().price,1840);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_price_history').get().n,0);
 }finally{f.close();}
});
test('48h call evidence and 3-day completed runs; active execution remains',async()=>{
 const f=fixture();try{
 for(const [id,age,state] of [['expired',73,'success'],['keep',71,'failed'],['active',80,'running']])f.sql.prepare('INSERT INTO fuel_runs VALUES(?,?,?,0,?,1,1,0,?)').run(id,id,now-age*3600000,state,now-age*3600000);
 f.sql.prepare("INSERT INTO fuel_runs VALUES('recently-finished','recently-finished',?,0,'success',1,1,0,?)").run(now-80*3600000,now);
 for(const [id,age]of[['old',49],['keep',47]]){f.sql.prepare('INSERT INTO fuel_attempts VALUES(?,?,?,?)').run(id,'gone','day',now-age*3600000);f.sql.prepare('INSERT INTO fuel_budget VALUES(?,1,1,?,0)').run(id,now-age*3600000);}
 await pruneFuel(f.DB,now);assert.deepEqual(f.sql.prepare('SELECT id FROM fuel_runs ORDER BY id').all().map(r=>r.id),['active','keep','recently-finished']);assert.deepEqual(f.sql.prepare('SELECT id FROM fuel_attempts').all().map(r=>r.id),['keep']);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_budget').get().n,1);
 }finally{f.close();}
});
test('automatic capacity uses one Cloudflare query, reuses clearance, respects cooldown and revokes on unavailable metrics',async()=>{
 const f=fixture();try{
 const env={FUEL_DB:f.DB,FUEL_CAPACITY_AUTO_ENABLED:'true',CF_ANALYTICS_READ_TOKEN:'mock-only',CF_ACCOUNT_ID:'a'.repeat(32),CF_FUEL_DATABASE_ID:'fuel',CF_EXPECTED_D1_COUNT:'3'};let calls=0;
 const fetcher=async(url,options)=>{calls++;assert.equal(url,'https://api.cloudflare.com/client/v4/graphql');assert.ok(!options.body.includes('mock-only'));return Response.json({data:{viewer:{accounts:[{d1:[{sum:{rowsRead:1000,rowsWritten:100}}],workers:[{sum:{requests:10,errors:0}}],pages:[{sum:{requests:100,errors:0}}],queue:[],storage:['fuel','citizen','ops'].map(databaseId=>({dimensions:{databaseId},max:{databaseSizeBytes:100000}}))}]}}});};
 assert.equal(await refreshFuelCapacity(env,now,fetcher),true);assert.equal(await refreshFuelCapacity(env,now+1000,fetcher),true);assert.equal(calls,1);assert.ok(f.sql.prepare('SELECT capacity_remaining n FROM fuel_controls').get().n>=29);
 assert.equal(await refreshFuelCapacity(env,now+16*60000,async()=>{calls++;throw Error('mock network failure');}),false);assert.equal(f.sql.prepare('SELECT capacity_remaining n FROM fuel_controls').get().n,0);
 assert.equal(await refreshFuelCapacity(env,now+17*60000,fetcher),false);assert.equal(calls,2);
 }finally{f.close();}
});
import fuelWorker from '../workers/fuel/index.js';
test('scheduled maintenance cleans expired fuel records even with collection disabled; no upstream or queue work',async()=>{
 const f=fixture();try{f.sql.prepare("INSERT INTO fuel_runs VALUES('expired','expired',?,0,'failed',1,1,1,?)").run(now-4*86400000,now-4*86400000);
 let pending;await fuelWorker.scheduled({scheduledTime:now},{FUEL_DB:f.DB,OPINET_ENABLED:'false'},{waitUntil(p){pending=p;}});await pending;assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM fuel_runs').get().n,0);
 let retried=0;await fuelWorker.queue({retryAll(){retried++;}},{FUEL_CONSUMER_ENABLED:'false'});assert.equal(retried,1);
 }finally{f.close();}
});
