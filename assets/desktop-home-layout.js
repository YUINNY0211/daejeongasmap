// Existing cards and calculator home marker remain intact. Columns follow usable width.
(()=>{const desktop=matchMedia('(min-width:768px) and (hover:hover) and (pointer:fine)'),main=document.querySelector('main.wrap'),calc=document.getElementById('fuelCalculator'),controls=document.getElementById('search-section'),nearby=document.getElementById('currentLocationButton');if(!main||!calc||!nearby)return;const slot=document.createComment('desktop-nearby-original');nearby.before(slot);let applied=false,opened=false,mobileExpanded=false;
// The home calculator stays folded until an explicit user action.
function expand(){}
function sync(){if(desktop.matches===applied)return;if(desktop.matches){mobileExpanded=calc.classList.contains('is-open');opened=false;controls.append(nearby);}else{slot.after(nearby);if(!!calc.closest('.desktop-home-left')&&calc.classList.contains('is-open')!==mobileExpanded)calc.querySelector('.calc-arrow')?.click();}applied=desktop.matches;expand();}
function columns(){main.querySelector('.desktop-home-lower')?.classList.toggle('has-two-columns',main.clientWidth>=900);}
if('ResizeObserver'in window)new ResizeObserver(columns).observe(main);else window.addEventListener('resize',columns);columns();
window.addEventListener('gasmap:calculator-rendered',expand);desktop.addEventListener('change',sync);sync();})();
