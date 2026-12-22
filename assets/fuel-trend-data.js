const requests=new Map();
export function getTrends(period='7d'){
 const old=requests.get(period);if(old&&Date.now()-old.at<300000)return old.promise;
 const promise=fetch('/api/fuel/trends?period='+encodeURIComponent(period),{credentials:'omit'}).then(r=>{if(!r.ok)throw Error('history_unavailable');return r.json();}).then(p=>{if(p.version!==1||!p.series)throw Error('invalid_history');return p;}).catch(e=>{requests.delete(period);throw e;});
 requests.set(period,{at:Date.now(),promise});return promise;
}
