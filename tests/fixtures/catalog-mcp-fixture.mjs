import {BrowserAccess} from '../../tools/browser-access.mjs';
let effects=0;
let finishOpen;
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:"ready"};
 this.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
 return {attached:true};
};
BrowserAccess.prototype.detach=async function(){
 return {complete:this.session!=='modal-recovery'||(this.modalDetachCount=(this.modalDetachCount??0)+1)>1};
};
BrowserAccess.prototype.closeOwned=async(tabId,options)=>({tabId,options});
BrowserAccess.prototype.open=async function(url,{background}={}){
 if(new URL(url).pathname!=='/held')return {effects:++effects};
 let timer;
 try{
  await new Promise((resolve,reject)=>{
   finishOpen=resolve;
   timer=setTimeout(()=>reject(Error('Fixture did not release open')),5000);
  });
  return {effects:++effects,background};
 }finally{clearTimeout(timer);finishOpen=undefined;}
};
BrowserAccess.prototype.discover=async function(){
 if(this.session==='audit085-other')finishOpen?.();
 return {effects};
};
const observationHandle={kind:'fixture-observation',id:'fixture',tabId:1};
BrowserAccess.prototype.observeContent=async()=>({continuation:{handle:observationHandle}});
BrowserAccess.prototype.continueContent=async function(handle){
 if(handle.id!==observationHandle.id||handle.kind!==observationHandle.kind)throw Error('Missing originating handle');
 return {state:'observed',continuation:null};
};
await import('../../tools/devaiaye-mcp.mjs');
