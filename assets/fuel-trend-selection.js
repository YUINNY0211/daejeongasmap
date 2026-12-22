// One transient page selection. Never saves or changes personal preferences.
const fuels=new Set(['B027','D047','B034','K015','C004']),initial=new URL(location.href).searchParams.get('fuel'),preferred=globalThis.GasPreferences?.read()?.fuel;
let fuel=fuels.has(initial)?initial:fuels.has(preferred)?preferred:'B027';const listeners=new Set();
export const trendFuelSelection={get:()=>fuel,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},set(code){if(!fuels.has(code))return;const changed=fuel!==code;fuel=code;const url=new URL(location.href);url.searchParams.set('fuel',code);history.replaceState(history.state,'',url);if(changed)for(const fn of listeners)fn(code);}};
window.addEventListener('popstate',()=>{const code=new URL(location.href).searchParams.get('fuel');if(fuels.has(code)&&code!==fuel){fuel=code;for(const fn of listeners)fn(code);}});
