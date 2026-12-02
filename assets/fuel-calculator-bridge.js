// Future station-detail integration contract only. No UI, network, analytics or persistence.
import {fuels} from './fuel-calculator-core.js';
export function prepareStationCalculatorSelection(snapshot,{id,fuel}){
 if(!Number.isSafeInteger(id)||!fuels.some(item=>item.code===fuel))throw Error('invalid_station_selection');
 const station=snapshot?.stations?.[String(id)],entry=station?.fuels?.[fuel];
 if(!entry||!Number.isFinite(entry.price)||entry.price<=0||!Number.isFinite(Date.parse(entry.lastSuccessAt||entry.collectedAt||'')))return null;
 return {id,name:String(station.name||''),fuel,price:entry.price,lastSuccessAt:entry.lastSuccessAt||entry.collectedAt,registeredAt:entry.registeredAt||null};
}
export function applyStationCalculatorSelection(model,selection){
 if(!selection||!Number.isSafeInteger(selection.id)||!fuels.some(item=>item.code===selection.fuel))throw Error('invalid_station_selection');
 model.selectFuel(selection.fuel);model.station={id:selection.id,name:String(selection.name||'')};
 // The model reads the shared snapshot; direct user inputs retain priority.
}
