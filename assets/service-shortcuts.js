let serviceScrollCleanup=null;
function scrollService(node,behavior="instant"){
 serviceScrollCleanup?.();let observer=null,timer=null,frame=null;
 const stop=()=>{observer?.disconnect();clearTimeout(timer);cancelAnimationFrame(frame);for(const event of ['wheel','touchstart','pointerdown','keydown'])window.removeEventListener(event,stop);};serviceScrollCleanup=stop;
 const mobile=matchMedia('(max-width:767px), (hover:none) and (pointer:coarse)').matches;
 const align=mode=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
  // Let the browser resolve the actual scroll container and visual viewport.
  // Immediate native alignment avoids competing smooth-scroll targets during expansion.
  if(mobile)node.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
  else window.scrollTo({top:node.getBoundingClientRect().top+scrollY-24,behavior:mode});
 });};
 // Briefly follow initial layout shifts, and yield immediately to user input.
 if('ResizeObserver'in window){observer=new ResizeObserver(()=>align('instant'));observer.observe(document.body);observer.observe(document.querySelector('main.wrap')||node);observer.observe(node);}
 for(const event of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(event,stop,{passive:true});timer=setTimeout(stop,3000);align(behavior);
}
// The existing calculator and popup handlers own their original behavior.
let pendingCalculatorOpen=null;
function openHomeCalculator(afterOpen){
 const reveal=()=>{const calc=window.GasHomeCalculator?.open();if(!calc)return;afterOpen?.(calc);scrollService(calc,matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth');};
 if(window.GasHomeCalculator){reveal();return;}
 if(pendingCalculatorOpen){if(afterOpen)pendingCalculatorOpen.afterOpen=afterOpen;return;}
 pendingCalculatorOpen={afterOpen};
 window.addEventListener('gasmap:calculator-rendered',()=>{const callback=pendingCalculatorOpen?.afterOpen;pendingCalculatorOpen=null;openHomeCalculator(callback);},{once:true});
}
document.addEventListener('click',e=>{if(!e.target.closest('[data-open-home-calculator]'))return;e.preventDefault();openHomeCalculator();});

// Deep links invoke the original calculator/filter handlers rather than duplicate state.
function openLinkedService(){const query=new URLSearchParams(location.search);if(query.get('open')==='install')Array.from(document.querySelectorAll('[data-install-guide]')).find(node=>!node.closest('#topMenu'))?.click();if(query.get('open')==='report')window.dispatchEvent(new Event('gasmap:faq-report'));
 if(query.get('open')==='calculator')openHomeCalculator(calc=>{const type=query.get('cashbackType');if(['general','welfare'].includes(type))calc.querySelector('.calc-types [data-value="'+type+'"]')?.click();const amount=query.get('amount');if(amount!==null&&/^\d+$/.test(amount)&&Number.isSafeInteger(Number(amount))){const input=calc.querySelector('[data-amount]');if(input){input.value=amount;input.dispatchEvent(new Event('input',{bubbles:true}));}}});
 if(query.get('cashback')==='confirmed'){const check=document.getElementById('cashbackOnly');if(check&&!check.checked){check.checked=true;check.dispatchEvent(new Event('change',{bubbles:true}));}const search=document.getElementById('search-section');if(search)scrollService(search);}
}
if(document.readyState==='complete')openLinkedService();else window.addEventListener('load',openLinkedService,{once:true});
