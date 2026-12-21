import {validateResultMode087} from './result-modes087.mjs';
import {stringifyData066,dataProperty066,inspectData066} from './data-boundary066.mjs';
import {mcpErrorResult} from './mcp-result.mjs';
import {deliveryFeedback076,readFailureReceipt076,readLimitReceipt076,timedFailureReceipt076,workflowCleanupHistory076,workflowFocusCleanup076,workflowObservationReceipt076,workflowReconciliationReceipt076} from './feedback076.mjs';
import {projectOperationVerification} from './operation-journal.mjs';
import {projectDiagnosticsCleanup,projectFocusWatchCleanup} from './browser-diagnostics.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {queryRetained} from './result-query050.mjs';
import {sliceUTF16,splitsSurrogatePair} from './utf16-slice.mjs';

const DEFAULT_INLINE=256*1024,DEFAULT_ITEM=16*1024*1024,DEFAULT_TOTAL=32*1024*1024,MAX_ITEM=96*1024*1024,MAX_TOTAL=128*1024*1024;
const inlineBytes=value=>Buffer.byteLength(JSON.stringify(value));
function fitResultPart(result,inlineLimit){
 if(result?.state!=='result-part'||inlineBytes(result)<=inlineLimit)return result;
 let low=1,high=result.text.length,best;
 while(low<=high){
  const length=Math.floor((low+high)/2),text=sliceUTF16(result.text,0,length);
  const part={...result,text,nextOffset:result.offset+text.length};
  if(inlineBytes(part)>inlineLimit)high=length-1;
  else{if(text.length)best=part;low=length+1;}
 }
 return best??result;
}
export const resultDeliveryPolicySchema={
 type:'object',additionalProperties:false,
 properties:{
  maxInlineBytes:{type:'integer',minimum:1,maximum:DEFAULT_INLINE,default:DEFAULT_INLINE,description:'Maximum UTF-8 bytes for inline result JSON. Larger results use retention or a delivery-unavailable receipt. Protocol, convention and recovery blocks have separate limits.'},
  maxItemBytes:{type:'integer',minimum:1,maximum:MAX_ITEM,default:DEFAULT_ITEM,description:'Retained JSON limit per item in UTF-8 bytes. Inline response and convention blocks have their own bounds.'},
  maxTotalBytes:{type:'integer',minimum:1,maximum:MAX_TOTAL,default:DEFAULT_TOTAL,description:'Total retained JSON limit in UTF-8 bytes. Inline response and convention blocks have their own bounds.'},
  acknowledgeCost:{type:'boolean',description:'Required true above either default retention limit. Expanded serialization and retention have high memory and time overhead.'}
 },
 allOf:[{if:{anyOf:[
  {required:['maxItemBytes'],properties:{maxItemBytes:{exclusiveMinimum:DEFAULT_ITEM}}},
  {required:['maxTotalBytes'],properties:{maxTotalBytes:{exclusiveMinimum:DEFAULT_TOTAL}}}
 ]},then:{required:['acknowledgeCost'],properties:{acknowledgeCost:{const:true}}}}]
};
// This is also called by MCP before dispatch; never invoke caller accessors.
export function validateResultDeliveryPolicy(policy,defaults={maxItemBytes:DEFAULT_ITEM,maxTotalBytes:DEFAULT_TOTAL}) {
 if(policy===undefined)return {...defaults,expanded:defaults.maxItemBytes>DEFAULT_ITEM||defaults.maxTotalBytes>DEFAULT_TOTAL};
 inspectData066(policy,{maxBytes:1024,maxDepth:2,maxNodes:8,phase:'input'});
 if(!policy||typeof policy!=='object'||Array.isArray(policy)||Object.keys(policy).some(k=>!['maxInlineBytes','maxItemBytes','maxTotalBytes','acknowledgeCost'].includes(k)))throw Error('Invalid result delivery policy');
 const {maxInlineBytes,maxItemBytes=defaults.maxItemBytes,maxTotalBytes=defaults.maxTotalBytes,acknowledgeCost}=policy;
 // A direct caller may inherit or narrow its explicitly configured library ceiling.
 const itemCeiling=Math.min(MAX_TOTAL,Math.max(MAX_ITEM,defaults.maxItemBytes));
 if(maxInlineBytes!==undefined&&(!Number.isSafeInteger(maxInlineBytes)||maxInlineBytes<1||maxInlineBytes>DEFAULT_INLINE)||
    !Number.isSafeInteger(maxItemBytes)||maxItemBytes<1||maxItemBytes>itemCeiling||!Number.isSafeInteger(maxTotalBytes)||maxTotalBytes<1||maxTotalBytes>MAX_TOTAL||acknowledgeCost!==undefined&&typeof acknowledgeCost!=='boolean')throw Error('Invalid result delivery policy');
 const expanded=maxItemBytes>DEFAULT_ITEM||maxTotalBytes>DEFAULT_TOTAL;
 if(expanded&&acknowledgeCost!==true)throw Error('Expanded result delivery requires acknowledgeCost:true (HIGH OVERHEAD)');
 return {maxItemBytes,maxTotalBytes,expanded,...(maxInlineBytes===undefined?{}:{maxInlineBytes})};
}

// Process-local retention only: no automatic disk writes, no browser recollection.
export function createResultDelivery({maxItemBytes=16*1024*1024,maxTotalBytes=32*1024*1024,ttlMs=600000,now=Date.now}={}) {
 // Direct library callers historically support a single item up to the total retention ceiling.
 if(!Number.isSafeInteger(maxItemBytes)||maxItemBytes<1||maxItemBytes>MAX_TOTAL||!Number.isSafeInteger(maxTotalBytes)||maxTotalBytes<1||maxTotalBytes>MAX_TOTAL||!Number.isSafeInteger(ttlMs)||ttlMs<1||typeof now!=='function')throw new TypeError('Invalid result delivery limits');
 const entries=new Map();let used=0,expiryTimer;
 const remove=id=>{const v=entries.get(id);if(v){used-=v.bytes;entries.delete(id);}return !!v;};
 const prune=()=>{for(const [id,v] of entries)if(v.expires<=now())remove(id);};
 const scheduleExpiry=()=>{
  if(now!==Date.now)return;
  clearTimeout(expiryTimer);expiryTimer=undefined;
  let first=Infinity;for(const v of entries.values())first=Math.min(first,v.expires);
  if(first!==Infinity){expiryTimer=setTimeout(()=>{prune();scheduleExpiry();},Math.min(2147483647,Math.max(1,first-now())));expiryTimer.unref();}
 };
 const get=handle=>{prune();const v=entries.get(handle);if(!v)throw Object.assign(Error('Result unavailable: unknown, released, expired, or MCP process restarted. Check the original receipt before any new action.'),{code:'RETAINED_RESULT_UNAVAILABLE'});return v;};
 const provenance=(handle,v)=>({handle,sourceBytes:v.bytes,sourceSha256:v.sha256,expiresAt:new Date(v.expires).toISOString(),limits:v.limits,source:'immutable retained result; no new browser observation'});
 const safe=(v,k)=>dataProperty066(v,k);
 const recoveryStep=row=>{
  const readFailure=readFailureReceipt076(safe(row,'readFailure'));
  const limitFailure=readLimitReceipt076(safe(row,'limitFailure'));
  const timedFailure=timedFailureReceipt076(safe(row,'timedFailure'));
  const diagnosticsCleanup=projectDiagnosticsCleanup(safe(row,'diagnosticsCleanup'));
  const focus=workflowFocusCleanup076(safe(row,'focusCleanup'));
  const focusCleanup=focus?.state==='unverified'?focus:projectFocusWatchCleanup(focus?.watches)??focus;
  const history=workflowCleanupHistory076(row,{maxEntries:4,maxScanned:1024});
  const operationVerification=projectOperationVerification(safe(row,'operationVerification'));
  const pauseScope=safe(row,'pauseScope');
  const errorCode=safe(row,'errorCode')??safe(row,'reason');
  return {...(typeof errorCode==='string'&&/^[A-Z][A-Z0-9_]{0,95}$/.test(errorCode)?{errorCode}:{}),
   ...(readFailure?{readFailure}:{}),...(limitFailure?{limitFailure}:{}),...(timedFailure?{timedFailure}:{}),
   ...(diagnosticsCleanup?{diagnosticsCleanup}:{}),...(focusCleanup?{focusCleanup}:{}),...(operationVerification?{operationVerification}:{}),
   ...(['actions','step'].includes(pauseScope)?{pauseScope}:{}),...history,...workflowObservationReceipt076(row),...workflowReconciliationReceipt076(row)};
 };
 const shape=result=>{const keys=result!==null&&typeof result==='object'&&!Array.isArray(result)?Object.keys(result).filter(k=>safe(result,k)!==undefined):[];return {type:result===null?'null':Array.isArray(result)?'array':typeof result,...(Array.isArray(result)?{length:result.length}:result!==null&&typeof result==='object'?{keys:keys.slice(0,40).map(k=>sliceUTF16(k,0,256)),keyCount:keys.length,keysTruncated:keys.length>40||keys.slice(0,40).some(k=>k.length>256)}:{}),meaning:'Shape captured from the validated retained result; select by path/fields or read/export the original JSON. No full JSON parse for this shape request.'};};
 const metadata=result=>{
  const pick=(v,keys)=>{const out={};for(const k of keys){const x=safe(v,k);if((typeof x==='string'&&x.length<=160)||(typeof x==='boolean')||(typeof x==='number'&&Number.isFinite(x)))out[k]=x;}return out;};
  const out={...pick(result,['state','status','operationId','runId','executionId','tabId','dispatch','effectUnknown']),...deliveryFeedback076(result)};
  const checkpoint=safe(result,'checkpoint');if(typeof checkpoint==='string'&&checkpoint.length<=4096)out.checkpoint=checkpoint;
  const steps=safe(safe(result,'full'),'steps')??safe(result,'steps');
  try{
   const length=safe(steps,'length');
   if(Array.isArray(steps)&&Number.isSafeInteger(length)){
    const critical=[],ordinary=[];
    for(let index=0;index<Math.min(length,200);index++){
     const step=safe(steps,index),recovery=recoveryStep(step);
     const row={...pick(step,['id','index','kind','status','operationId','delivery','dispatch','effectUnknown']),...recovery};
     const important=!!(row.errorCode||row.readFailure||row.limitFailure||row.timedFailure||row.actionFailure||row.readRecovery||row.resultCompleteness||
      row.bodyWithheld||row.diagnosticsCleanup||row.operationVerification||row.lastReconciledAttempt||row.reconciliation||
      row.focusCleanup&&!['closed','released'].includes(row.focusCleanup.state)||row.attemptHistory||row.attemptHistoryOmitted||
      row.attemptHistoryScanTruncated||row.pauseScope)||row.effectUnknown===true||['failed','uncertain','incomplete','partial','dispatched','command-returned','not-completed'].includes(row.status);
     (important?critical:ordinary).push({index,row,important});
    }
    let bytes=2,omittedCritical=0;const selected=[];
    for(const entry of [...critical,...ordinary]){
     const rowBytes=Buffer.byteLength(JSON.stringify(entry.row))+(selected.length?1:0);
     if(bytes+rowBytes>65536){if(entry.important)omittedCritical++;continue;}
     selected.push(entry);bytes+=rowBytes;
    }
    out.steps=selected.sort((a,b)=>a.index-b.index).map(entry=>entry.row);
    out.stepsTruncated=out.steps.length<length;
    if(omittedCritical)out.omittedProblemSteps=omittedCritical;
   }
  }catch{out.stepsTruncated=true;}
  // Preserve only validated, exact recovery handles; arbitrary result objects never
  // become receipt content. Some callers nest these under reconciliation.
  const direct=mcpErrorResult(result),nested=mcpErrorResult(safe(result,'reconciliation'));
  if(direct.batchLockCleanup)out.batchLockCleanup=direct.batchLockCleanup;
  if(direct.handle)out.handle=direct.handle;else if(nested.handle)out.handle=nested.handle;
  const recovery={...nested.reconciliation,...direct.reconciliation};if(Object.keys(recovery).length)out.reconciliation=recovery;
  if(direct.effectUnknown===true||nested.effectUnknown===true)out.effectUnknown=true;
  return out;
 };
 const unavailable=(result,reason,limits,extra={})=>({isError:true,content:[{type:'text',text:JSON.stringify({state:'delivery-unavailable',deliveryComplete:false,retained:false,...extra,receipt:metadata(result),reason,effect:'Operation already ran; this is a delivery failure. Do not replay effects.',next:'Reconcile using receipt. For future calls consider an explicitly configured delivery budget, a smaller source/selection, or explicit file output.',limits,...(limits.expanded?{overhead:'HIGH OVERHEAD: expanded retention and serialization can consume substantial memory and time.'}:{})})}]});
 return {
  retain(result,policy){return this.deliver(result,policy,{forceRetain:true});},
  deliver(result,policy,{forceRetain=false,retainedRequest=false}={}) {
   const limits=validateResultDeliveryPolicy(policy,{maxItemBytes,maxTotalBytes});
   const inlineLimit=limits.maxInlineBytes??DEFAULT_INLINE;
   if(retainedRequest){
    const selected=fitResultPart(result,inlineLimit);
    try {
     const text=stringifyData066(selected??null,{maxBytes:inlineLimit,maxNodes:1000000,phase:'output'});
     return {content:[{type:'text',text},...(limits.expanded?[{type:'text',text:'HIGH OVERHEAD: expanded result delivery budget selected.'}]:[])]};
    } catch(error) {
     if(error?.code!=='DATA_LIMIT_EXCEEDED')throw error;
    }
    const first=selected?.state==='result-part'?sliceUTF16(selected.text,0,splitsSurrogatePair(selected.text,1)?2:1):null;
    const minimum=first===null?undefined:inlineBytes({...selected,text:first,nextOffset:selected.offset+first.length<selected.totalChars?selected.offset+first.length:null});
    const originalRetained=typeof selected?.handle==='string'&&entries.has(selected.handle);
    return {isError:true,content:[{type:'text',text:JSON.stringify({state:'delivery-unavailable',reason:'retained-result-inline-budget',deliveryComplete:false,retained:originalRetained,
     sourceState:selected?.state,handle:selected?.handle,offset:selected?.offset,maxInlineBytes:inlineLimit,minimumInlineBytes:minimum,
     ...(selected?.state==='result-exported'?{artifact:selected.artifact}:{}),
     next:selected?.state==='released'||selected?.state==='result-exported'?'The requested operation completed. Use this receipt.':'Increase maxInlineBytes or request a narrower selection from the original handle.'})}]};
   }
   prune();let text;try{text=stringifyData066(result??null,{maxBytes:Math.max(inlineLimit,limits.maxItemBytes),maxNodes:1000000,phase:'output'});}catch(e){return unavailable(result,e?.code==='DATA_LIMIT_EXCEEDED'?(e?.diagnostic?.reason==='bytes-budget'?'item-budget':'structural-budget'):'invalid-output',limits,{diagnostic:e?.diagnostic??{kind:'data-boundary066',state:'rejected',phase:'output',reason:'serialization-failed'}});}const bytes=Buffer.byteLength(text);
   if(bytes<=inlineLimit&&!forceRetain)return {content:[{type:'text',text},...(limits.expanded?[{type:'text',text:'HIGH OVERHEAD: expanded result delivery budget selected.'}]:[])]};
   if(bytes>limits.maxItemBytes||used+bytes>limits.maxTotalBytes)return unavailable(result,bytes>limits.maxItemBytes?'item-budget':'retention-budget',limits,{bytes});
   const handle=randomUUID(),expires=now()+ttlMs,sha256=createHash('sha256').update(text).digest('hex');
   entries.set(handle,{text,bytes,expires,sha256,limits,shape:shape(result??null)});used+=bytes;scheduleExpiry();
   return {content:[{type:'text',text:JSON.stringify({state:'result-retained',deliveryComplete:false,retained:true,bytes,sha256,receipt:metadata(result),handle,limits,expiresAt:new Date(expires).toISOString(),next:{tool:'devaiaye_result',arguments:{handle,offset:0}},warning:'Full JSON retained only in this MCP process until expiry/release. Read parts in order; do not replay the operation.',...(limits.expanded?{overhead:'HIGH OVERHEAD: expanded retention and serialization can consume substantial memory and time.'}:{})})}]};
  },
  read(request={}) {
   const {handle,offset=0,maxChars=16384,release=false}=request;
   if(release===true&&(Object.hasOwn(request,'offset')||Object.hasOwn(request,'maxChars')))
    throw Error('Read a result page or release the result in a separate request');
   prune();if(typeof handle!=='string'||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(maxChars)||maxChars<2||maxChars>16384||typeof release!=='boolean')throw Error('Invalid result request');
   const v=entries.get(handle);if(!v)throw Object.assign(Error('Result unavailable: unknown, released, expired, or MCP process restarted. Check the original receipt before any new action.'),{code:'RETAINED_RESULT_UNAVAILABLE'});
   if(release){remove(handle);scheduleExpiry();return {state:'released',handle};}
   if(offset>v.text.length)throw Object.assign(Error('Offset outside result. Retry this handle with a valid offset.'),{code:'RESULT_OFFSET_OUT_OF_RANGE'});
   if(splitsSurrogatePair(v.text,offset))throw Object.assign(Error('Offset splits Unicode surrogate pair. Retry this handle at UTF-16 offset '+(offset-1)+'.'),{
    code:'RESULT_OFFSET_SPLITS_SURROGATE',dispatch:'not-attempted',effectUnknown:false,
    diagnostic:{kind:'result-offset',field:'offset',reason:'split-utf16-pair',next:'Use offset '+(offset-1)+' or the preceding nextOffset. Keep the same handle.'}});
   let end=Math.min(v.text.length,offset+maxChars);if(splitsSurrogatePair(v.text,end))end--;
   return {state:'result-part',handle,offset,nextOffset:end<v.text.length?end:null,totalChars:v.text.length,bytes:v.bytes,sha256:v.sha256,encoding:'JSON text; offsets are UTF-16 code units',text:v.text.slice(offset,end),expiresAt:new Date(v.expires).toISOString()};
  },
  inspect({handle}){const v=get(handle);return {state:'result-metadata',...provenance(handle,v),shape:v.shape};},
  select({handle,query}){const v=get(handle);return {...provenance(handle,v),...queryRetained(v.text,query,{maxBytes:v.limits.maxItemBytes}),...(v.bytes>DEFAULT_ITEM?{warnings:['HIGH OVERHEAD: selection parses the complete retained JSON locally; use chunk read/export to avoid an object-tree parse.']}: {})};},
  async export({handle,output}){const v=get(handle);const artifact=await withArtifact(output,async f=>{await writeAll(f,Buffer.from(v.text));return {bytes:v.bytes,sha256:v.sha256};});return {state:'result-exported',...provenance(handle,v),complete:true,artifact};},
  async request(a){const mode=validateResultMode087(a);if(mode==='stats')return this.usage();if(mode==='read')return this.read(a);if(mode==='release')return this.read({handle:a.handle,release:true});return this[mode](a);},
  usage(){prune();return {entries:entries.size,serializationBytes:used};},
  clear(){entries.clear();used=0;scheduleExpiry();}
 };
}
