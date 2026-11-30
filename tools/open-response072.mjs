// Serialized into the Playwright command realm. The listener observes only the
// direct main-frame navigation of the selected Page and makes no extra request.
export async function openResponse072(target,url,options){
 const metadataWarnings=[];
 const describe=response=>{
  const observe=method=>{
   try{if(typeof response[method]==='function')return response[method]();}
   catch{metadataWarnings.push('response-'+method+'-failed');return null;}
   metadataWarnings.push('response-'+method+'-unavailable');return null;
  };
  const headers=observe('headers');
  return {status:observe('status'),url:observe('url'),fromServiceWorker:observe('fromServiceWorker'),
   retryAfter:headers?.['retry-after']??null,challengeHeader:headers?headers['cf-mitigated']==='challenge'?'challenge':Object.hasOwn(headers,'cf-mitigated')?'other':'absent':'unavailable'};
 };
 const withoutHash=value=>{const u=new URL(value);u.hash='';return u.href;};
 let candidate=null,ambiguous=false;
 const observeResponse=response=>{
  try{
   const request=response.request(),status=response.status();
   if(!request.isNavigationRequest()||request.frame()!==target.mainFrame()||request.redirectedFrom()||request.method()!=='GET'
      ||withoutHash(request.url())!==withoutHash(url)||withoutHash(response.url())!==withoutHash(url))return;
   if(status>=300&&status<=399)return;
   if(candidate)ambiguous=true;
   else candidate=response;
  }catch{ /* Browser may omit the event or its frame identity. */ }
 };
 target.on('response',observeResponse);
 let response;
 try{response=await target.goto(url,options);}
 catch(error){
  if(!candidate||ambiguous||candidate.status()<400||candidate.status()>599)throw error;
  const mainResponse={...describe(candidate),source:'same-page-navigation-event'};
  if(!Number.isInteger(mainResponse.status)||!mainResponse.url)throw error;
  return {navigated:false,navigationErrorCode:/\bnet::(ERR_[A-Z0-9_]{1,100})\b/.exec(String(error?.message).slice(0,512))?.[1]??null,
   mainResponse,metadataWarnings};
 }finally{target.off('response',observeResponse);}
 const mainResponse=response?describe(response):null;
 try{
  const navigationSnapshot=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
  return {navigated:true,navigationSnapshot,mainResponse,metadataWarnings};
 }catch{
  return {navigated:true,navigationSnapshot:null,snapshotUnavailable:true,mainResponse,metadataWarnings};
 }
}
