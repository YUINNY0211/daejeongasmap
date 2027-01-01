// Bounded dimensions only. No search strings, coordinates, IPs or browser IDs.
export const CLIENT_METRICS={
 visit_classification:['visit_bucket'],launch_mode:['launch_mode'],
 favorite_add:[],settings_save:[],coupang_click:['product'],
 station_detail:['station'],search:[],district_filter:['district'],cashback_filter:['toggle'],
 route_request:['app'],route_choice:['app'],address_copy:[],phone_request:[],nearby_request:[],
 guide_view:[],faq_view:[],faq_item:['faq'],info_page:['page'],overview_popup:['page'],
 menu_open:[],opinet_request:[],install_guide:[],feedback_lookup:['station']
};
export const SERVER_METRICS=['feedback_received','feedback_not_received','feedback_change','feedback_cancel','suggestion_cashback','suggestion_location','suggestion_other'];
export const DIMENSIONS={product:["deicer","antifog","washer","chains","wax","gloves","wipes","cushion"],visit_bucket:['new','same_day','day_1','days_2_7','days_8_30','days_31_plus'],launch_mode:['standalone','browser'],app:['naver','kakao','tmap','kakaonavi'],district:['전체','동구','중구','서구','유성구','대덕구'],toggle:['on','off'],page:['about','notice','sources','privacy','terms','contact','updates','cashback-guide','guide','faq','notice-summary','lowest','fuel-trends','station-prices','ontong','car-washes','membership','my-settings','oil-outlook','wash-weather']};
export function validateMetric(event,source='client'){
 if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).some(k=>!['metric','dimension','count'].includes(k)))throw Error('invalid_metric');
 const count=event.count??1;if(!Number.isInteger(count)||count<1||count>20)throw Error('invalid_count');
 const dimension=event.dimension??'';
 if(source==='server'){if(!SERVER_METRICS.includes(event.metric)||dimension!=='')throw Error('invalid_metric');}
 else{
  if(!Object.hasOwn(CLIENT_METRICS,event.metric))throw Error('invalid_metric');
  const type=CLIENT_METRICS[event.metric][0];
  if(!type&&dimension!=='')throw Error('invalid_dimension');
  if(type==='station'&&!/^[1-9]\d{0,5}$/.test(String(dimension)))throw Error('invalid_dimension');
  if(type==='faq'&&!/^(?:[1-9]|10|11)$/.test(String(dimension)))throw Error('invalid_dimension');
  if(DIMENSIONS[type]&&!DIMENSIONS[type].includes(dimension))throw Error('invalid_dimension');
 }
 return {metric:event.metric,dimension:String(dimension),count};
}
