// Scheduled-slot identity is independent of actual receipt time. No extra upstream calls.
export const historySlots=['09:30','19:30'];
export const kstDay=at=>new Date(at+32400000).toISOString().slice(0,10);
export function historyContext(slot,configured=historySlots){
 const match=/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(slot||'');
 const selected=Array.isArray(configured)?configured:String(configured).split(',').map(s=>s.trim());
 if(selected.some(s=>!historySlots.includes(s)))throw Error('invalid_history_slots');
 return match?{day:match[1],slot:match[2],selected}:null;
}
export function historyRows(rows,context){
 if(!context)return [];
 return rows.filter(r=>kstDay(r.collected_at)===context.day&&(r.kind==='national'?context.slot==='01:30':context.selected.includes(context.slot)))
  .map(r=>({...r,observation_day:context.day,observation_slot:context.slot,series_basis:'observation',source_api:r.source_api||null,source_ref:'scheduled:'+context.day+'T'+context.slot}));
}
export function stationMovement(current,previous){
 if(!previous||previous.key!==current.key||!Number.isFinite(previous.price)||previous.price<=0||previous.collected_at>=current.collected_at)return null;
 const delta=Math.round((current.price-previous.price)*100)/100;
 return {previousPrice:previous.price,currentPrice:current.price,delta,direction:delta>0?'up':delta<0?'down':'flat',previousAt:new Date(previous.collected_at).toISOString(),currentAt:new Date(current.collected_at).toISOString(),basis:'previous_successful_station_observation'};
}
