import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {validateMetric,DIMENSIONS} from '../assets/metrics-contract.js';
const source=fs.readFileSync('assets/metrics-client.js','utf8').replace(/^import[^\n]+\n/,'');
for(const enabled of [false,true]){
 const sent=[],intervals=[],events={},context={window:{addEventListener(){}},document:{visibilityState:'visible',addEventListener(type,fn){events[type]=fn;},getElementById:()=>null},location:{pathname:'/'},crypto,Date,validateMetric,DIMENSIONS,setInterval:fn=>intervals.push(fn),fetch:async(url,options)=>{if(url.endsWith('/config'))return {ok:true,json:async()=>({enabled})};sent.push(JSON.parse(options.body));return {ok:sent.length>1,status:sent.length>1?200:503};}};
 vm.createContext(context);await vm.runInContext(source,context);
 if(enabled)events.toggle({target:{matches:()=>true,open:true,id:'notice-current-location'}});
 context.window.GasMetrics.record('search','private search');context.window.GasMetrics.record('search');await context.window.GasMetrics.flush();await context.window.GasMetrics.flush();
 if(!enabled){assert.equal(sent.length,0);assert.equal(intervals.length,0);console.log('PASS disabled collector sends no events and starts no timer');}
 else{assert.equal(sent.length,2);assert.equal(sent[0].batchId,sent[1].batchId);assert.deepEqual(sent[0].events,[{metric:'search',dimension:'',count:1}]);assert.deepEqual(Object.keys(sent[0]).sort(),['batchId','createdAt','events']);console.log('PASS enabled collector strips unsupported dimensions and retries the identical batch without visitor data');}
}
