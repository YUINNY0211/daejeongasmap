import {searchConsole} from './search-console.js';
let cached=null;
function sourceCredentials(env,source){
 const output={...env};for(const suffix of ['CLIENT_ID','CLIENT_SECRET','REFRESH_TOKEN','ACCESS_TOKEN'])if(env['OPS_'+source+'_'+suffix])output['OPS_GOOGLE_'+suffix]=env['OPS_'+source+'_'+suffix];return output;
}
export async function googleToken(env,fetcher=fetch,now=Date.now()){
 if(env.OPS_GOOGLE_ACCESS_TOKEN)return env.OPS_GOOGLE_ACCESS_TOKEN;
 if(!env.OPS_GOOGLE_CLIENT_ID||!env.OPS_GOOGLE_CLIENT_SECRET||!env.OPS_GOOGLE_REFRESH_TOKEN)throw Error('google_oauth_unconfigured');
 if(cached?.refresh===env.OPS_GOOGLE_REFRESH_TOKEN&&cached.expires>now+60000)return cached.token;
 const response=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.OPS_GOOGLE_CLIENT_ID,client_secret:env.OPS_GOOGLE_CLIENT_SECRET,refresh_token:env.OPS_GOOGLE_REFRESH_TOKEN,grant_type:'refresh_token'}),signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok)throw Error('google_oauth_failed');const data=await response.json();if(!data.access_token||!Number.isFinite(data.expires_in))throw Error('google_token_invalid');
 cached={refresh:env.OPS_GOOGLE_REFRESH_TOKEN,token:data.access_token,expires:now+data.expires_in*1000};return data.access_token;
}
export async function countGmail(env,day,fetcher=fetch,now=Date.now()){
 const token=await googleToken(sourceCredentials(env,'GMAIL'),fetcher,now);
 if(!env.OPS_GMAIL_ACCOUNT)throw Error('gmail_account_unconfirmed');
 const identity=await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/profile',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!identity.ok||(await identity.json()).emailAddress?.toLowerCase()!==env.OPS_GMAIL_ACCOUNT.toLowerCase())throw Error('gmail_account_mismatch');
 const start=Date.parse(day+'T00:00:00+09:00')/1000,end=start+86400;
 const base=`after:${start} before:${end} -in:sent -in:drafts -in:spam -in:trash`;
 const count=async extra=>{let total=0,pageToken=null;do{const params=new URLSearchParams({q:base+(extra?' '+extra:''),maxResults:'500'});if(pageToken)params.set('pageToken',pageToken);const response=await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/messages?'+params,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000),redirect:'error'});if(!response.ok)throw Error('gmail_http_'+response.status);const data=await response.json();total+=(data.messages||[]).length;pageToken=data.nextPageToken;if(total>=5000&&pageToken)throw Error('gmail_range_limit');}while(pageToken);return total;};
 // Read only existing labels. Unread is never treated as unprocessed.
 const label=value=>{if(!value||/["\\\r\n:]/.test(value))throw Error('gmail_label_invalid');return 'label:"'+value+'"';};
 const matched_received=await count('');let inquiry_count=null,pending_inquiries=null,citizen_notifications=null;
 if(env.OPS_GMAIL_INQUIRY_LABEL){inquiry_count=await count(label(env.OPS_GMAIL_INQUIRY_LABEL));if(env.OPS_GMAIL_DONE_LABEL)pending_inquiries=await count(label(env.OPS_GMAIL_INQUIRY_LABEL)+' -'+label(env.OPS_GMAIL_DONE_LABEL));}
 if(env.OPS_GMAIL_CITIZEN_LABEL)citizen_notifications=await count(label(env.OPS_GMAIL_CITIZEN_LABEL));
 return {day,timezone:'Asia/Seoul',matched_received,inquiry_count,pending_inquiries,citizen_notifications,classification:env.OPS_GMAIL_INQUIRY_LABEL?'existing-label rules':'미분류',queried_at:new Date(now).toISOString(),source:'Gmail read-only list API',note:'메일과 DB 제보는 합산하지 않음. 본문·주소·메일 ID를 저장하지 않음. 미처리는 읽음/안읽음과 별개.'};
}
export async function collectGoogleSearch(env,day,fetcher=fetch,now=Date.now()){
 const token=await googleToken(sourceCredentials(env,'GSC'),fetcher,now);
 return searchConsole({...env,OPS_GSC_ACCESS_TOKEN:token},day,day,fetcher);
}
