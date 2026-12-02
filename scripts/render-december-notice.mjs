// Produces static HTML from the approved policy and manuscript. Never fetches policy or price APIs.
import fs from 'node:fs';
import {policies,validatePolicies} from '../assets/cashback-policy.js';
validatePolicies(policies);const p=policies.find(p=>p.id==='ontong-2026-12'),pct=n=>Math.round(n*100),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const inline=s=>esc(s).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>');
const md=fs.readFileSync('content/notices/ontong-2026-12.md','utf8');
let body='';for(const block of md.trim().split(/\r?\n\r?\n/)){
 if(block.startsWith('# '))continue;
 if(block.startsWith('## ')){body+='<h3>'+esc(block.slice(3))+'</h3>';continue;}
 if(block.startsWith('|')){const rows=block.split(/\r?\n/).filter((_,i)=>i!==1).map(line=>line.split('|').slice(1,-1).map(v=>v.trim()));body+='<div class="policy-table-wrap"><table class="policy-table"><thead><tr>'+rows[0].map(c=>'<th scope="col">'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr><th scope="row">'+esc(r[0])+'</th><td>'+esc(r[1])+'</td></tr>').join('')+'</tbody></table></div>';continue;}
 const isLimit=block.startsWith('**월 충전한도:');body+=isLimit?'<div class="policy-limit"><span>월 충전한도</span><strong>'+p.monthlyChargeLimit/10000+'만원</strong></div>':'<p>'+inline(block)+'</p>';
}
const source=esc(p.officialUrl);body=body.replace('<strong>정보 출처: '+esc(p.source)+'</strong>','<strong>정보 출처: <a href="'+source+'" target="_blank" rel="noopener noreferrer">'+esc(p.source)+'</a></strong>');
body+='<p><a data-press-feedback="scale" class="policy-detail-link" href="'+source+'" target="_blank" rel="noopener noreferrer">12월 온통대전 정책 자세히 보기 ↗</a></p>';
const article='<!--policy-2026-12:start--><details class="faq-item" name="policy-accordion" id="policy-2026-12" open><summary><span style="flex:1;min-width:0">2026년 12월 온통대전 혜택 안내</span><time datetime="2026-12-01">2026.12.01</time></summary><div class="faq-answer"><div class="notice-full-text">'+body+'</div></div></details><!--policy-2026-12:end-->';
const popup='<!--december-summary:start--><div data-current-policy="'+p.id+'"><p data-policy-status hidden></p><div data-policy-valid><h3 class="policy-summary-title">12월에도 캐시백 혜택은 계속됩니다!</h3><p class="policy-period">적용 기간: 2026.12.01 ~ 12.31</p><p class="policy-limit">월 충전한도 <strong>'+p.monthlyChargeLimit/10000+'만원</strong></p><div class="policy-benefit-cards"><div><span>일반시민</span><strong>'+pct(p.generalRate)+'%</strong><small>기본 10% + 추가 3%</small></div><div><span>복지대상</span><strong>'+pct(p.welfareRate)+'%</strong><small>기본 10% + 추가 6%</small></div></div><div class="policy-note"><p class="policy-note-heading"><strong>복지대상 추가 캐시백 신청 안내</strong></p><p>온통대전 앱·홈페이지 또는 동 행정복지센터에서 신청할 수 있습니다.</p></div><a data-press-feedback="scale" class="policy-detail-link" href="'+p.detailUrl+'">12월 정책 자세히 보기</a></div></div><!--december-summary:end-->';
function update(file,marker,html){let text=fs.readFileSync(file,'utf8');const re=marker==='december-summary'?/<!--december-summary:start-->[\s\S]*?<!--december-summary:end-->/:/<!--policy-2026-12:start-->[\s\S]*?<!--policy-2026-12:end-->/;
 if(re.test(text))text=text.replace(re,()=>html);else{const placeholder='<!-- Operator-approved policy HTML required. -->';if(!text.includes(placeholder))throw Error('Missing insertion boundary');text=text.replace(placeholder,()=>html);}
 text=text.replace(' data-notice-draft="awaiting-final-copy"','');fs.writeFileSync(file,text);
}
update('index.html','december-summary',popup);update('notice/index.html','policy-2026-12',article);
console.log('Rendered approved December policy and full manuscript; official image is not used.');
