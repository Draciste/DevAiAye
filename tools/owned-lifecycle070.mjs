import {inspectData066} from './data-boundary066.mjs';
export function closureEvidence070(result,{tabId,creationId,scoped=false}={}){
 const verification=result.verification?.state;
 const nativeTab=verification==='absent-observed'?'absent-observed':
  !scoped&&verification==='present'?'present-observed':'unverified';
 const providerPage=verification==='page-closure-observed'||scoped&&result.closed===true?'closure-observed':
  scoped&&verification==='present'?'present-observed':'unverified';
 return {...result,nativeCleanupState:nativeTab,nativeReconciliationRequired:nativeTab!=='absent-observed',
  ...(providerPage!=='unverified'?{providerClosed:providerPage==='closure-observed'}:{}),
  ...(scoped&&result.closeRequest==='already-closed'?{next:'No native close was sent. The original provider page disappeared. Check the exact native tab, especially after a PDF viewer handoff. Do not retry by title or URL.'}:{}),
  closureEvidence:{nativeTab,providerPage,group:'unverified',
  ...(result.closeRequest==='already-closed'?{providerCloseDispatch:'not-dispatched-page-already-closed'}:{}),
  outcome:nativeTab==='absent-observed'?'native-tab-absent':nativeTab==='present-observed'?'native-tab-present':
   providerPage==='closure-observed'?'provider-page-closed-native-unverified':'closure-unverified',
  ...(tabId!==undefined?{tabId}:{}),...(creationId?{creationId}:{}),
  ...(nativeTab==='unverified'?{next:'Verify the original native tab and its group independently. PDF viewers can replace a Playwright Page. Keep a possible successor open unless its ownership and continuity are established. Matching URLs or titles are insufficient.'}:{})}};
}
export const ownedLifecycle070Schemas={verifyOwnedTabClosure070:{type:'object',additionalProperties:false,required:['creationId'],properties:{creationId:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'}}}};
export const ownedLifecycle070Methods={
 async verifyOwnedTabClosure070(o={}){
  inspectData066(o,{maxBytes:1024,maxNodes:8,maxDepth:2,phase:'input'});
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>k!=='creationId')||typeof o.creationId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(o.creationId))throw Error('Original creation ID required; arbitrary historical tab IDs are not accepted');
  const result=await this.bridgeCall('tab.verifyCreatedClosed',{creationId:o.creationId});
  return closureEvidence070(result,{tabId:result.verification?.tabId,creationId:o.creationId,scoped:result.verification?.scope?.startsWith('Playwright Page')===true});
 }
};
