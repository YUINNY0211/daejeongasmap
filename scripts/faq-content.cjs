const fs=require('node:fs');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function inline(text,main){return escape(text).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^\s)]+)\)/g,(_,label,url)=>{
 if(url==='/#map-section')return main?'<a href="#dockReport" data-faq-target="report">'+label+'</a>':'<a href="/#map-section">'+label+'</a>';
 if(url==='https://www.opinet.co.kr/')return '<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 if(['/sources/','/privacy'].includes(url))return '<a href="'+url+'">'+label+'</a>';
 throw Error('Unapproved FAQ link');
});}
function compileFAQ(markdown,main=false){
 const blocks=markdown.trim().split(/\r?\n\r?\n/),title=blocks.shift().replace(/^# /,''),intro=blocks.shift(),groups=[],items=[];let group,item;
 for(const block of blocks){
  if(block.startsWith('## ')){group={title:block.slice(3),items:[]};groups.push(group);continue;}
  if(/^\*\*Q\d+\./.test(block)){item={q:block.slice(2,-2),a:''};if(!group)throw Error('Missing category');group.items.push(item);items.push(item);continue;}
  if(!item)throw Error('Missing question');
  item.a+=/^\d+\. /.test(block)?'<ol>'+block.split(/\r?\n/).map(s=>'<li>'+inline(s.replace(/^\d+\. /,''),main)+'</li>').join('')+'</ol>':'<p>'+inline(block,main)+'</p>';
 }
 if(items.length!==12||groups.map(g=>g.items.length).join(',')!=='4,2,3,3'||items.some((x,i)=>!x.q.startsWith('Q'+(i+1)+'. ')))throw Error('Expected approved four categories and twelve questions');
 return {title,intro,groups,items};
}
const readFAQ=(root,main=false)=>compileFAQ(fs.readFileSync(require('node:path').join(root,'content/faq.md'),'utf8'),main);
module.exports={compileFAQ,readFAQ,escape};
