// Serialized into the Playwright command realm. The listener observes only the
// main-frame navigation of the selected Page and makes no extra request.
export async function openResponse072(target,url,options){
 const metadataWarnings=[];
 const mimeOf=headers=>{
  const mime=headers?.['content-type']?.slice?.(0,128).split(';',1)[0].trim().toLowerCase();
  if(!mime)return 'unavailable';
  return ['application/pdf','application/zip','application/xml','text/xml','text/html','application/xhtml+xml',
   'image/jpeg','image/webp','image/png','application/octet-stream','text/plain','text/csv','application/json'].includes(mime)?mime:'other';
 };
 const dispositionOf=headers=>{
  const header=headers?.['content-disposition'];
  if(typeof header!=='string')return headers?'not-observed':'unavailable';
  const disposition=header.slice(0,64).split(';',1)[0].trim().toLowerCase();
  return ['inline','attachment'].includes(disposition)?disposition:'other';
 };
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
  return {status,mediaType:mimeOf(headers),disposition:dispositionOf(headers),url:observe('url'),fromServiceWorker:observe('fromServiceWorker'),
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
 let firstDownload=null,downloadCount=0,popupCount=0;
 const rememberDownload=event=>{
  try{
   if(event.page()!==target)return;
   downloadCount=Math.min(1000,downloadCount+1);
   if(downloadCount===1)firstDownload=withoutHash(event.url());
  }catch{ /* no verified relation */ }
 };
 const rememberPopup=child=>{if(typeof child?.opener==='function')popupCount=Math.min(1000,popupCount+1);};
 const transfer=(main,src)=>{
  let hops=null,changed='unknown',correlation='not-observed';
  try{hops=src?redirectCount(src.request()):null;}catch{}
  try{
   if(main?.url)changed=withoutHash(main.url)===requested?'same':'changed';
   if(downloadCount)correlation=downloadCount!==1||ambiguous?'ambiguous':
    hops!==null&&main?.url&&firstDownload===withoutHash(main.url)?'response-url-match':
    !main&&firstDownload===requested?'request-url-match':'unmatched';
  }catch{if(downloadCount)correlation='unmatched';}
  return {mediaType:main?.mediaType??'unavailable',disposition:main?.disposition??'unavailable',
   correlation,downloadCount,popupCount,redirects:hops,destination:changed};
 };
 target.on('download',rememberDownload);
 target.on('popup',rememberPopup);
 target.on('response',observeResponse);
 let response;
 try{response=await target.goto(url,options);}
 catch(error){
  const describeCandidate=()=>candidate&&!ambiguous&&(candidate.status>=400&&candidate.status<=599||candidate.status>=200&&candidate.status<=299)?describe(candidate.response):null;
  const initial=candidate,evidence=describeCandidate();
  const reason=String(error?.message).slice(0,512);
  const downloadCandidate=/^(?:page|frame)\.goto: [^\r\n]{0,255}Download is starting\b/.test(reason);
  // Chromium can reject goto before its download or even its final response.
  // Reserve at most 2 s of the 3 s receipt allowance. Playwright owns the timer
  // and listener cleanup, including in command realms without global timers.
  if((downloadCandidate||evidence?.disposition==='attachment'||evidence?.contentType==='application/pdf'||
      (!evidence&&/^(?:page|frame)\.goto: net::ERR_ABORTED\b/.test(reason)))&&
     target.isClosed?.()!==true&&downloadCount<2&&typeof target.waitForEvent==='function'){
   const sameDestination=value=>{
    try{return value===withoutHash(candidate?candidate.response.url():requested);}
    catch{return false;}
   };
   if(!downloadCount||!sameDestination(firstDownload)){
    try{
     await target.waitForEvent('download',{timeout:2000,predicate:event=>{
      try{return event.page()===target&&(downloadCount>1||sameDestination(withoutHash(event.url())));}
      catch{return false;}
     }});
    }catch{ /* Deadline or Page loss cannot establish a download. */ }
   }
  }
  const pageLost=target.isClosed?.()===true;
  const observed=ambiguous?null:candidate===initial?evidence:describeCandidate();
  const signals=transfer(observed,observed?candidate.response:null);
  const related=['request-url-match','response-url-match'].includes(signals.correlation);
  if(!pageLost&&!related&&!downloadCandidate&&(!observed||observed.status<400&&observed.contentType!=='application/pdf'&&observed.disposition!=='attachment'))throw error;
  const mainResponse=Number.isInteger(observed?.status)&&observed.url?
   {...observed,source:'same-page-navigation-event',...(candidate.hops?{redirectCount:candidate.hops}:{})}:null;
  if(!mainResponse&&!pageLost&&!related&&!downloadCandidate)throw error;
  return {navigated:false,transfer:signals,...(downloadCandidate?{downloadCandidate}:{}),navigationErrorCode:/\bnet::(ERR_[A-Z0-9_]{1,100})\b/.exec(String(error?.message).slice(0,512))?.[1]??null,
   mainResponse,metadataWarnings,...(pageLost?{targetAccess:'provider-page-lost'}:{})};
 }finally{target.off('response',observeResponse);target.off('download',rememberDownload);target.off('popup',rememberPopup);}
 const mainResponse=response?describe(response):null,signals=transfer(mainResponse,response);
 try{
  const navigationSnapshot=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
  return {navigated:true,transfer:signals,navigationSnapshot,mainResponse,metadataWarnings};
 }catch{
  return {navigated:true,transfer:signals,navigationSnapshot:null,snapshotUnavailable:true,mainResponse,metadataWarnings,
   targetAccess:target.isClosed?.()===true?'provider-page-lost':'snapshot-unavailable'};
 }
}
