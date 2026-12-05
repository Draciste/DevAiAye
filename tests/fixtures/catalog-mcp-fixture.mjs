import {BrowserAccess} from '../../tools/browser-access.mjs';
let effects=0;
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:"ready"};
 this.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
 return {attached:true};
};
BrowserAccess.prototype.detach=async function(){
 return {complete:this.session!=='modal-recovery'||(this.modalDetachCount=(this.modalDetachCount??0)+1)>1};
};
BrowserAccess.prototype.closeOwned=async(tabId,options)=>({tabId,options});
BrowserAccess.prototype.open=async()=>({effects:++effects});
BrowserAccess.prototype.discover=async()=>({effects});
const observationHandle={kind:'fixture-observation',id:'fixture',tabId:1};
BrowserAccess.prototype.observeContent=async()=>({continuation:{handle:observationHandle}});
BrowserAccess.prototype.continueContent=async function(handle){
 if(handle.id!==observationHandle.id||handle.kind!==observationHandle.kind)throw Error('Missing originating handle');
 return {state:'observed',continuation:null};
};
await import('../../tools/devaiaye-mcp.mjs');
