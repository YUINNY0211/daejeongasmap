/* Direct GA4 analytics. Operator decision and transfer assessment recorded 2026-12-29.
 * No Google library, ping, cookie or event is created while OFF. No GTM container snippet.
 */
(()=>{'use strict';
 const COLLECTION_ENABLED=true;
 const ID='G-WYFJ5JRDRB';
 const OPT_OUT='gasmap.ga4.optout';
 let optedOut=false;try{optedOut=window.localStorage?.getItem(OPT_OUT)==='1';}catch{}
 function updateChoice(message){const status=document.getElementById('ga4ChoiceStatus');if(status)status.textContent=message||(optedOut?'이 브라우저의 GA4 분석 수집이 거부되어 있습니다.':'GA4 분석 수집을 허용한 상태입니다. GPC·차단 부가기능 설정은 우선 적용됩니다.');}
 function choose(deny){optedOut=deny;window['ga-disable-'+ID]=deny;let saved=false;try{window.localStorage.setItem(OPT_OUT,deny?'1':'0');saved=true;}catch{}
  if(deny){for(const name of document.cookie.split(';').map(x=>x.trim().split('=')[0]).filter(x=>x==='_ga'||x.startsWith('_ga_'))){for(const domain of ['', ';domain='+location.hostname, ';domain=.'+location.hostname])document.cookie=name+'=;max-age=0;path=/;SameSite=Lax;Secure'+domain;}
   updateChoice(saved?'이 브라우저의 GA4 분석 수집을 거부했습니다. 기본 서비스는 계속 이용할 수 있습니다.':'현재 페이지에서 GA4 분석 수집을 거부했습니다. 저장소가 차단되어 다음 페이지에는 유지되지 않을 수 있습니다.');
  }else{updateChoice('분석 수집을 다시 허용했습니다. 설정을 적용하려면 페이지를 새로고침해 주세요.');}
 }
 if(optedOut)window['ga-disable-'+ID]=true;
 document.getElementById('ga4OptOut')?.addEventListener('click',()=>choose(true));document.getElementById('ga4OptIn')?.addEventListener('click',()=>choose(false));updateChoice();
 if(window.GasGA4)return;
 const noop=()=>{};
 window.GasGA4=Object.freeze({recordMetric:noop,feature:noop,enabled:false});
 const pages=Object.freeze({
  '/':'대전가스맵','/about/':'사이트 소개','/notice/':'공지사항','/sources/':'정보 출처 및 갱신 기준',
  '/faq':'자주 묻는 질문','/privacy/':'개인정보처리방침','/terms/':'이용약관','/contact/':'운영자 문의',
  '/updates/':'업데이트','/notice/current-location/':'현재 위치 안내','/fuel-trends/':'대전 유가 동향',
  '/lowest/':'대전 최저가 주유소','/ontong/':'온통대전 이용 안내','/oil-outlook/':'유가 전망',
  '/wash-weather/':'날씨 및 세차 안내','/membership/':'가맹 현황','/car-washes/':'세차장 안내','/station-prices/':'주유소별 유가 변동'
 });
 const page=location.pathname;
 const excluded=location.protocol!=='https:'||location.hostname!=='daejeongasmap.kr'||!!location.port||
  !Object.hasOwn(pages,page)||window.GasOperatorMode?.excluded===true||
  !!document.querySelector('meta[name="gasmap-operator-mode"][content="excluded"]');
 if(!COLLECTION_ENABLED||excluded||window['ga-disable-'+ID]===true||navigator.globalPrivacyControl===true)return;
 // Refuse to introduce another Google tag into an already tagged document.
 if(typeof window.gtag==='function'||document.querySelector('script[src*="googletagmanager.com/gtag/js"],script[src*="googletagmanager.com/gtm.js"]'))return;
 const safeReferrer=()=>{try{const u=new URL(document.referrer);return u.protocol==='https:'&&/^(?:(?:www|m|search)\.)?(?:google\.(?:com|co\.kr)|naver\.com|daum\.net|bing\.com|duckduckgo\.com)$/.test(u.hostname)?u.origin+'/':'';}catch{return '';}};
 const context=Object.freeze({page_location:'https://daejeongasmap.kr'+page,page_title:pages[page],page_referrer:safeReferrer()});
 window.dataLayer=window.dataLayer||[];
 const gtag=function(){window.dataLayer.push(arguments);};window.gtag=gtag;
 // Apply sanitized context before the Google loader can auto-initialize its linked destination.
 gtag('set',{...context,send_page_view:false});
 // Advertising storage and advertising signals are never enabled by this integration.
 gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 gtag('js',new Date());
 gtag('config',ID,{...context,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
  cookie_flags:'SameSite=Lax;Secure',cookie_update:false});
 gtag('event','page_view',{...context,send_to:ID});
 const allowed=new Set(['station_detail','station_search','district_filter','cashback_filter','directions','current_location',
  'district_lowest','fuel_calculator','nearby_stations','fuel_trends','oil_outlook','station_price_history','weather_wash',
  'ontong_guide','membership','favorites','cashback_feedback']);
 const last=new Map();let windowStart=Date.now(),emitted=0;
 function feature(name){
  if(optedOut||window['ga-disable-'+ID]===true||!allowed.has(name))return;
  const now=Date.now();if(now-windowStart>=60000){windowStart=now;emitted=0;}
  if(emitted>=60||last.has(name)&&now-last.get(name)<1500)return;
  last.set(name,now);emitted++;
  // Only fixed feature names and sanitized page context. Never forward event details or input values.
  gtag('event','feature_use',{...context,send_to:ID,feature:name});
 }
 const metrics=new Map([['station_detail','station_detail'],['search','station_search'],['district_filter','district_filter'],
  ['cashback_filter','cashback_filter'],['route_request','directions'],['route_choice','directions'],['nearby_request','current_location'],
  ['feedback_lookup','cashback_feedback'],['feedback_received','cashback_feedback'],['feedback_not_received','cashback_feedback'],
  ['feedback_change','cashback_feedback'],['feedback_cancel','cashback_feedback']]);
 window.GasGA4=Object.freeze({enabled:true,recordMetric:name=>{const key=metrics.get(name);if(key)feature(key);},feature});
 const pageFeatures={'/lowest/':'district_lowest','/fuel-trends/':'fuel_trends','/oil-outlook/':'oil_outlook',
  '/station-prices/':'station_price_history','/wash-weather/':'weather_wash','/ontong/':'ontong_guide','/membership/':'membership'};
 if(pageFeatures[page])feature(pageFeatures[page]);
 window.addEventListener('gasmap:station-picked',()=>feature('station_detail'));
 window.addEventListener('gasmap:favorites-changed',()=>feature('favorites'));
 const nearbyCard=document.getElementById('nearbyCard');
 if(nearbyCard&&typeof MutationObserver==='function'){let wasOpen=!nearbyCard.hidden;
  new MutationObserver(()=>{const open=!nearbyCard.hidden;if(open&&!wasOpen)feature('nearby_stations');wasOpen=open;})
   .observe(nearbyCard,{attributes:true,attributeFilter:['hidden']});
 }
 document.addEventListener('click',event=>{try{
  const target=event.target.closest?.('#fuelCalculator button,#currentLocationButton,#nearbyCard button,#routeExecute,#feedbackLookupSearch');
  if(!target||event.defaultPrevented)return;
  if(target.closest('#fuelCalculator'))feature('fuel_calculator');
  else if(target.id==='currentLocationButton')feature('current_location');
  else if(target.closest('#nearbyCard'))feature('nearby_stations');
  else if(target.id==='routeExecute')feature('directions');
  else if(target.id==='feedbackLookupSearch')feature('cashback_feedback');
 }catch{}},true);
 document.addEventListener('change',event=>{if(event.target.closest?.('#fuelCalculator'))feature('fuel_calculator');},true);
 const tag=document.createElement('script');tag.async=true;tag.referrerPolicy='no-referrer';tag.src='https://www.googletagmanager.com/gtag/js?id='+ID;
 tag.onerror=()=>{};document.head.appendChild(tag);
})();
