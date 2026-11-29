import {scriptValue} from './script-data.mjs';
import {observedRuntime} from './observed-runtime.mjs';
import {withArtifact,writeAll} from './browser-exports.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
import {createHash} from 'node:crypto';
import {watchSetupFailure} from './browser-diagnostics.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
export const observedMethods={
 async observedCall(action,payload={}){
  const tabId=payload.tabId??payload.handle?.tabId;
  const guard=action==='runtime.close'?null:originalClaimGuard083(this,tabId);
  if(guard&&(typeof guard.generation!=='string'||action!=='observed.open'&&
   (payload.handle?.claimGeneration!==guard.generation||payload.handle?.connectionDocument!==guard.connection)))
   return {state:'unavailable',reason:'stale-claim',records:[],dispatch:'none'};
  if(guard)await this.verifyOriginalWatchClaim?.(guard);
  const req={...payload,tabId,claimGeneration:guard?.generation,action,protocol:2,connectionDocument:guard?.connection||(await this.info()).connectionDocument};
  const r=await this.run(`async page=>{const w=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(w.length!==1)throw new Error('Ambiguous connection page');return w[0].evaluate(${observedRuntime.toString()},${scriptValue(req)});}`,guard?{admissionGuard:guard.check,sensitiveCode:true}:undefined);
  if(guard){
   guard.check();
   await this.verifyOriginalWatchClaim?.(guard);
  }
  if(!r?.ok){const e=new Error(r?.error?.message||'Observed response unavailable');e.code=r?.error?.code;throw e;}return r.result;
 },
 async observeResponses(tabId,options={}){return this.observedCall('observed.open',{...options,tabId});},
 async readResponses(handle,options={}){const r=await this.observedCall('observed.read',{...options,handle});if(r?.state!=='unavailable')return r;return {...r,recovery:{observer:'explicit-current-document-observation',suggestedMethod:'browser.observeResponses',previousEffect:'not-replayed',savedArtifact:'may-remain-usable; inspect the known local file separately',reason:r.reason??'unknown'}};},
 async closeResponses(handle){return this.observedCall('observed.close',{handle});},
 async exportObservedResponse(handle,{output,maxBytes=32*1024*1024,acknowledgeCost=false}={}){
  this.warn(['FULL OBSERVED BODY / MEMORY: retrieves the retained body of this exact request without a new HTTP request. Chrome may allocate the full body before local bounds; text may be UTF-8 re-encoded. No automatic replay if unavailable.']);
  if(acknowledgeCost!==true){const e=new Error('Observed body export requires acknowledgeCost:true');e.code='WARNING_ACK_REQUIRED';throw e;}
  if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>64*1024*1024)throw new Error('Invalid body byte limit');
  try{return await withArtifact(output,async file=>{
   const body=await this.observedCall('observed.body',{handle,maxBytes});
   if(body.state!=='available'){const e=new Error(body.reason||body.state);e.code='BODY_UNAVAILABLE';e.outcome={...body};throw e;}
   const b=Buffer.from(body.body,body.base64Encoded?'base64':'utf8');if(b.length>maxBytes||b.length!==body.bytes)throw new Error('Body transfer bound/mismatch');await writeAll(file,b);
   return {kind:'observed-response',state:'available',dispatch:'none',bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),status:body.status,mimeType:body.mimeType,fidelity:body.base64Encoded?'browser-response-body-bytes':'decoded-text-reencoded-UTF8',warnings:['Not a guarantee of original wire bytes/charset. No request replayed.']};
  });}catch(e){if(e.code==='BODY_UNAVAILABLE')return {...e.outcome,kind:'observed-response',artifactWritten:false,dispatch:'none'};throw e;}
 },
 async openRealtime(tabId,{capacity=128,maxBytes=1048576,ttlMs=300000}={}){
  this.warn(['REALTIME CAPTURE: bounded future SSE/WebSocket events on the claimed tab; payloads can contain private data. No history recovery, binary protocol decoding or new connection is performed.']);
  const guard=originalClaimGuard083(this,tabId);
  const watch=await this.watch(tabId,['Network.eventSourceMessageReceived','Network.webSocketFrameReceived','Network.webSocketFrameSent','Network.webSocketClosed','Network.webSocketFrameError'],{capacity,maxBytes,ttlMs});
  try{guard.check();await this.cdp(tabId,'Network.enable',{},{admissionGuard:guard.check});guard.check();}
  catch(e){
   throw await watchSetupFailure(e,{observer:'openRealtime',tabId,watch:watch.handle,expiresAt:watch.expiresAt},()=>this.closeWatch(watch.handle));
  }
  return {kind:'realtime',tabId,...watch};
 },
 async readRealtime(handle,{after=0,limit=100,mode='compact',maxChars=512}={}){
  if(handle?.kind!=='realtime'||!['compact','full'].includes(mode)||!Number.isSafeInteger(maxChars)||maxChars<1||maxChars>100000)throw new Error('Invalid realtime observation');
  const r=await this.readWatch(handle.handle,{after,limit});if(mode==='full')return {...r,mode,privacy:'Raw payloads may contain private data; frame/message completeness is not guaranteed.'};
  return {...r,mode,entries:r.entries.map(e=>{const p=e.params||{},frame=p.response||{},text=String(p.data??frame.payloadData??p.errorMessage??'');return {seq:e.seq,at:e.at,method:e.method,requestId:p.requestId,eventName:p.eventName,eventId:p.eventId,opcode:frame.opcode,text:sliceUTF16(text,0,maxChars),truncated:text.length>maxChars};}),coverage:'Observed events, not a complete decoded application conversation.'};
 },
 async closeRealtime(handle){if(handle?.kind!=='realtime')throw new Error('Realtime handle required');return this.closeWatch(handle.handle);}
};
