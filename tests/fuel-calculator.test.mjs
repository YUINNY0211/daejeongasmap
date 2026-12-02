import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FuelCalculator} from '../assets/fuel-calculator-model.js';
import {calculateFuel,fuels} from '../assets/fuel-calculator-core.js';
// Isolated fixtures only; never exported to the client snapshot or production DB.
for(const [amount,rate,effectivePrice,cashback,effectiveCost] of [[50000,.13,1566,6500,43500],[50000,.16,1512,8000,42000],[50000,0,1800,0,50000],[100000,.13,1566,13000,87000]]){
 const value=calculateFuel({price:1800,amount,rate});assert.equal(value.effectivePrice,effectivePrice);assert.equal(value.cashback,cashback);assert.equal(value.effectiveCost,effectiveCost);
}
const model=new FuelCalculator();assert.equal(model.price().price,null);assert.equal(model.result(Date.parse('2026-12-01T00:00:00Z')).rate,.13);assert.equal(model.result(Date.parse('2026-12-31T15:00:00Z')).rate,null);model.type='none';assert.equal(model.result().cashback,0);
const at='2026-12-01T00:30:00Z';
model.update({version:1,averages:{daejeon:{B027:{price:1800.5,state:'observed',collectedAt:at},D047:{price:1700,state:'failed',lastSuccessAt:at}}},stations:{'1':{fuels:{B027:{price:1750,state:'observed',collectedAt:at},K015:{price:0,state:'not_sold',collectedAt:at}}}}});
assert.equal(model.price().price,1800.5);model.manual.set('B027',1900);model.selectFuel('D047');assert.equal(model.price().price,1700);assert.equal(model.price().at,at);model.manual.set('D047',1600);model.selectFuel('B027');assert.equal(model.price().price,1900);model.station={id:1,name:'ISOLATED TEST'};assert.equal(model.price().price,1900);model.manual.delete('B027');assert.equal(model.price().price,1750);model.selectFuel('B034');assert.equal(model.price().price,null);model.selectFuel('K015');assert.equal(model.price().price,null);assert.equal(model.price().state,'not_sold');model.manual.set('K015',0);assert.equal(model.price().price,null);
for(const amount of [null,NaN,Infinity,-1,''])assert.equal(calculateFuel({price:1800,amount,rate:.13}).effectiveCost,null);
assert.equal(calculateFuel({price:null,amount:50000,rate:.13}).cashback,6500);assert.equal(calculateFuel({price:0,amount:50000,rate:0}).litres,null);assert.equal(fuels[2].label,'고급유');
const client=fs.readFileSync('assets/fuel-calculator.js','utf8');assert.ok(!/fetch\s*\(|localStorage|sessionStorage|GasMetrics|sendBeacon|document\.cookie/.test(client));
const page=fs.readFileSync('index.html','utf8');assert.ok(page.indexOf('id="adSlotFirst"')<page.indexOf('id="fuelCalculator"'));assert.ok(page.indexOf('id="fuelCalculator"')<page.indexOf('id="feedback"'));assert.ok(!page.includes('data-calculator-draft')); // Operator gave final approval on 2026-12-02.
console.log('PASS arithmetic, unknown/zero, regional/station/manual data selection, per-fuel memory, stale timestamps, invalid input, no calculator network/storage/analytics, placement and approved release marker');
