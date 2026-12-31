// No unapproved/example rates. Approved intervals use inclusive KST calendar dates.
const januaryPolicy=Object.freeze({"id":"ontong-2027-01","month":"2027-01","start":"2027-01-01","end":"2027-01-31","status":"active","approved":true,"generalRate":0.11,"welfareRate":0.13,"monthlyChargeLimit":500000,"cashbackLimit":null,"source":"대전광역시 2026년 12월 29일 정책 안내","officialUrl":"https://www.daejeon.go.kr/drh/drhStoryDaejeonView.do?boardId=blog_0001&menuSeq=1627&ntatcSeq=1533411160&pageIndex=1","confirmedOn":"2026-12-29","detailUrl":"/notice/#policy-2027-01"});
export const policies=Object.freeze([januaryPolicy,Object.freeze({...januaryPolicy,id:"ontong-2027-basic",month:"2027",start:"2027-02-01",end:"2027-12-31"}),Object.freeze({id:'ontong-2026-12',month:'2026-12',start:'2026-12-01',end:'2026-12-31',status:'active',approved:true,generalRate:0.13,welfareRate:0.16,goodPriceGeneralRate:0.15,goodPriceWelfareRate:0.16,monthlyChargeLimit:700000,cashbackLimit:null,source:'온통대전 공식 12월 혜택 안내',officialUrl:'https://www.daejeon.go.kr/drh/administration/board/boardGalleryView.do?boardId=gallery_0019&menuSeq=4637&ntatcSeq=1527795352&pageIndex=1',confirmedOn:'2026-12-01',detailUrl:'/notice/#policy-2026-12'})]);
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
export const kstDate=now=>new Date(now+32400000).toISOString().slice(0,10);
export function validatePolicies(records){
 const approved=[];
 for(const p of records){
  if(!p.id||!date(p.start)||!date(p.end)||p.start>p.end||!['active','suspended','ended','pending'].includes(p.status))throw Error('Invalid policy interval/status');
  if(p.approved){
   if(!p.source||!date(p.confirmedOn)||!p.detailUrl?.startsWith('/'))throw Error('Approved policy provenance required');
   if(p.status==='active'&&![p.generalRate,p.welfareRate].every(r=>Number.isFinite(r)&&r>=0&&r<=1))throw Error('Approved rates required');
   approved.push(p);
  }
 }
 approved.sort((a,b)=>a.start.localeCompare(b.start));
 for(let i=1;i<approved.length;i++)if(approved[i].start<=approved[i-1].end)throw Error('Overlapping approved intervals');
 return records;
}
export function currentPolicy(records=policies,now=Date.now()){
 validatePolicies(records);const day=kstDate(now);let p=records.find(p=>p.approved&&p.start<=day&&p.end>=day);
 if(p?.id==='ontong-2027-basic')p={...p,month:day.slice(0,7)};
 if(!p||p.status==='pending')return {state:'pending',policy:null,generalRate:null,welfareRate:null};
 if(p.status==='ended')return {state:'ended',policy:p,generalRate:null,welfareRate:null};
 return {state:p.status,policy:p,generalRate:p.status==='suspended'?0:p.generalRate,welfareRate:p.status==='suspended'?0:p.welfareRate};
}
export function policyGaps(records,start,end){
 validatePolicies(records);if(!date(start)||!date(end)||start>end)throw Error('Invalid requested period');
 const gaps=[];for(let t=Date.parse(start+'T00:00:00Z');t<=Date.parse(end+'T00:00:00Z');t+=86400000){const day=new Date(t).toISOString().slice(0,10);if(!records.some(p=>p.approved&&p.start<=day&&p.end>=day))gaps.push(day);}return gaps;
}
