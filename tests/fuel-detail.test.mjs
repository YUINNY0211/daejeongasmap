import assert from 'node:assert/strict';import {stationFuelHarness} from './helpers/station-fuels.mjs';
const {api,stations,box,shown}=stationFuelHarness(),s=stations.find(s=>s.id===12),original=JSON.stringify(stations),at='2026-12-02T10:00:00Z';
const quote=price=>({price,state:'observed',lastSuccessAt:at});
api.snapshot=null;const legacy=shown(s);assert.equal(legacy.length,0); // ID12 was missing all three price-confirmed fuels.
api.snapshot={stations:{[s.id]:{uniId:s.uniId,fuels:{B034:quote(2199),K015:quote(1100),C004:quote(1300)}}}};
for(const code of ['B034','K015','C004'])assert.ok(shown(s).includes(code));
assert.equal(new Set(shown(s)).size,shown(s).length);
api.snapshot.stations[s.id].fuels.K015=quote(1200);assert.ok(shown(s).includes('K015'));
api.snapshot.stations[s.id].uniId='IDENTITY-MISMATCH';assert.deepEqual(shown(s),legacy);
api.snapshot=null;const unpriced=stations.find(s=>s.id===29);assert.ok(shown(unpriced).includes('B027'));assert.equal(api.selection(unpriced,'B027').price,null);
// Unknown or zero quotes never establish a new fuel; explicit non-sale stays separate.
api.snapshot={stations:{[s.id]:{uniId:s.uniId,fuels:{K015:quote(0),C004:{state:'not_sold',price:0,lastSuccessAt:at}}}}};assert.ok(!shown(s).includes('K015'));assert.ok(!shown(s).includes('C004'));
for(const station of stations)for(const [code] of api.fuels){const filtered=api.filter([station],{fuel:code}).length>0;if(station.visible!==false)assert.equal(shown(station).includes(code),filtered);}
assert.equal(JSON.stringify(stations),original);assert.ok(!box.window.GAS_UI.stationExtras[s.id]?.fuels?.includes('LPG'));
console.log('PASS shared availability, five fuel tags, snapshot refresh, identity guard, unpriced legacy, zero/non-sale distinction and immutable station data');
