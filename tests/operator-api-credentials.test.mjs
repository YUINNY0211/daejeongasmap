import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const source=fs.readFileSync('assets/operator-map.js','utf8'),calls=[];
const nativeFetch=async(input,init)=>{calls.push({input,init});return new Response('{}',{headers:{'Content-Type':'application/json'}});};
function boot(path){const window={fetch:nativeFetch};vm.runInNewContext(source,{window,location:{origin:'https://daejeongasmap.kr',href:'https://daejeongasmap.kr'+path,pathname:path},Request,Response,URL,navigator:{},document:{querySelector:()=>({}),addEventListener(){}},history:{pushState(){},replaceState(){}},HTMLFormElement:class{}});return window;}
const operator=boot('/ops/map/');await operator.fetch('/api/fuel/prices',{credentials:'omit',redirect:'error'});
assert.equal(calls[0].input.url,'https://daejeongasmap.kr/ops/map/api/fuel/prices');assert.equal(calls[0].input.credentials,'same-origin');assert.equal(calls[0].input.redirect,'error');assert.equal(calls[0].input.method,'GET');
await operator.fetch(new Request('https://daejeongasmap.kr/api/citizen/request',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json','X-Test':'preserved'},body:'{"kind":"reports"}'}));assert.equal(calls[1].input.credentials,'same-origin');assert.equal(calls[1].input.headers.get('X-Test'),'preserved');assert.equal(await calls[1].input.text(),'{"kind":"reports"}');
await operator.fetch('https://example.com/api/fuel/prices',{credentials:'omit'});assert.equal(calls[2].input,'https://example.com/api/fuel/prices');assert.equal(calls[2].init.credentials,'omit');
const citizen=boot('/');assert.equal(citizen.fetch,nativeFetch);assert.equal(operator.GasOperatorMode.excluded,true);assert.doesNotThrow(()=>operator.GasMetrics.record('route_request'));
console.log('PASS protected same-origin API authentication, redirect/method/body/header preservation, external isolation and unchanged public fetch');
