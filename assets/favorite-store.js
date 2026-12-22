// Explicit favorites only; same browser-local key as the existing map.
export const favoriteKey='daejeongasmap.favorite-stations.v1';
export function validFavoriteIds(value){return value?.version===1&&Array.isArray(value.ids)&&value.ids.length<=3&&new Set(value.ids).size===value.ids.length&&value.ids.every(id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(id))?[...value.ids]:[];}
export function readFavorites(){try{return validFavoriteIds(JSON.parse(localStorage.getItem(favoriteKey)||'null'));}catch{return [];}}
export function saveFavorites(ids){if(validFavoriteIds({version:1,ids}).length!==ids.length)return false;try{localStorage.setItem(favoriteKey,JSON.stringify({version:1,ids}));window.dispatchEvent(new Event('gasmap:favorites-changed'));return true;}catch{return false;}}

export const favoriteStar=filled=>'<svg viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.6l6.2-.9Z"/></svg>';
