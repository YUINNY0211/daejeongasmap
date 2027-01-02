import {membershipReviews} from './membership-reviews.js?v=20270102-membership';
// Apply the approved source review without rewriting DB history. Later operator checks take priority.
export function applyMembershipReviews(payload,now=Date.now()){
 const today=new Date(now+32400000).toISOString().slice(0,10),reviews=membershipReviews.filter(r=>r.day<=today).toSorted((a,b)=>a.day.localeCompare(b.day));
 const out={...payload,states:payload.states.map(r=>({...r})),changes:[...(payload.changes||[])],history:[...(payload.history||[])],reviews};
 for(const review of reviews){
  if(review.full&&Array.isArray(review.states)){
   const byId=new Map(review.states.map(r=>[r.id,r.cashback]));
   for(const state of out.states)if(byId.has(state.id)&&(!state.verifiedDay||state.verifiedDay<review.day)){state.cashback=byId.get(state.id);state.verifiedDay=review.day;}
   for(const change of review.changes||[])if(!out.changes.some(r=>r.station_id===change.station_id&&r.confirmed_day===change.confirmed_day&&r.next_state===change.next_state))out.changes.push({...change,confirmed_at:null});
  }
  if(!out.history.some(r=>r.verified_day===review.day))out.history.push({verified_day:review.day,confirmed:review.confirmed,basis:'approved_review',result:review.result,source:review.source});
 }
 out.changes.sort((a,b)=>b.confirmed_day.localeCompare(a.confirmed_day)||(b.confirmed_at||0)-(a.confirmed_at||0));out.history.sort((a,b)=>a.verified_day.localeCompare(b.verified_day));out.latestConfirmedDay=out.history.at(-1)?.verified_day||payload.latestConfirmedDay||null;
 return out;
}
