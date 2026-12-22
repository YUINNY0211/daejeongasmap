// Change only this mode to 'original' to restore prior numeral fonts site-wide.
const NUMBER_FONT_MODE='trial';
// Set only this value to 'original' and reload to restore Korean + Arial trial fonts.
const SITE_FONT_MODE='pretendard';
document.documentElement.dataset.numberFont=NUMBER_FONT_MODE;
(()=>{
 const excluded='script,style,noscript,textarea,code,pre,[contenteditable=true]';
 const mark=el=>{if(!el||el.closest(excluded))return;if(!el.hasAttribute('data-number-font-original')){const family=getComputedStyle(el).fontFamily.replace(/GasMapTrialNumbers\s*,?\s*/g,'');el.style.setProperty('--number-font-original',family||'sans-serif');el.setAttribute('data-number-font-original','');}if(/^[\s\d,.:+−\-/]+$/.test(el.textContent||''))el.dataset.numberSpacing='true';else delete el.dataset.numberSpacing;};
 const scan=node=>{if(node.nodeType===Node.TEXT_NODE){if(/\d/.test(node.data))mark(node.parentElement);return;}if(node.nodeType!==Node.ELEMENT_NODE||node.matches(excluded))return;const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT,{acceptNode:t=>/\d/.test(t.data)&&!t.parentElement.closest(excluded)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT});while(walker.nextNode())mark(walker.currentNode.parentElement);if(node.matches('input,select'))mark(node);node.querySelectorAll('input,select').forEach(mark);};
 const legacyScan=node=>{const mode=document.documentElement.dataset.siteFont;delete document.documentElement.dataset.siteFont;scan(node);if(mode)document.documentElement.dataset.siteFont=mode;};
 const start=()=>{scan(document.body);document.documentElement.dataset.siteFont=SITE_FONT_MODE;let scheduled=false;const pending=new Set();new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')pending.add(r.target);else for(const n of r.addedNodes)pending.add(n);}if(!scheduled&&pending.size){scheduled=true;requestAnimationFrame(()=>{scheduled=false;for(const n of pending)if(n.isConnected)legacyScan(n);pending.clear();});}}).observe(document.body,{childList:true,subtree:true,characterData:true});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
