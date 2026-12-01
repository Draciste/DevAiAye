// Read-only composition of existing state observation; never dispatches an action.
const names=['challenge','login','error','form','result','loading'];
const selector=v=>typeof v==='string'&&v.trim().length>0&&v.length<=4096;
const metadata=v=>typeof v==='string'&&v.length>0&&v.length<=512;
export const outcome056Methods={
 async observeFormOutcome(tabId,{selectors,prior,timeoutMs=10000,pollMs=200}={}){
  if(!selectors||typeof selectors!=='object'||Array.isArray(selectors)||!Object.keys(selectors).length||Object.keys(selectors).some(k=>!names.includes(k)||!selector(selectors[k])))throw Error('Explicit outcome selectors required');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000||!Number.isSafeInteger(pollMs)||pollMs<1||pollMs>5000)throw Error('Invalid observation timing');
  if(prior!==undefined&&(!prior||typeof prior!=='object'||Array.isArray(prior)||Object.keys(prior).some(k=>!['operationId','dispatch','document'].includes(k))||Object.values(prior).some(v=>!metadata(v))))throw Error('Invalid prior metadata');
  const lease=this.leases?.get(tabId);if(!lease)throw Error('Explicit claim required');
  const request={...(selectors.result?{ready:selectors.result}:{}),...(selectors.form?{empty:selectors.form}:{}),...Object.fromEntries(['challenge','login','error','loading'].filter(k=>selectors[k]).map(k=>[k,selectors[k]])),timeoutMs,pollMs};
  let sample,previousSource=null,attempts=0;
  try{
   attempts++;sample=await this.waitForState(tabId,request);
   if(sample?.state==='source-changed'&&this.leases?.get(tabId)===lease){previousSource={before:sample.before??null,observed:sample.observed??null};attempts++;sample=await this.waitForState(tabId,request);}
   if(this.leases?.get(tabId)!==lease)throw Error('Claim changed');
  }catch{return {kind:'form-outcome',state:'unknown',reason:'read-unavailable',prior:prior?{...prior,provenance:'caller-supplied; not revalidated'}:null,observation:null,attempts,previousSource,applicationVerification:'not-checked',action:'none',replay:'Do not retry an earlier action based on this observation.'};}
  const m=sample?.observed?.marker;
  let state='unknown',reason=null;
  if(sample?.observationTiming?.state==='received-after-deadline')reason='observation-after-deadline';
  else if(!m||['source-changed','incomplete','ambiguous'].includes(sample.state))reason=sample?.state??'missing-marker-observation';
  else{
   const present=names.filter(k=>m[k==='form'?'empty':k==='result'?'ready':k]===true);
   // A validation message or challenge may naturally coexist with the form.
   // A result plus any other stage is ambiguous, as are competing blockers.
   const blockers=present.filter(k=>['challenge','login','error','loading'].includes(k));
   if(present.includes('result')&&present.length>1||blockers.length>1){reason='multiple-visible-markers';}
   else if(blockers.length===1){state=({challenge:'challenge',login:'login',error:'validation-or-error',loading:'loading'})[blockers[0]];}
   else if(present.length===1){state=present[0]==='form'?'form-returned':'result-candidate';}
   else reason=sample.state==='timeout'?'timeout':'no-visible-marker';
  }
  return {kind:'form-outcome',state,reason,prior:prior?{...prior,provenance:'caller-supplied; not revalidated'}:null,observation:sample,attempts,previousSource,applicationVerification:'not-checked',action:'none',replay:'Do not retry an earlier action based on this observation.',meaning:'Caller-selected visible markers describe this observation only; result candidate is not proof of application or server success.'};
 }
};
const sel={type:'string',minLength:1,maxLength:4096,pattern:'\\S'};
export const outcome056Schemas={observeFormOutcome:{type:'object',additionalProperties:false,required:['selectors'],properties:{selectors:{type:'object',additionalProperties:false,minProperties:1,properties:Object.fromEntries(names.map(k=>[k,sel]))},prior:{type:'object',additionalProperties:false,properties:Object.fromEntries(['operationId','dispatch','document'].map(k=>[k,{type:'string',minLength:1,maxLength:512}]))},timeoutMs:{type:'integer',minimum:1,maximum:30000},pollMs:{type:'integer',minimum:1,maximum:5000}}}};
