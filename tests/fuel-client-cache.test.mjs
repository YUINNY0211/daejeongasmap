import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createDatabase,origin} from './helpers/local-api.mjs';
import {onRequest} from '../functions/api/fuel/prices.js';
const f=createDatabase();f.sql.exec(fs.readFileSync('migrations/fuel-001.sql','utf8'));
const original=globalThis.caches,cache=new Map();let queries=0;
const db={...f.DB,prepare(q){queries++;return f.DB.prepare(q);}};
try{
 globalThis.caches={default:{async match(key){return cache.get(key.url)?.clone();},async put(key,response){cache.set(key.url,response);}}};
 const jobs=[],context={request:new Request(origin+'/api/fuel/prices?ignored=1'),env:{FUEL_DB:db},waitUntil(p){jobs.push(p);}};
 assert.equal((await onRequest(context)).status,200);await Promise.all(jobs);const previous=queries;
 context.request=new Request(origin+'/api/fuel/prices?ignored=2');assert.equal((await onRequest(context)).status,200);assert.equal(queries,previous);
 console.log('PASS explicit edge cache reuses shared public data across query strings, without another DB read');
}finally{globalThis.caches=original;f.close();}
let time=1000000,calls=0,fail=false;const shown=[],events={},intervals=[];
const document={visibilityState:'visible',addEventListener(name,callback){events[name]=callback;}};
const context=vm.createContext({window:{GasFuelPrices:{update(data){shown.push(structuredClone(data));}}},document,Date:class extends Date{static now(){return time;}},setInterval(callback){intervals.push(callback);},fetch:async url=>{assert.equal(url,'/api/fuel/prices');calls++;if(fail)throw Error('offline');return {ok:true,json:async()=>({version:1,averages:{daejeon:{B027:{price:1835.81,state:'observed',collectedAt:'2026-11-30T09:01:20Z'}}},stations:{}})};}});
vm.runInContext(fs.readFileSync('assets/fuel-prices.js','utf8').replace('export async function','async function'),context);await new Promise(setImmediate);
assert.equal(calls,1);assert.equal(shown[0].averages.daejeon.B027.price,1835.81);
events.visibilitychange();await new Promise(setImmediate);assert.equal(calls,1);
time+=300001;fail=true;events.visibilitychange();await new Promise(setImmediate);assert.equal(calls,2);assert.equal(shown[1].averages.daejeon.B027.state,'failed');assert.equal(shown[1].averages.daejeon.B027.price,1835.81);
document.visibilityState='hidden';time+=300001;intervals[0]();assert.equal(calls,2);
console.log('PASS shared loader throttle, hidden-tab suspension and failure preservation; no real network');
