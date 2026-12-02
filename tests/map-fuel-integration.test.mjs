import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {FuelCalculator} from '../assets/fuel-calculator-model.js';
import {connectCalculatorStations} from '../assets/calculator-stations.js';
// In-memory DOM and SDK doubles only. This is NOT a real map/browser verification.
class Node {
 constructor(){this.children=[];this.attributes={};this.events={};this.dataset={};this.style={};this.value='';this.hidden=false;this.classes=new Set();this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),contains:c=>this.classes.has(c),toggle:(c,v)=>v?this.classes.add(c):this.classes.delete(c)};this.selectors={};}
 append(...children){for(const child of children){child.remove?.();child.parent=this;this.children.push(child);}}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
 before(child){const index=this.parent.children.indexOf(this);child.remove();child.parent=this.parent;this.parent.children.splice(index,0,child);}
 after(child){const index=this.parent.children.indexOf(this);child.remove();child.parent=this.parent;this.parent.children.splice(index+1,0,child);}
 get firstChild(){return this.children[0];}
 replaceChildren(...children){for(const c of this.children)c.parent=null;this.children=[];this.append(...children);}
 setAttribute(k,v){this.attributes[k]=v;}
 querySelector(selector){return this.selectors[selector]??=new Node();}
 addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
 focus(){this.focused=true;}
 matches(){return false;}
 contains(){return false;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const events={},documentEvents={},window={addEventListener(type,fn){(events[type]??=[]).push(fn);},dispatchEvent(event){for(const fn of events[event.type]||[])fn(event);}},nodes={};
const row=new Node();row.append(new Node(),new Node());
const document={body:new Node(),activeElement:new Node(),visibilityState:'visible',getElementById:id=>nodes[id]??=new Node(),querySelector:()=>row,createElement:()=>new Node(),createComment:()=>new Node(),addEventListener:(name,fn)=>documentEvents[name]=fn};
document.getElementById('mapFuelOptions').parentElement=new Node();document.body.style.overflow='';
globalThis.window=window;globalThis.document=document;globalThis.requestAnimationFrame=fn=>fn();globalThis.matchMedia=()=>({matches:true});
globalThis.CustomEvent=class extends Event{constructor(type,options){super(type);this.detail=options?.detail;}};
let timer;
vm.runInNewContext(fs.readFileSync('assets/map-fuel.js','utf8'),{window,document,Intl,Date,Event,setInterval:fn=>timer=fn,fetch(){throw Error('Display must not fetch');}});
const mapFuel=window.GasMapFuel,at='2026-11-30T09:01:20Z',snapshot={version:1,queriedAt:'2099-01-01T00:00:00Z',nextCollectionAt:'2099-01-02T00:00:00Z',averages:{daejeon:{B027:{price:1835.81,state:'stale',lastSuccessAt:at}}},stations:{'1':{fuels:{B027:{price:1829,state:'observed',lastSuccessAt:at},D047:{price:1790,state:'observed',lastSuccessAt:at}}},'2':{fuels:{B027:{price:0,state:'not_sold',collectedAt:at}}}}};
window.dispatchEvent({type:'gasmap:fuel-snapshot',detail:snapshot});
assert.match(nodes.fuelSuccessTime.title,/11.*30.*18:01/);assert.doesNotMatch(nodes.fuelSuccessTime.textContent,/2099/);
const known={id:1,name:'테스트 <주유소>',address:'대전',brand:'HD현대오일뱅크',cashback:true,lat:36.1,lng:127.2},unknown={id:2,name:'무폴',brand:'자가상표',address:'대전',cashback:false,lat:36.2,lng:127.3};
assert.match(mapFuel.icon(known,false),/1,829/);assert.match(mapFuel.icon(known,false),/테스트 &lt;주유소&gt;/);assert.match(mapFuel.icon(unknown,false),/미판매/);assert.doesNotMatch(mapFuel.icon(known,false),/pin-visual/);
assert.match(mapFuel.brand(known),/>HD</);assert.match(mapFuel.brand(unknown),/<svg/);
let draws=0;window.addEventListener('gasmap:fuel-display',()=>draws++);nodes.fuelDisplay.checked=true;nodes.fuelDisplay.onchange();assert.equal(mapFuel.enabled,true);assert.equal(nodes.mapFuelOptions.inert,false);nodes.mapFuelOptions.children[1].onclick();assert.equal(mapFuel.fuel,'D047');assert.equal(mapFuel.selection(known).price,1790);nodes.fuelDisplay.checked=false;nodes.fuelDisplay.onchange();assert.equal(nodes.mapFuelOptions.inert,true);assert.equal(draws,3);
// Exercise the actual marker function with a fake SDK. Coordinates, IDs and event wiring are preserved.
const html=fs.readFileSync('index.html','utf8'),drawSource=html.slice(html.indexOf('function drawMarkers()'),html.indexOf('function fitList('));
const markers=[],map={identity:'unchanged',getZoom:()=>17},context={Event:globalThis.Event,map,mapMarkers:[],filtered:()=>[known,unknown],selectedStation:known,window,esc:s=>s,choose:s=>context.chosen=s,naver:{maps:{LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng;}},Point:class{constructor(x,y){this.x=x;this.y=y;}},Marker:class{constructor(options){this.options=options;markers.push(this);}setMap(){}},Event:{addListener(marker,type,fn){marker.click=fn;}}}}};
mapFuel.enabled=true;vm.runInNewContext(drawSource+';drawMarkers();',context);assert.equal(markers.length,2);assert.deepEqual([markers[0].options.position.lat,markers[0].options.position.lng],[known.lat,known.lng]);assert.equal(markers[0].options.zIndex,100);markers[0].click({});assert.equal(context.chosen.id,1);assert.match(markers[1].options.icon.content,/가격 미확인/);
const model=new FuelCalculator();model.update(snapshot);assert.equal(model.price().source,'daejeon');model.manual.set('B027',9999);model.selectStation(known,'B027');assert.equal(model.price().price,1829);assert.equal(model.price().at,at);model.selectStation(unknown);assert.equal(model.type,'none');assert.equal(model.price().price,null);assert.equal(model.price().source,'station');model.manual.set('B027',1888);assert.equal(model.price().price,1888);model.selectStation(null);assert.equal(model.price().price,1835.81);
window.GasMap={stations:[known,unknown]};
const root=new Node(),fuels=new Node(),home=new Node();root.selectors['.calc-fuels']=fuels;root.append(fuels);home.append(root);let expanded=false;
connectCalculatorStations({root,model,render(){window.dispatchEvent(new Event('gasmap:calculator-rendered'));},open(v){expanded=v;}});
const picker=root.children[1];picker.querySelector('[data-average]').onclick();assert.equal(model.station,null);
window.dispatchEvent({type:'gasmap:calculator-open',detail:{id:1,fuel:'D047'}});const sheet=document.body.children.find(n=>n.className==='calculator-sheet');assert.equal(sheet.open,true);assert.equal(expanded,true);assert.equal(model.price().price,1790);assert.equal(document.body.style.overflow,'hidden');assert.match(picker.querySelector('.calc-station-state').textContent,/캐시백 가능/);sheet.querySelector('button').onclick();await new Promise(r=>setTimeout(r,10));assert.equal(sheet.open,false);assert.equal(root.parent,home);assert.equal(document.activeElement.focused,true);assert.equal(document.body.style.overflow,'');
// New requirements: elapsed time, dense pins remain selectable as existing pins, and map-pick cancellation/state.
for(const [minutes,label] of [[0,'방금 갱신'],[32,'32분 전 갱신'],[33,'33분 전 갱신'],[204,'3시간 24분 전 갱신'],[1440,'1일 전 갱신']])assert.equal(mapFuel.elapsed(at,Date.parse(at)+minutes*60000),label);
mapFuel.enabled=true;mapFuel.fuel='B027';assert.equal(mapFuel.comparison(1),-7);mapFuel.enabled=false;assert.equal(mapFuel.comparison(1),null);mapFuel.enabled=true;
assert.equal(mapFuel.priceModes([known,unknown],12,known.id).size,0);assert.equal(mapFuel.priceModes([known,{...unknown,lat:known.lat,lng:known.lng}],17,known.id).size,1);assert.match(mapFuel.standardIcon(known,true),/pin-visual/);assert.match(mapFuel.standardIcon({...known,name:'HD현대오일뱅크 테스트'},false),/>HD<.* 테스트/);
model.selectFuel('D047');model.amount=70000;model.type='welfare';model.manual.set('D047',1999);
picker.querySelector('[data-map-pick]').onclick();assert.equal(window.GasCalculatorPick.active,true);window.GasCalculatorPick.cancel();assert.equal(sheet.open,false);assert.equal(model.price().price,1999);assert.equal(model.type,'welfare');assert.equal(model.amount,70000);
picker.querySelector('[data-map-pick]').onclick();await new Promise(r=>setTimeout(r,10));window.dispatchEvent({type:'gasmap:station-picked',detail:{id:2}});assert.equal(sheet.open,true);assert.equal(model.station.id,2);assert.equal(model.fuel,'D047');assert.equal(model.amount,70000);assert.equal(model.type,'welfare');assert.equal(model.price().price,null);assert.match(picker.querySelector('.calc-station-state').textContent,/캐시백 미확인/);picker.querySelector('[data-average]').onclick();assert.equal(model.station,null);
const handlerStart=html.indexOf("$('cashbackOnly').onchange=")+"$('cashbackOnly').onchange=".length;
const handler=html.slice(handlerStart,html.indexOf('\n',handlerStart)).trim().replace(/;$/,'');let rendered=0;
const filterContext={window,onlyCashback:true,selectedStation:known,mapFocusVersion:0,pinVisibility:{cancel(){}},showMore:false,clearPin(){},renderAll(){rendered++;}};
filterContext.filtered=()=>[known,unknown].filter(s=>!filterContext.onlyCashback||s.cashback===true);vm.runInNewContext('onchange='+handler,filterContext);filterContext.onchange({target:{checked:false}});assert.equal(filterContext.selectedStation,known);assert.equal(rendered,1);filterContext.selectedStation=unknown;filterContext.onchange({target:{checked:true}});assert.equal(filterContext.selectedStation,null);assert.equal(rendered,2);
// Public approval fingerprints replace private pre-task backups.
const approved=JSON.parse(fs.readFileSync('tests/fixtures/production-contract.json','utf8'));
const digest=value=>createHash('sha256').update(value).digest('hex');
assert.equal(digest(html.match(/const stationData=(\[[^\n]*\]);/)[1]),approved.stationData);
const originalNoticeSummary=html.match(/<template id="noticeSummaryTemplate">[\s\S]*?<\/template>/)[0].replace(/<div class="faq-accordion faq-page"><details class="faq-item" name="overview-notice-accordion" open>[\s\S]*?<\/details><\/div>/,'');
assert.equal(digest(originalNoticeSummary),approved.noticeSummary); // Newly approved service notice is checked separately.
const attribution=html.match(/<p id="opinetCard"[^\n]*?<\/p>/)?.[0];
assert.ok(attribution);assert.match(attribution,/>유가 정보 출처: 한국석유공사 오피넷<\/p>$/);
assert.ok(!/<a\b|<svg\b|class="card/.test(attribution));assert.ok(!html.includes('class="card opinet-card"'));
assert.ok(html.indexOf('id="opinetCard"')>html.indexOf('id="site-guide"'));
console.log('PASS stored timestamp only; 5 fuel controls without fetch; price/missing/brand pins; SDK double marker clicks and original coordinates; station/manual/average transitions; unknown cashback; same calculator sheet mount/close/focus; unchanged station records, December notice and moved link. Real SDK/browser NOT tested.');
