const stateName={success:'정상 수집',partial:'부분 성공',failed:'실패',running:'수집 중',expired:'실행 기한 초과',dispatch_failed:'전달 실패',not_collected:'미수집',unconfigured:'미연동',upstream_limit_blocked:'공급자 한도 차단',pending:'대기',retry:'재시도 대기',blocked:'차단'};
const when=value=>value?new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' KST':'미확인';
export function setupFuelPanel(){
 const panel=document.getElementById('fuelStatusRows'),notice=document.getElementById('fuelStatusNote'),refresh=document.getElementById('fuelStatusReload'),manual=document.getElementById('fuelManualRefresh');if(!panel)return;
 let busy=false;
 const row=(name,value)=>{const div=document.createElement('div');div.className='system-item';const strong=document.createElement('strong'),span=document.createElement('span');strong.textContent=name;span.textContent=value;div.append(strong,span);panel.append(div);};
 async function load(){if(busy)return;busy=true;manual.disabled=true;
  try{const response=await fetch('/ops/api/fuel/status',{credentials:'same-origin',cache:'no-store',redirect:'error'});if(!response.ok)throw Error();const s=await response.json();panel.replaceChildren();
   row('자동 갱신',s.enabled?'활성화':'비활성화');row('최근 실행',stateName[s.state]||'미확인');row('마지막 전체 수집 성공',when(s.lastSuccessAt));row('마지막 가격 관측',when(s.lastPriceAt));row('다음 수집 예정',when(s.nextCollectionAt));row('오늘 API 호출 / 잔여',s.used===null?'미확인 (호출 차단)':s.used+' / '+(s.remaining??'차단')+'회');
   row('연결 / 가격 미확인 주유소',s.coverage?s.coverage.linked+' / '+(s.coverage.total-s.coverage.linked)+'곳':'미확인');row('마지막 정상 데이터',s.lastGoodPreserved?'실패 시 보존':'미확인');
   if(s.historySlots)row('이력 저장',s.historySlots.join(' · ')+' / 전국 01:30');
   if(s.historyStorage)row('유가 DB 용량',(s.historyStorage.ownBytes/1048576).toFixed(1)+' MiB'+(s.historyStorage.warning?' · 무료 용량 80% 도달: 운영자 확인 필요':''));
   const labels={B027:'휘발유',D047:'경유',B034:'고급유',K015:'LPG',C004:'등유'};for(const [code,count] of Object.entries(s.fuelCoverage||{}))row(labels[code]+' 가격 관측',count+'곳 (미판매 판정 아님)');
   if(s.missingStationIds?.length)row('전체 유종 가격 미확인 ID',s.missingStationIds.join(', '));
   for(const j of s.jobs||[])row(j.api+' · '+j.fuel,(stateName[j.state]||j.state)+(j.error?' · '+j.error:''));
   for(const r of s.runs||[])row('실행 '+when(r.started_at),(stateName[r.state]||r.state)+' · 완료 '+r.completed+'/'+r.expected+' · 실패 '+r.failed);
   notice.textContent=(s.localImport?'운영자 제공 11월 30일 원본의 로컬 복제본. 실시간 수집 아님. ':'')+'유가 갱신은 서비스 업데이트와 별도입니다. 가격 누락을 미판매로 해석하지 않습니다.';manual.disabled=!(s.enabled&&s.manualEnabled&&!s.stopReason&&s.quota?.remaining>=28&&s.quota?.capacityRemaining>=28);
  }catch{notice.textContent='유가 관리 미연동 또는 관리자 인증 만료. 수집을 실행하지 않았습니다.';panel.replaceChildren();}finally{busy=false;}
 }
 refresh.onclick=load;manual.onclick=async()=>{if(busy||manual.disabled)return;manual.disabled=true;try{const r=await fetch('/ops/api/fuel/refresh',{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json'},body:'{}'});notice.textContent=r.status===202?'수집 작업을 전달했습니다. 실제 저장 완료 여부는 상태 새로고침으로 확인해 주세요.':'수집을 시작하지 못했습니다. 인증·한도·중복 실행 상태를 확인해 주세요.';}catch{notice.textContent='수집 요청 결과를 확인할 수 없습니다. 중복 요청 없이 상태를 확인해 주세요.';}};
 for(const b of document.querySelectorAll('[data-view]'))if(['data','system'].includes(b.dataset.view))b.addEventListener('click',load);
}
