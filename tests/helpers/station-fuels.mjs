import fs from 'node:fs';import vm from 'node:vm';
export function stationFuelHarness(){
 const page=fs.readFileSync('index.html','utf8'),stations=JSON.parse(page.match(/const stationData=(\[[^\n]*\]);/)[1]);
 const box={window:{}};for(const file of ['ui-config.js','fuel-data.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),box);
 box.window.GasMap={stations};const code=fs.readFileSync('assets/map-fuel.js','utf8');vm.runInNewContext(code.slice(0,code.indexOf('\n function redraw()'))+'\n})();',box);
 const citizen=fs.readFileSync('citizen-page.js','utf8'),context={...box,cfg:box.window.GAS_UI,esc:String};
 vm.runInNewContext(citizen.slice(citizen.indexOf(' function stationBadges('),citizen.indexOf(' function informationIcon(')),context);
 const labels={'휘발유':'B027','경유':'D047','고급유':'B034','LPG':'K015','등유':'C004'};
 return {stations,api:box.window.GasMapFuel,box,badges:context.stationBadges,shown(s){const text=context.stationBadges(s).match(/class="fuel-label">([^<]*)<\/span>/)?.[1]||'';return text.split(' · ').map(x=>labels[x]).filter(Boolean);}};
}
