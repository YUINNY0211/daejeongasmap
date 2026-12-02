// One approved manuscript generates the main FAQ and static /faq article.
const fs=require('node:fs'),path=require('node:path');
const {readFAQ,escape}=require('./faq-content.cjs'),root=path.resolve(__dirname,'..');
const independent=readFAQ(root),main=readFAQ(root,true),indexFile=path.join(root,'index.html');
let index=fs.readFileSync(indexFile,'utf8');
const source='const faqList=[\n'+main.items.map(x=>'  {q:'+JSON.stringify(x.q)+', a:'+JSON.stringify(x.a)+'}').join(',\n')+'\n];';
if(!/const faqList=\[[\s\S]*?\r?\n\];/.test(index))throw Error('Missing main FAQ');
index=index.replace(/const faqList=\[[\s\S]*?\r?\n\];/,()=>source);
fs.writeFileSync(indexFile,index);
const file=path.join(root,'faq.html');let page=fs.readFileSync(file,'utf8');
const sections=independent.groups.map(group=>'<section class="faq-category"><h2>'+escape(group.title)+'</h2>'+group.items.map(x=>'<details class="faq-item" name="independent-faq"><summary>'+escape(x.q)+'</summary><div class="faq-answer">'+x.a+'</div></details>').join('')+'</section>').join('\n');
page=page.replace(/(<main id="content" class="page-content">)[\s\S]*?(<\/main>)/,(_,open,close)=>open+'<p>'+escape(independent.intro)+'</p><hr><div class="faq-accordion">'+sections+'</div>\n'+close);
page=page.replace(/(<meta name="description" content=")[^"]*(">)/,'$1대전 주유소 지도의 자주 묻는 질문 12개와 답변입니다. 온통대전 캐시백, 5개 유종과 주유비 계산, 지도 및 시민 제보 이용 방법을 확인하세요.$2');
fs.writeFileSync(file,page);console.log('Built 12 exact answers in four categories from content/faq.md; original page shell retained.');
