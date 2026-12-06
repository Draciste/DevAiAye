// Serialized into the Playwright command realm. The listener observes only the
// main-frame navigation of the selected Page and makes no extra request.
export async function openResponse072(target,url,options){
 const metadataWarnings=[];
 const describe=response=>{
  const observe=method=>{
   try{if(typeof response[method]==='function')return response[method]();}
   catch{metadataWarnings.push('response-'+method+'-failed');return null;}
   metadataWarnings.push('response-'+method+'-unavailable');return null;
  };
  const headers=observe('headers'),status=observe('status');
  const contentType=typeof headers?.['content-type']==='string'&&
   headers['content-type'].slice(0,128).split(';',1)[0].trim().toLowerCase()==='application/pdf'?'application/pdf':null;
  const action=headers?.['x-amzn-waf-action'];
  const wafAction=status===202&&action==='challenge'||status===405&&action==='captcha'?action:null;
  return {status,url:observe('url'),fromServiceWorker:observe('fromServiceWorker'),
   retryAfter:headers?.['retry-after']??null,challengeHeader:headers?headers['cf-mitigated']==='challenge'?'challenge':Object.hasOwn(headers,'cf-mitigated')?'other':'absent':'unavailable',
   ...(contentType?{contentType}:{}),...(wafAction?{wafAction}:{})};
 };
 const withoutHash=value=>{const u=new URL(value);u.hash='';return u.href;};
 const requested=withoutHash(url);
 const redirectCount=request=>{
  let hops=0;
  for(let entry=request;entry;){
   if(!entry.isNavigationRequest()||entry.frame()!==target.mainFrame()||entry.method()!=='GET')return null;
   const previous=entry.redirectedFrom();
   if(!previous)return withoutHash(entry.url())===requested?hops:null;
   if(++hops>12)return null;
   entry=previous;
  }
  return null;
 };
 let candidate=null,ambiguous=false;
 const observeResponse=response=>{
  try{
   const request=response.request(),status=response.status();
   if(status>=300&&status<=399)return;
   if(withoutHash(response.url())!==withoutHash(request.url()))return;
   const hops=redirectCount(request);
   if(hops===null)return;
   if(candidate)ambiguous=true;
   else candidate={response,status,hops};
  }catch{ /* Browser may omit the event or its frame identity. */ }
 };
 target.on('response',observeResponse);
 let response;
 try{response=await target.goto(url,options);}
 catch(error){
  const pageLost=target.isClosed?.()===true;
  const observed=candidate&&!ambiguous&&(candidate.status>=400&&candidate.status<=599||candidate.status>=200&&candidate.status<=299)?describe(candidate.response):null;
  if(!pageLost&&(!observed||observed.status<400&&observed.contentType!=='application/pdf'))throw error;
  const mainResponse=Number.isInteger(observed?.status)&&observed.url?
   {...observed,source:'same-page-navigation-event',...(candidate.hops?{redirectCount:candidate.hops}:{})}:null;
  if(!mainResponse&&!pageLost)throw error;
  return {navigated:false,navigationErrorCode:/\bnet::(ERR_[A-Z0-9_]{1,100})\b/.exec(String(error?.message).slice(0,512))?.[1]??null,
   mainResponse,metadataWarnings,...(pageLost?{targetAccess:'provider-page-lost'}:{})};
 }finally{target.off('response',observeResponse);}
 const mainResponse=response?describe(response):null;
 try{
  const navigationSnapshot=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
  return {navigated:true,navigationSnapshot,mainResponse,metadataWarnings};
 }catch{
  return {navigated:true,navigationSnapshot:null,snapshotUnavailable:true,mainResponse,metadataWarnings,
   targetAccess:target.isClosed?.()===true?'provider-page-lost':'snapshot-unavailable'};
 }
}
