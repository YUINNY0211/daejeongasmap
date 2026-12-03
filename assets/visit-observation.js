// Anonymous tab/window page-session observations. Last day stays in this browser.
export const lastDayKey='gasmap.lastVisitDay.v1',sessionKey='gasmap.visitObservation.v1';
export const visitBuckets=['new','same_day','day_1','days_2_7','days_8_30','days_31_plus'];
export function classifyVisit(previous,today){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(previous||'')||!Number.isFinite(Date.parse(previous+'T00:00:00Z'))||new Date(previous+'T00:00:00Z').toISOString().slice(0,10)!==previous)return 'new';
 const gap=(Date.parse(today)-Date.parse(previous))/86400000;
 if(gap<0||gap>365)return 'new';
 return gap===0?'same_day':gap===1?'day_1':gap<=7?'days_2_7':gap<=30?'days_8_30':'days_31_plus';
}
export function launchMode(win){
 try{if(win.navigator?.standalone===true||win.matchMedia?.('(display-mode: standalone)').matches||win.matchMedia?.('(display-mode: window-controls-overlay)').matches)return 'standalone';
 if(win.matchMedia?.('(display-mode: browser)').matches)return 'browser';}catch{}
 return null; // Fullscreen/minimal-ui/unsupported environments are not guessed.
}
export async function collectVisitObservation(config,win=window){
 if(win.GasOperatorMode?.excluded||!config.enabled||!config.visitClassificationEnabled&&!config.homeLaunchEnabled)return;
 let store,state;
 try{store=win.sessionStorage;const raw=store.getItem(sessionKey);state=raw?JSON.parse(raw):{};if(!state||typeof state!=='object'||Array.isArray(state))state={};store.setItem(sessionKey,JSON.stringify(state));}catch{return;}
 const now=Date.now(),events=[];
 if(config.visitClassificationEnabled&&!state.classified){
  try{const today=new Date(now+32400000).toISOString().slice(0,10),local=win.localStorage,previous=local.getItem(lastDayKey),bucket=classifyVisit(previous,today);
   // Probe write access before recording. Only a YYYY-MM-DD value is persisted.
   local.setItem(lastDayKey,today);state.classified=true;events.push({metric:'visit_classification',dimension:bucket});
  }catch{} // Storage blocked: no classified sample, not a fabricated new visit.
 }
 if(config.homeLaunchEnabled&&!state.launchObserved){const mode=launchMode(win);if(mode){state.launchObserved=true;events.push({metric:'launch_mode',dimension:mode});}}
 if(!events.length&&!state.pending?.length)return;
 if(events.length){
  const batch={batchId:win.crypto.randomUUID(),createdAt:now,events};
  state.pending=[...(Array.isArray(state.pending)?state.pending:[]),batch];
 }
 try{store.setItem(sessionKey,JSON.stringify(state));}catch{return;}
 // Retry exactly the same delivery ID after reload, without reclassifying it.
 for(const batch of state.pending||[]){
  if(now-batch.createdAt>600000||batch.createdAt>now){state.pending=state.pending.filter(b=>b.batchId!==batch.batchId);continue;}
  try{const r=await win.fetch('/api/metrics/batch',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({batchId:batch.batchId,events:batch.events}),keepalive:true});if(r.ok||r.status<500&&r.status!==429)state.pending=state.pending.filter(b=>b.batchId!==batch.batchId);}catch{}
 }
 try{store.setItem(sessionKey,JSON.stringify(state));}catch{}
}
