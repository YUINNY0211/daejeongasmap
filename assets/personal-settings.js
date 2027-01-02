// Explicit browser-only preferences. No automatic saving, location, history or network I/O.
(()=>{
 const key='daejeongasmap.personal-settings.v1',fuels=['B027','D047','B034','K015','C004'],districts=['전체','서구','유성구','중구','동구','대덕구'],sorts=['price','distance','economy'],amounts=Array.from({length:10},(_,i)=>(i+1)*10000),efficiencies=Array.from({length:21},(_,i)=>i+5),defaults=Object.freeze({version:1,fuel:'B027',district:'전체',cashback:true,prices:true,sort:'price',amount:50000,efficiency:12,favoritePlace:0});
 function validate(value){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(defaults,k))||Object.keys(defaults).some(k=>k!=='favoritePlace'&&!Object.hasOwn(value,k))||value.version!==1||(value.fuel!==null&&!fuels.includes(value.fuel))||!districts.includes(value.district)||typeof value.cashback!=='boolean'||typeof value.prices!=='boolean'||!sorts.includes(value.sort)||!amounts.includes(value.amount)||!efficiencies.includes(value.efficiency)||(value.favoritePlace!==undefined&&![0,1].includes(value.favoritePlace)))return null;return Object.freeze({...Object.fromEntries(Object.keys(defaults).map(k=>[k,value[k]??defaults[k]])),fuel:value.fuel,prices:true});}
 let current=null;try{const raw=localStorage.getItem(key);if(raw)current=validate(JSON.parse(raw));}catch{}
 // A browser-back visit may restore an older document after an explicit save/delete.
 // Reload only that restored document when the validated preference changed.
 window.addEventListener?.('pageshow',event=>{if(!event.persisted)return;let stored=null;try{const raw=localStorage.getItem(key);if(raw)stored=validate(JSON.parse(raw));}catch{}if(JSON.stringify(stored)!==JSON.stringify(current)){current=stored;window.dispatchEvent(new Event('gasmap:preferences-restored'));}});
 window.GasPreferences=Object.freeze({key,defaults,fuels:Object.freeze(fuels),districts:Object.freeze(districts),amounts:Object.freeze(amounts),efficiencies:Object.freeze(efficiencies),validate,read:()=>current,
  save(value){const valid=validate(value);if(!valid)return false;try{localStorage.setItem(key,JSON.stringify(valid));current=valid;return true;}catch{return false;}},
  clear(){try{localStorage.removeItem(key);current=null;return true;}catch{return false;}}
 });
})();
