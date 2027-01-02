import {manageDrawerViewport} from './drawer-viewport.js?v=20261222-post-device';
import {watchMembership} from './membership-client.js?v=20270102-membership';
import {carWashes} from './car-washes-data.js';
import {FUEL_COLORS} from './lowest-model.js?v=20270102-membership';
import {icons} from './site-icons.js';
// One ordered source for the drawer and every page footer. Existing action nodes are reused.
export const menus=[
 ['about','사이트 소개','/about'],['notice','공지사항','/notice'],['trends','대전 유가 동향','/fuel-trends/'],['stationHistory','주유소별 유가 변동','/station-prices/'],['cashback','온통대전 안내','/ontong/'],['membership','가맹 현황 변화','/membership/'],['faq','자주 묻는 질문(Q&A)','/faq'],
 ['settings','나만의 설정','/my-settings/'],['install','앱처럼 바로가기 만들기','/?open=install#site-guide'],['sources','정보 출처 및 갱신 기준','/sources'],['privacy','개인정보처리방침','/privacy'],['terms','이용약관','/terms'],['contact','운영자 문의','/contact']
].map(([key,label,href])=>({key,label,href}));
const svg=paths=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';
export const newIcons={settings:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"7\" r=\"4\"/><path d=\"M3 21v-3a7 7 0 0 1 11-5.7M17 13v8M13 17h8\"/></svg>",stationHistory:svg('<path d="M4 4v16h17M7 13l4-4 4 5 5-8"/><circle cx="7" cy="13" r="1"/>'),wash:svg('<path d="m4 14 2-6h12l2 6v6h-3v-3H7v3H4zM4 13h16M8 3v2m4-3v3m4-2v2"/><path d="M7 15h1m8 0h1"/>'),membership:svg('<path d="M4 21V8h6v13m4 0V3h6v18M2 21h20M6 11h2m-2 4h2m8-9h2m-2 4h2m-2 4h2"/>')};
function nodeFor(menu,footer=false,existing=null){
 const el=existing||document.createElement(menu.href?'a':'button');el.dataset.menuKey=menu.key;
 if(menu.href){if(el.tagName==='A')el.href=menu.href;el.removeAttribute('disabled');}else{el.disabled=true;el.title='검증된 자료 준비 중';el.setAttribute('aria-label',menu.label+' · 검증된 자료 준비 중');}
 if(footer){el.textContent=menu.label;if(!menu.href){const note=document.createElement('small');note.className='menu-pending-note';note.textContent='준비 중';el.append(note);}return el;}
 if(!existing)el.innerHTML='<span class="drawer-icon" data-site-icon="'+menu.key+'" aria-hidden="true">'+(icons[menu.key]||newIcons[menu.key])+'</span><span class="drawer-label"></span><span class="drawer-chevron" aria-hidden="true">›</span>';
 el.querySelector('.drawer-label').textContent=menu.label;if(!menu.href&&!el.querySelector('.menu-pending-note')){const note=document.createElement('small');note.className='menu-pending-note';note.textContent='준비 중';el.querySelector('.drawer-label').append(note);}return el;
}
const drawer=document.getElementById('topMenu');
if(drawer){const nodes=new Map(menus.map(m=>[m.key,m.key==='install'?drawer.querySelector('[data-install-guide]'):Array.from(drawer.querySelectorAll('a')).find(a=>a.getAttribute('href')===m.href)]));
 const fixed=new Set(['install','sources','privacy','terms','contact']),main=drawer.querySelector('.drawer-main'),bottom=drawer.querySelector('.drawer-bottom');main.replaceChildren(...menus.filter(m=>!fixed.has(m.key)).map(m=>nodeFor(m,false,nodes.get(m.key))));bottom.replaceChildren(...menus.filter(m=>fixed.has(m.key)).map(m=>nodeFor(m,false,nodes.get(m.key))));}
if(drawer)manageDrawerViewport(drawer);
document.querySelectorAll('.page-navigation').forEach(nav=>{nav.replaceChildren(...menus.map(m=>nodeFor(m,true)));for(const a of nav.querySelectorAll('a'))if(new URL(a.href).pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,''))a.setAttribute('aria-current','page');});
document.querySelectorAll('[data-new-shortcut]').forEach(node=>{node.innerHTML=newIcons[node.dataset.newShortcut];});

function tintFuelButtons(){document.querySelectorAll("#mapFuelOptions button,[data-fuel],[data-history-fuel],.calc-fuels [data-value]").forEach(b=>{const code=b.dataset.fuel||b.dataset.mapFuel||b.dataset.historyFuel||b.dataset.value;b.style.setProperty("--fuel-color",FUEL_COLORS[code]||"#d7dfd9");});}
const mapOptions=document.getElementById("mapFuelOptions");if(mapOptions){tintFuelButtons();new MutationObserver(tintFuelButtons).observe(mapOptions,{childList:true});}

// Reuse the TOP5 fuel treatment on existing fuel controls without touching map pins.
tintFuelButtons();
const calculator=document.getElementById("fuelCalculator");if(calculator)new MutationObserver(tintFuelButtons).observe(calculator,{childList:true,subtree:true});

window.GasCarWash={has:id=>carWashes.some(s=>s.id===Number(id))};window.dispatchEvent(new Event('gasmap:facility-ready'));if(document.querySelector('main.wrap,#lowestRoll,#membershipPage'))watchMembership();
