import {domReader,withDOMReader} from './dom-native057.mjs';
import {targetClock} from './target-clock.mjs';
import {scriptValue} from './script-data.mjs';
import {fieldRuntimeSource,visibleTextSource} from './field-runtime.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
const str=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
const string={type:'string',minLength:1,maxLength:4096,pattern:'\\S'};
export const browserSource068Schemas={waitAndRead068:{type:'object',additionalProperties:false,required:['selector'],properties:{selector:string,text:{type:'string',minLength:1,maxLength:4096,description:'Exact concatenated DOM text, including hidden descendants; additionally requires conservative visible-text match. Not a substring search. See docs/PEER068.md.'},attribute:{type:'object',additionalProperties:false,required:['name','value'],properties:{name:{type:'string',pattern:'^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$'},value:{type:'string',maxLength:4096}}},exclude:{type:'array',maxItems:50,items:string},includeFormValues:{type:'boolean'},collectControls:{type:'boolean'},maxNodes:int(1,100000),maxChars:int(1,100000),maxItems:int(1,1000),timeoutMs:int(1,30000),pollMs:int(1,5000),requireWithinCallBudget:{type:'boolean',description:'Defaults to true. False allows a coherent sample from work already admitted before the cooperative deadline, with explicit late timing.'}}}};
function options(input){
 inspectData066(input,{maxBytes:262144,maxDepth:4,maxNodes:128,phase:'input'});
 if(!obj(input)||Object.keys(input).some(k=>!Object.hasOwn(browserSource068Schemas.waitAndRead068.properties,k)))throw Error('Invalid source options');
 const o={exclude:[],includeFormValues:false,collectControls:true,maxNodes:10000,maxChars:16000,maxItems:100,timeoutMs:10000,pollMs:200,...input};
 if(!str(o.selector,4096)||o.text!==undefined&&(typeof o.text!=='string'||!o.text.length||o.text.length>4096)||!Array.isArray(o.exclude)||o.exclude.length>50||o.exclude.some(x=>!str(x,4096))||typeof o.includeFormValues!=='boolean'||typeof o.collectControls!=='boolean'||!integer(o.maxNodes,1,100000)||!integer(o.maxChars,1,100000)||!integer(o.maxItems,1,1000)||!integer(o.timeoutMs,1,30000)||!integer(o.pollMs,1,5000))throw Error('Invalid source bounds');
 if(o.attribute!==undefined&&(!obj(o.attribute)||Object.keys(o.attribute).some(k=>!['name','value'].includes(k))||typeof o.attribute.name!=='string'||!/^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$/.test(o.attribute.name)||typeof o.attribute.value!=='string'||o.attribute.value.length>4096))throw Error('Invalid attribute');
 if(o.requireWithinCallBudget!==undefined&&typeof o.requireWithinCallBudget!=='boolean')throw Error('Invalid deadline policy');
 return {...o,exclude:[...o.exclude],...(o.attribute?{attribute:{...o.attribute}}:{})};
}
// Serialized with both runtime helpers. A single synchronous page task checks the
// retained element, then reads it, preventing a new locator match from being read.
function sample(root,{o,read,visible},domView=domReader()){
 if(!domView(root).isConnected||domView(root).ownerDocument!==document)return {state:'source-changed'};
 const v=visible(root,o.text);if(v.incomplete)return {state:'incomplete',reason:'visible-text-budget'};
 if(!(o.text===undefined?v.visible:v.matched))return {state:'not-ready'};
 if(o.attribute&&domView(root).getAttribute(o.attribute.name)!==o.attribute.value)return {state:'not-ready'};
 if(o.text!==undefined){let node=root,visited=0,offset=0;while(node){if(++visited>10000)return {state:'incomplete',reason:'text-node-budget'};if(domView(node).nodeType===3){const s=node.substringData(0,o.text.length-offset+1);if(offset+s.length>o.text.length||o.text.slice(offset,offset+s.length)!==s)return {state:'not-ready'};offset+=s.length;}if(domView(node).firstChild){node=domView(node).firstChild;continue;}while(node&&node!==root&&!domView(node).nextSibling)node=domView(node).parentNode;if(node===root)break;node=domView(node)?.nextSibling;}if(offset!==o.text.length)return {state:'not-ready'};}
 const result=read(o,root);if(result.error)return {state:result.error==='source_changed'||result.error==='document_changed'?'source-changed':'incomplete',reason:result.error};
 if(!domView(root).isConnected||domView(root).ownerDocument!==document)return {state:'source-changed'};
 return {state:result.coverage.truncated||result.coverage.endReason==='scope-excluded'?'partial':'matched',read:result};
}
export const browserSource068Methods={async waitAndRead068(tabId,input={}){
 const o=options(input),guard=originalClaimGuard083(this,tabId);
 const base={kind:'source-read068',readOnly:true};
 const failure=async(reason,e)=>e?.code==='CLAIM_CHANGED'
  ?{...base,state:'source-changed',reason:'original-claim-changed',bodyWithheld:true}
  :{...base,state:'unknown',reason,failure:(await import('./mcp-result.mjs')).mcpErrorResult(e)};
 let before;try{before=await this.identity(tabId);guard.check();}catch(e){return failure('identity-unavailable',e);}
 let result;
 let dispatchedAt,returnedAt;
 try{
 const code=await this.targetCode(tabId,`
 ${targetClock}
 const o=${scriptValue(o)},start=now(),deadline=start+o.timeoutMs,origin=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 const loc=target.locator(o.selector);let samples=0,last='not-ready';
 const identity=()=>target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 const changed=x=>x.url!==origin.url||x.document!==origin.document;
 const elapsed=()=>Math.max(0,now()-start);
 const finish=(state,extra={})=>({kind:'source-read068',state,samples,commandClock:hasMonotonicClock?'monotonic':'nondecreasing-wall-clock',rendererIdentity:origin,...extra,limits:'Main document only; selected CSS locator may pierce open shadow roots. No child frames or closed shadow roots. A sampled match is not semantic readiness, server truth or an observed transition; fieldRuntime coverage applies only to the bounded read. Deadlines are cooperative.'});
 try{do{
  if(changed(await identity()))return finish('source-changed');
  const count=await loc.count();samples++;
  if(changed(await identity()))return finish('source-changed');
  if(count>1)return finish('ambiguous');
  if(count===1){let h;try{
   if(now()>=deadline)return finish('timeout',{last,reason:'deadline-before-handle-acquisition'});
   h=await loc.elementHandle({timeout:Math.max(1,Math.min(1000,deadline-now()))});
   if(!h)return finish('source-changed');
   const x=await h.evaluate((root,o)=>(${withDOMReader(sample,2)})(root,{o,read:${fieldRuntimeSource},visible:(${visibleTextSource})}),o);
   const sampleReceivedElapsedMs=elapsed();
   if(changed(await identity()))return finish('source-changed');
   if(x.state==='source-changed'||x.state==='incomplete')return finish(x.state,{reason:x.reason});
   if(x.state==='matched'||x.state==='partial'){
    const afterCount=await loc.count();if(afterCount!==1)return finish(afterCount>1?'ambiguous':'source-changed');
    if(now()>=deadline&&o.requireWithinCallBudget!==false)return finish('timeout',{last,reason:'deadline-before-source-recheck',timing:{sampleReceivedElapsedMs}});
    const other=await loc.elementHandle({timeout:Math.max(1,Math.min(1000,deadline-now()))});if(!other)return finish('source-changed');
    let same;try{same=await h.evaluate((el,other)=>el===other&&el.isConnected,other);}finally{await other.dispose();}
    if(!same||changed(await identity())||x.read.identity.url!==origin.url||x.read.identity.document!==origin.document)return finish('source-changed',{acquiredIdentity:x.read.identity});
    return finish(x.state,{read:x.read,timing:{sampleReceivedElapsedMs,verificationCompletedElapsedMs:elapsed()}});
   }
   last=x.state;
  }finally{if(h)await h.dispose();}}
  if(now()>=deadline)break;
  await pause(Math.min(o.pollMs,Math.max(0,deadline-now())));
 }while(true);return finish('timeout',{last});}catch(e){throw e;}
 `);
 guard.check();
 dispatchedAt=performance.now();result=await this.run(code,{timeoutMs:o.timeoutMs+5000,admissionGuard:guard.check});returnedAt=performance.now();
 }catch(e){return failure('transport-or-target-unavailable',e);}
 if(result?.kind!=='source-read068')return {...base,state:'unknown',reason:'invalid-observation-receipt',bodyWithheld:true};
 let after;try{guard.check();after=await this.identity(tabId);guard.check();}catch(e){return failure('identity-unavailable',e);}
 const same=(a,b)=>!!a&&!!b&&a.url===b.url&&a.document===b.document;
 const {read,rendererIdentity,acquiredIdentity=read?.identity,timing:sampleTiming,...outcome}=result;
 const source={tabId,identity:before};
 if(!same(before,after)||!same(before,rendererIdentity)||read&&!same(before,acquiredIdentity)){
  return {...base,state:'source-changed',reason:'source-binding-mismatch',source,sourceBinding:{expectedIdentity:before,rendererIdentity:rendererIdentity??null,acquiredIdentity:acquiredIdentity??null,endIdentity:after},bodyWithheld:true};
 }
 const timing={...sampleTiming,clock:'elapsed milliseconds; command verification and host receipt use separate clocks',timeoutMs:o.timeoutMs,
  hostTransportReturnedElapsedMs:Math.max(0,returnedAt-dispatchedAt),hostSourceVerifiedElapsedMs:Math.max(0,performance.now()-dispatchedAt)};
 if(read&&(!Number.isFinite(timing.sampleReceivedElapsedMs)||!Number.isFinite(timing.verificationCompletedElapsedMs)||
  timing.sampleReceivedElapsedMs<0||timing.verificationCompletedElapsedMs<timing.sampleReceivedElapsedMs))
  return {...base,state:'unknown',reason:'invalid-observation-timing',source,bodyWithheld:true};
 const late=read&&(timing.verificationCompletedElapsedMs>=o.timeoutMs||timing.hostSourceVerifiedElapsedMs>=o.timeoutMs);
 const strict=o.requireWithinCallBudget!==false;
 timing.disposition=late?'verified-after-deadline':read?'verified-within-deadline':'no-verified-match';
 if(late&&strict)return {...outcome,...base,state:'timeout',reason:'observation-after-deadline',source,timing,bodyWithheld:true};
 return {...outcome,...base,source,timing,...(read?{read}:{}),...(acquiredIdentity&&!read?{acquiredIdentity}:{})};
}};
