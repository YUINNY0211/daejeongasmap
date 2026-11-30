// Own only the entries created by the information form. Never rewrite a visited page.
window.createInformationHistory=function({history:nav=window.history,events=window,restore,leave}){
 const key='gasmapInformation';
 let session=null,depth=0,closing=false,restoring=false,afterClose=null;
 const own=state=>session&&state?.[key]?.session===session;
 function write(snapshot,replace=false){
  if(closing||restoring)return;
  if(!session)session=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const state={...nav.state,[key]:{session,depth:replace?depth:depth+1,snapshot}};
  if(replace&&own(nav.state))nav.replaceState(state,'');
  else{depth++;state[key].depth=depth;nav.pushState(state,'');}
 }
 events.addEventListener('popstate',event=>{
  if(!session&&event.state?.[key])session=event.state[key].session;
  if(!session)return;
  event.gasmapInformationHandled=true;
  if(own(event.state)){
   depth=event.state[key].depth;closing=false;restoring=true;
   try{restore(event.state[key].snapshot);}finally{restoring=false;}
  }else{
   session=null;depth=0;closing=false;restoring=true;
   try{leave();}finally{restoring=false;}
   const done=afterClose;afterClose=null;done?.();
  }
 },true);
 return {
  push:snapshot=>write(snapshot),replace:snapshot=>write(snapshot,true),
  back(){if(!closing&&own(nav.state))nav.back();},
  close(done){if(!session||closing||restoring)return;afterClose=done||null;closing=true;nav.go(-depth);},
  active:()=>!!session,locked:()=>closing,restoring:()=>restoring
 };
};
