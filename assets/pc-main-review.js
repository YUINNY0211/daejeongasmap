// Desktop rollback moves the same insight container; mobile retains the requested order.
(()=>{const desktop=matchMedia('(min-width:768px) and (hover:hover) and (pointer:fine)'),insights=document.getElementById('driverInsights'),average=document.getElementById('cityFuelAverage'),movement=document.getElementById('stationMovement');if(!insights||!average||!movement)return;
function sync(){const original=desktop.matches&&getComputedStyle(document.documentElement).getPropertyValue('--pc-main-original').trim()==='1';if(original){if(insights.nextElementSibling!==average)average.before(insights);}else if(movement.nextElementSibling!==insights)movement.after(insights);}
desktop.addEventListener('change',sync);sync();})();
