// Check the method's own data before a browser step can authorize another
// operation. A status, a matching source, or a valid file digest alone does
// not establish that we received the requested kind of result. Row contents
// remain user data. Empty text and empty inventories can be legitimate.
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string';
const list=Array.isArray;

function extraction(method,v,wanted){
 if(!list(v.results)||!v.results.length||Object.hasOwn(v,'kind'))return false;
 if(method!=='readBatch'&&v.results.length!==1)return false;
 const states=v.itemStatuses;
 const byIndex=new Map();
 if(states!==undefined){
  if(!list(states)||(wanted&&states.length!==wanted.length))return false;
  for(const [index,s] of states.entries()){
   if(!record(s)||s.index!==index||!['not_run','error','partial','completed'].includes(s.status))return false;
   if(s.status==='not_run'){if(s.resultIndex!==undefined)return false;continue;}
   if(!Number.isSafeInteger(s.resultIndex)||s.resultIndex<0||s.resultIndex>=v.results.length||byIndex.has(s.resultIndex))return false;
   byIndex.set(s.resultIndex,s);
  }
  if(byIndex.size!==v.results.length)return false;
 }else if(wanted&&wanted.length!==v.results.length)return false;
 let usable=0;
 for(const [i,entry]of v.results.entries()){
  if(!record(entry)||!record(entry.result))return false;
  const state=byIndex.get(i),data=entry.result;
  const expected=method==='readBatch'?wanted?.[state?.index??i]?.type:method;
  const type=entry.type===undefined?expected:entry.type;
  if(expected!==undefined&&type!==expected)return false;
  if(method==='readBatch'&&state?.status==='error'&&text(data.error))continue;
  if(type==='reader'? !text(data.text):type==='extract'? !list(data.rows):type==='discover'? !list(data.candidates):true)return false;
  usable++;
 }
 return usable>0;
}

function temporal(method,v,args){
 if(v.kind!=='temporal084'||!['completed','partial'].includes(v.status)||!list(v.steps)||!v.steps.length)return false;
 const scheduled=method==='timedObservations'?args?.schedule:method==='runTimedCommands'?args?.steps:null;
 if(scheduled&&scheduled.length!==v.steps.length)return false;
 if(method==='delayedRead'&&v.steps.length!==2)return false;
 return v.steps.every((step,i)=>{
  if(!record(step)||step.index!==i)return false;
  const expected=method==='delayedRead'?args:scheduled?.[i];
  const kind=method==='delayedRead'?(i===0?'wait':'read'):method==='timedObservations'?'read':expected?.kind;
  if(kind&&kind!==step.kind)return false;
  if(step.kind==='wait')return Number.isFinite(step.actualDelayMs)&&step.actualDelayMs>=0&&Number.isFinite(step.requestedDelayMs)
   &&step.requestedDelayMs>=0&&(expected?.delayMs===undefined||step.requestedDelayMs===expected.delayMs);
  if(step.kind!=='read'||step.delivery!=='available'||!['completed','partial'].includes(step.status))return false;
  if(expected&&(expected.method??'readPage')!==step.method)return false;
  // No nested timers or internal state traversal in a timed read.
  return simpleRead(step.method,step.result,expected?.options);
 });
}

function simpleRead(method,v,args){
 if(!record(v))return false;
 switch(method){
  case 'readPage':return v.kind==='page-read'&&text(v.text)&&record(v.coverage)&&text(v.identity?.document)&&v.identity.document.length>0;
  case 'extract':case 'reader':return extraction(method,v);
  case 'readCompactBundle':return v.kind==='compact-bundle'&&list(v.items);
  case 'inspectCSSMedia':return v.kind==='css-media-candidates'&&list(v.items);
  case 'formSummary':return v.kind==='form-summary'&&list(v.controls);
  case 'semanticControls':return v.kind==='semantic-controls'&&list(v.controls);
  case 'loginSurface':return v.kind==='login-surface046'&&list(v.items);
  case 'pageHealth':return v.kind==='page-health'&&text(v.document)&&record(v.environment);
  case 'sessionAuth':return v.kind==='session-auth-observation046'&&text(v.state)&&record(v.indicators);
  case 'diagnoseRoutes':return v.kind==='route-diagnosis'&&list(v.items)&&record(v.summary);
  case 'addonInventory':return v.kind==='addon-inventory'&&list(v.items);
  case 'runSiteAdapter':return v.kind==='site-adapter061'&&v.state==='verified-sample'&&record(v.result)&&
   (!args?.adapter||(args.adapter.id===v.id&&args.adapter.revision===v.revision));
  default:return false;
 }
}

export function browserReadResultShape(method,v,args){
 if(!record(v))return false;
 switch(method){
  case 'readBatch':return extraction(method,v,args?.items);
  case 'readProductOffer':return v.kind==='product-offer-evidence'&&list(v.fields)&&v.verification?.comparable===true;
  case 'readFrame050':return v.kind==='frame-read050'&&v.state==='observed'&&text(v.read?.text);
  case 'observeContent':case 'pageReadiness':return v.kind==='content-observation084'&&text(v.state)&&text(v.task?.state);
  case 'timedObservations':case 'delayedRead':case 'runTimedCommands':return temporal(method,v,args);
  default:return simpleRead(method,v,args);
 }
}

const duration=n=>Number.isFinite(n)&&n>=0;
export function browserWaitResultShape(method,v){
 if(!record(v)||v.state!=='ready')return false;
 switch(method){
  case 'waitForState':return text(v.observed?.url)&&text(v.observed?.document)&&v.observed.document.length>0;
  case 'waitDelay':return duration(v.requestedDelayMs)&&duration(v.waitedMs);
  case 'waitRetryAfter':return v.backoff?.state==='valid'&&duration(v.backoff.delayMs)&&v.backoff.capped===false;
  case 'waitJobProgress':return v.observation?.state==='completed';
  case 'waitDownloadProgress':{
   const operation=v.observation?.operationObservation;
   if(v.observation?.observationLost)return false;
   if(!operation)return v.observation?.state==='completed';
   return operation.state==='completed'||(operation.state==='ambiguous'&&operation.candidates?.length>0&&operation.candidateState==='completed');
  }
  default:return false;
 }
}

// Validate the producer's identity *before* sealing a result with the local
// attempt id. A valid digest over an unrelated reply never establishes that
// the reply belonged to this dispatch.

// The last write to the same locator wins. Aliases with different locators
// are deliberately separate expectations, even if they once resolved alike.
export function finalFieldOrdinals(stages){
 const last=new Map();
 for(const [i,x] of stages.flat().entries()){
  const t=x?.target;
  if(!record(t))return null;
  const by=['selector','role','label','text'].filter(k=>Object.hasOwn(t,k));
  if(by.length!==1||!text(t[by[0]])||!t[by[0]])return null;
  last.set(JSON.stringify([t.within,by[0],t[by[0]],t.name,t.nth]),i);
 }
 return [...last.values()];
}

function completeForm(v,args,id){
 if(v.kind!=='form-batch'||v.batchId!==id||v.status!=='completed'||v.stopCode||
    !list(v.results)||!v.results.length)return false;
 const stages=args?.stages;
 if(stages!==undefined&&(!list(stages)||!stages.length||stages.some(s=>!list(s)||!s.length)))return false;
 const mode=args?(args.valueVerification??'observe'):v.valueVerification;
 if(!['require-match','observe'].includes(mode)||v.valueVerification!==mode)return false;
 if(args&&!stages)return false;
 const defaultFinal=mode==='require-match'&&v.results.length>1;
 const final=args?(args.finalVerification??defaultFinal):(v.finalVerification??defaultFinal);
 if(typeof final!=='boolean'||v.finalVerification!==final)return false;
 if(final){
  const read=v.finalRead,rows=read?.rows;
  if(read?.state!=='match'||!list(rows)||!rows.length)return false;
  const expected=stages?finalFieldOrdinals(stages):null;
  if(stages&&(!expected||expected.length!==rows.length))return false;
  const seen=new Set();
  for(const [i,row] of rows.entries()){
   if(!Number.isSafeInteger(row?.index)||row.index<0||row.index>=v.results.length||
     seen.has(row.index)||expected&&expected[i]!==row.index||
     row.ownership!=='observed'||row.disabled!==false||row.valueMatch!=='match')return false;
   seen.add(row.index);
  }
 }else if(v.finalRead?.state!=='not-requested')return false;
 let stage=0,index=0;
 for(const [n,field]of v.results.entries()){
  if(field?.state!=='completed'||field.commandState!=='completed'||field.operationId!==id+'_'+n)return false;
  // Standalone inspection may lack the original options. Still require a
  // contiguous, ordered progression of stage and field ordinals.
  if(!stages&&index&&field.stage===stage+1){stage++;index=0;}
  if(field.stage!==stage||field.index!==index)return false;
  if(mode==='require-match'&&field.valueMatch!=='match')return false;
  index++;
  if(stages){
   if(!stages[stage])return false;
   if(index===stages[stage].length){stage++;index=0;}
  }
 }
 return !stages||stage===stages.length&&index===0;
}

export function browserActionResultShape(method,v,args,operationId){
 if(!text(operationId)||!operationId||!record(v)||v.effectUnknown===true||v.batchIncomplete===true)return false;
 const confirmed=v.operation?.id===operationId&&v.operation.state==='confirmed'&&v.result?.verified===true;
 switch(method){
  case 'actOn':return confirmed&&v.result.dispatch==='completed'&&v.result.postcondition==='observed';
  case 'routineAction':return confirmed&&v.result.dispatch==='command-completed'&&v.result.applicationPostcondition==='not-checked';
  case 'fillForm':return completeForm(v,args,operationId);
  case 'addonOperation':return v.operationId===operationId&&text(v.addonId)&&v.addonId.length>0&&
   (!args?.addonId||args.addonId===v.addonId)&&(v.state==='removed'?(!args?.operation||args.operation==='uninstall'):
    v.state==='confirmed'&&typeof v.enabled==='boolean'&&(!args?.operation||args.operation===(v.enabled?'enable':'disable')));
  default:return false;
 }
}
