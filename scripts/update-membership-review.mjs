// Append-only, user-confirmed regular review. No database or station writes.
import fs from 'node:fs';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';
import {stations} from '../assets/lowest-stations-data.js';
const root=new URL('../',import.meta.url),read=f=>fs.readFileSync(new URL(f,root),'utf8'),write=(f,s)=>fs.writeFileSync(new URL(f,root),s),arg=k=>process.argv[process.argv.indexOf(k)+1];
export function updateMembershipReview({date,result='unchanged',confirmed,changes=[]}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Invalid review day');
 if(date>new Date(Date.now()+32400000).toISOString().slice(0,10))throw Error('Future verification day is not allowed');
 if(!['unchanged','changed'].includes(result))throw Error('Invalid review result');
 const current=stations.filter(s=>s.cashback===true).length,reviews=JSON.parse(read('content/membership-reviews.json')),prior=reviews[0]?.confirmed??current,count=confirmed??prior;
 if(!Number.isSafeInteger(count)||count<0||count>stations.length||count!==current||result==='unchanged'&&(count!==prior||changes.length))throw Error('Review must match the already approved station registry');
 if(result==='changed'&&!changes.length)throw Error('Changed review requires the actually confirmed change list');
 if(reviews.some(r=>r.day>date))throw Error('Backdated review requires explicit historical import');
 const row={day:date,confirmed:count,result,added:result==='unchanged'?0:changes.filter(r=>r.operation==='add').length,removed:result==='unchanged'?0:changes.filter(r=>r.operation==='remove').length,source:'온통대전 공식 앱',changes};
 const old=reviews.find(r=>r.day===date);if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('Existing review cannot be overwritten');if(!old)reviews.unshift(row);
 const records=JSON.parse(read('content/updates.json')),record={date,showInServiceNotice:true,title:'온통대전 가맹점 정보 갱신',items:['온통대전 캐시백 가맹점 정보 최신화'],checkedDate:date.replaceAll('-','.')},same=records.find(r=>r.date===date);
 if(same&&JSON.stringify(same)!==JSON.stringify(record))throw Error('Existing update record cannot be overwritten');if(!same)records.unshift(record);
 write('content/membership-reviews.json',JSON.stringify(reviews,null,2)+'\n');
 write('assets/membership-reviews.js','// Generated from content/membership-reviews.json; user-confirmed reviews only.\nexport const membershipReviews=Object.freeze('+JSON.stringify(reviews)+');\n');
 write('content/updates.json',JSON.stringify(records,null,2)+'\n');
 write('ui-config.js',read('ui-config.js').replace(/checkedDate:'[^']*'/,"checkedDate:'"+date.replaceAll('-','.')+"'"));
 execFileSync(process.execPath,[fileURLToPath(new URL('scripts/sync-updates.mjs',root))],{windowsHide:true,stdio:'pipe'});
 const version=date.replaceAll('-','')+'-integrated';
 write('assets/resource-popups.js',read('assets/resource-popups.js').replace(/update-records\.js\?v=[^']+/,'update-records.js?v='+version));
 write('index.html',read('index.html').replace(/resource-popups\.js\?v=[^"]+/,'resource-popups.js?v='+version));
 return {date,result,confirmed:count,positions:6,databaseWrites:0,stationWrites:0};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])console.log(JSON.stringify(updateMembershipReview({date:arg('--date'),result:process.argv.includes('--result')?arg('--result'):'unchanged',...(process.argv.includes('--confirmed')?{confirmed:Number(arg('--confirmed'))}:{})})));
