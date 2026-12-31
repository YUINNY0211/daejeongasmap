// Same browser-local key; v1 is migrated in memory and retained until a successful explicit write.
export const favoriteKey='daejeongasmap.favorite-stations.v1';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(id),defaultNames=['그룹 A','그룹 B'];
export const validPlaceName=s=>typeof s==='string'&&s.trim().length>0&&Array.from(s.trim()).length<=12;
export function validateFavoriteStore(value){
 if(value?.version===1&&Array.isArray(value.ids)&&value.ids.length<=3&&new Set(value.ids).size===value.ids.length&&value.ids.every(validId))return {version:2,places:defaultNames.map((name,i)=>({name,ids:i===0?[...value.ids]:[]}))};
 if(value?.version!==2||!Array.isArray(value.places)||value.places.length!==2)return null;
 const ids=value.places.flatMap(p=>p?.ids||[]);if(ids.length>6||new Set(ids).size!==ids.length||!ids.every(validId)||!value.places.every(p=>validPlaceName(p.name)&&Array.isArray(p.ids)&&p.ids.length<=3))return null;
 return {version:2,places:value.places.map((p,i)=>({name:p.name.trim()==='장소 '+(i+1)?defaultNames[i]:p.name.trim(),ids:[...p.ids]}))};
}
export const emptyFavoriteStore=()=>({version:2,places:defaultNames.map(name=>({name,ids:[]}))});
export function readFavoriteStore(){try{return validateFavoriteStore(JSON.parse(localStorage.getItem(favoriteKey)||'null'))||emptyFavoriteStore();}catch{return emptyFavoriteStore();}}
export function writeFavoriteStore(value){const valid=validateFavoriteStore(value);if(!valid)return false;try{localStorage.setItem(favoriteKey,JSON.stringify(valid));window.dispatchEvent(new Event('gasmap:favorites-changed'));return true;}catch{return false;}}
export function validFavoriteIds(value){const valid=validateFavoriteStore(value);return valid?valid.places.flatMap(p=>p.ids):[];}
export function readFavorites(place){const s=readFavoriteStore();return Number.isInteger(place)&&place>=0&&place<2?[...s.places[place].ids]:s.places.flatMap(p=>p.ids);}
export function saveFavorites(ids,place=0){const state=readFavoriteStore();if(!Array.isArray(ids)||ids.length>3||!ids.every(validId))return false;state.places[place].ids=[...ids];return writeFavoriteStore(state);}
export function updateFavorite(id,place=0){if(!validId(id)||![0,1].includes(place))return {state:'invalid'};const store=readFavoriteStore(),old=store.places.findIndex(p=>p.ids.includes(id));if(old>=0)store.places[old].ids=store.places[old].ids.filter(x=>x!==id);else{if(store.places[place].ids.length>=3)return {state:'limit',place};store.places[place].ids.push(id);}return writeFavoriteStore(store)?{state:old>=0?'removed':'added',place:old>=0?old:place}:{state:'storage_error'};}
export const favoriteStar=filled=>'<svg viewBox="0 0 24 24" fill="'+(filled?'#f4c542':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9Z"/></svg>';
