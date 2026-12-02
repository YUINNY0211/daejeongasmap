// Render only the approved sources article; preserve the existing page shell.
import fs from 'node:fs';
export function renderSourcesArticle(markdown){
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const inline=s=>esc(s).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\((https:\/\/www\.opinet\.co\.kr\/)\)/g,'<a href="$2" rel="noopener noreferrer">$1</a>');
 let body='<!-- Approved manuscript: /content/sources.md; static HTML mirror, no runtime replacement. -->\n',section=0;
 for(const block of markdown.trim().split(/\r?\n\r?\n/)){
  if(block.startsWith('# '))continue;
  if(block.startsWith('## ')){if(section)body+='</section>\n';section++;const id=section===1?'sourcesTitle':'sourcesSection'+section;body+='<section class="article-section" aria-labelledby="'+id+'"><h2 class="article-section-heading" id="'+id+'">'+esc(block.slice(3))+'</h2>\n';continue;}
  if(block.startsWith('|')){const rows=block.split(/\r?\n/).filter((_,i)=>i!==1).map(line=>line.split('|').slice(1,-1).map(v=>v.trim()));body+='<div class="table-scroll sources-schedule"><table><thead><tr>'+rows[0].map(s=>'<th scope="col">'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(row=>'<tr>'+row.map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>\n';continue;}
  if(block==='**자동 갱신 예정 시간(한국시간)**'){body+='<p class="sources-schedule-title">'+inline(block)+'</p>\n';continue;}
  body+='<p>'+inline(block)+'</p>\n';
 }
 if(section!==4)throw Error('Expected four approved sections');return body+'</section>';
}
if(process.argv[1]&&fs.realpathSync(process.argv[1])===fs.realpathSync(new URL(import.meta.url))){
 const file='sources/index.html',page=fs.readFileSync(file,'utf8'),body=renderSourcesArticle(fs.readFileSync('content/sources.md','utf8'));
 if(!page.includes('<article id="pageBody">'))throw Error('Missing static article');
 fs.writeFileSync(file,page.replace(/(<article id="pageBody">)[\s\S]*?(<\/article>)/,(_,open,close)=>open+body+close));
 console.log('Rendered approved sources manuscript using existing sections and table CSS.');
}
