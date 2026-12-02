// This endpoint reads cached server data; it never forwards visitor actions to Opinet.
let pending=null,last=0,snapshot=null;
export async function refreshStoredPrices(){
 if(pending||Date.now()-last<300000)return pending;
 last=Date.now();pending=(async()=>{
  try{const response=await fetch('/api/fuel/prices',{credentials:'omit',redirect:'error'});if(!response.ok)throw Error();const data=await response.json();if(data.version===1){snapshot=data;window.GasFuelPrices?.update(data);}}
  catch{if(snapshot){for(const group of [snapshot.averages?.daejeon,...Object.values(snapshot.stations||{}).map(s=>s.fuels)])for(const p of Object.values(group||{}))p.state='failed';window.GasFuelPrices?.update(snapshot);}}
  finally{pending=null;}
 })();return pending;
}
refreshStoredPrices();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshStoredPrices();});
setInterval(()=>{if(document.visibilityState==='visible')refreshStoredPrices();},300000);
