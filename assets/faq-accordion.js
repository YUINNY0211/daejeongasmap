// Shared native details renderer. Home: four per page; full FAQ/Ontong: full answers.
(()=>{
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
window.GasFaqUI={mount(root,options={}){
 if(!root)return;const source=window.GasFAQData,withTabs=options.tabs??root.dataset.faqTabs==='true',paged=options.paged??root.dataset.faqPaged==='true',summary=options.summary??root.dataset.faqMode==='summary';
 let category=options.category||root.dataset.faqCategory||'ontong';const states={ontong:{page:0,open:null},site:{page:0,open:null}};
 if(options.questionId){const index=(source[category]||[]).findIndex(e=>e.id===options.questionId);if(index>=0){states[category].page=Math.floor(index/4);states[category].open=options.questionId;}}
 let activePart=options.questionId==='ontong-4'?(options.position==='usage'||options.position==='balance'?'balance':'use'):null;
 let scrollRevision=0;
 function alignQuestion(id){
  if(!summary)return;const revision=++scrollRevision;
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(revision!==scrollRevision||!root.isConnected)return;
   const list=root.querySelector('.faq-accordion'),question=root.querySelector('#faq-'+id),target=id==='ontong-4'&&activePart?question?.querySelector('#faq-'+id+'-'+activePart)||question:question;
   if(!list||!question?.open||!target)return;
   // Enough scroll range even when the selected question is the last short answer.
   list.style.paddingBottom=Math.max(0,list.clientHeight-target.offsetHeight)+'px';
   list.scrollTop+=target.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientTop;
  }));
 }
 function items(){return source[category]||[];}

 function render(){const state=states[category],list=items(),pages=Math.max(1,Math.ceil(list.length/4));state.page=Math.min(state.page,pages-1);const shown=paged?list.slice(state.page*4,state.page*4+4):list;
 root.classList.toggle('faq-home-view',summary);root.innerHTML=(withTabs?'<div class="faq-category-tabs" role="group" aria-label="FAQ 분류">'+[['ontong','온통대전 이용 안내'],['site','사이트 이용 안내']].map(([key,label])=>'<button type="button" class="swipe-btn" data-faq-category="'+key+'" aria-pressed="'+(key===category)+'">'+label+'</button>').join('')+'</div>':'')+'<div class="faq-accordion">'+shown.map((entry,i)=>'<details class="faq-item" id="faq-'+entry.id+'"'+(state.open===entry.id?' open':'')+'><summary>Q'+(paged?state.page*4+i+1:i+1)+'. '+esc(entry.question)+'</summary><div class="faq-answer">'+(summary&&entry.id!=='ontong-4'&&entry.id!==options.questionId&&entry.summary!==null?entry.summary:entry.answer)+(summary&&entry.detailLink?'<p><a class="faq-detail-link" href="/faq#faq-'+entry.id+'">자세히 보기 →</a></p>':'')+'</div></details>').join('')+'</div>'+(paged?'<div class="swipe-nav"><button type="button" class="swipe-btn" data-faq-prev'+(state.page===0?' disabled':'')+'>◀ 이전</button><span aria-live="polite" data-faq-counter>'+(state.page+1)+' / '+pages+'</span><button type="button" class="swipe-btn" data-faq-next'+(state.page===pages-1?' disabled':'')+'>다음 ▶</button></div>':'');
 root.querySelectorAll('[data-faq-category]').forEach(button=>button.onclick=()=>{category=button.dataset.faqCategory;render();});const prev=root.querySelector('[data-faq-prev]'),next=root.querySelector('[data-faq-next]');if(prev)prev.onclick=()=>{state.page--;render();};if(next)next.onclick=()=>{state.page++;render();};
 root.querySelectorAll('details').forEach(item=>item.addEventListener('toggle',()=>{if(item.open){state.open=item.id.replace(/^faq-/,'');root.querySelectorAll('details').forEach(other=>{if(other!==item)other.open=false;});alignQuestion(state.open);}else if(state.open===item.id.replace(/^faq-/,''))state.open=null;}));
 }
 function openFromHash(){let match=/^#faq-(ontong-\d+|site-\d+)(?:-(use|balance))?$/.exec(location.hash);if(!match&&/^#faq-\d+$/.test(location.hash))match=[null,'site-'+location.hash.match(/\d+/)[0]];
 if(!match&&/^#ontong-faq-\d+$/.test(location.hash)){const old=Number(location.hash.match(/\d+/)[0]),map={1:7,2:6,3:9,4:10,5:5,6:8,7:11};match=[null,'ontong-'+map[old]];}
 if(!match)return;activePart=match[1]==='ontong-4'?match[2]||null:null;const id=match[1],targetCategory=id.startsWith('ontong-')?'ontong':'site';if(!withTabs&&targetCategory!==category)return;category=targetCategory;const index=items().findIndex(e=>e.id===id);if(index<0)return;states[category].page=Math.floor(index/4);states[category].open=id;render();requestAnimationFrame(()=>{const target=root.querySelector('#faq-'+id+(activePart?'-'+activePart:''));target?.scrollIntoView({block:'start'});});
 }
 root.addEventListener('click',event=>{const link=event.target.closest('a');if(!link)return;if(summary&&link.dataset.faqTarget==='report'){event.preventDefault();window.dispatchEvent(new Event('gasmap:faq-report'));return;}if(!summary&&link.dataset.faqTarget==='report'){link.href='/?open=report#search-section';}const url=new URL(link.href,location.href);if(url.origin===location.origin&&url.pathname==='/'&&url.hash==='#map-section')try{sessionStorage.setItem('gasmapFaqReturn',JSON.stringify({target:'dockReport',time:Date.now()}));}catch{}});
 render();openFromHash();if(options.questionId){alignQuestion(options.questionId);document.fonts?.ready.then(()=>alignQuestion(options.questionId));}window.addEventListener('hashchange',openFromHash);root.dataset.faqReady='true';return {category:()=>category};
}};
function init(){document.querySelectorAll('[data-faq-view]').forEach(root=>window.GasFaqUI.mount(root));}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
