import {applyMembershipReviews} from './membership-review-model.js?v=20270102-membership';
import {stations} from './lowest-stations-data.js?v=20270102-membership';
let pending=null,last=null,at=0,refreshAgain=false;const original=new Map(stations.map(s=>[s.id,s.cashback]));
export async function loadMembership(force=false){if(pending){if(force)refreshAgain=true;return pending;}if(!force&&last&&Date.now()-at<5000)return last;
 pending=fetch('/api/membership',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('membership_unavailable');return r.json();}).then(p=>{if(p.version!==1||!Array.isArray(p.states))throw Error('invalid_membership');p=applyMembershipReviews(p);last=p;at=Date.now();const byId=new Map(p.states.map(r=>[r.id,r.cashback]));for(const s of stations)if(byId.has(s.id))s.cashback=byId.get(s.id);window.dispatchEvent(new CustomEvent('gasmap:membership-state',{detail:p}));return p;}).finally(()=>{pending=null;if(refreshAgain){refreshAgain=false;loadMembership(true).catch(()=>{});}});return pending;
}
export function watchMembership(){loadMembership().catch(()=>{});const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('gasmap-membership-review'):null;channel?.addEventListener('message',()=>loadMembership(true).catch(()=>{}));window.addEventListener('focus',()=>loadMembership(true).catch(()=>{}));return {original,channel};}
