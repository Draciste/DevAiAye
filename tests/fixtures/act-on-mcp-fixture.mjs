import {BrowserAccess} from '../../tools/browser-access.mjs';
let clicks=0,focus=0,changed=false;
let tick,dispatched;
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:'ready'};
 this.leases.set(7,{connectionDocument:'fixture'});
 return {attached:true};
};
BrowserAccess.prototype.detach=async()=>({detached:true});
BrowserAccess.prototype.discover=async()=>({clicks,focus});
const source={document:'pw-document:12345678-1234-1234-1234-123456789012:1',url:'https://fixture.test/form'};
BrowserAccess.prototype.preflight=async()=>({source,count:1,candidates:[{visible:true,enabled:true}]});
// The action now binds the chosen element before the baseline, performs the
// last eligibility check on that same element and never retargets a locator.
const control={
 live:false,eligible:false,
 async click(){
  if(!this.live||!this.eligible)throw Error('Click without admission');
  clicks++;changed=true;dispatched=true;
 },
 async dispose(){this.live=false;this.eligible=false;}
};
const target={
 bringToFront:async()=>{focus++;},
 locator:selector=>({
  count:async()=>{if(selector==='#unknown')throw Error('Fixture observation unavailable');
   if(dispatched&&selector==='#late'){tick+=500;return 1;}
   if(dispatched&&selector==='#transient')return Number(tick>=400);
   return Number(selector.startsWith('#sample-')||selector==='#control'||selector==='#already'||selector==='#changed'&&changed);},
  evaluate:async()=>selector.startsWith('#sample-') ?
   (selector==='#sample-mismatch' ? {matched:false,incomplete:false,reason:'text-not-matched'} :
     {matched:null,incomplete:true,reason:selector.slice(8)}) : {matched:true,complete:true},
  first:()=>({elementHandles:async()=>{
   if(selector!=='#control'||control.live)throw Error('Unexpected or unreleased recipient');
   control.live=true;return [control];
  }}),
  evaluateAll:async(_fn,{chosen,url})=>{
   if(selector!=='#control'||chosen!==control||url!==source.url||!control.live)throw Error('Recipient changed');
   control.eligible=true;
   return {complete:true,hidden:false,transparent:false,disabled:false,inert:false,ariaDisabled:false};
  }
 })
};
BrowserAccess.prototype.effect=async(_tab,{code},_guard,preflight,{checkActionResult})=>{
 if(preflight.effectDocument!==source.document||preflight.url!==source.url)throw Error('Missing typed action source');
 // Only the simulated provider gets the virtual clock. Real stdio and SDK
 // timeouts still bound a stuck test. Exercise both sides of the deadline.
 tick=0;dispatched=false;
 const pause=(resolve,ms)=>{if(!Number.isFinite(ms)||ms<=0)throw Error('Invalid virtual delay');tick+=ms;resolve();};
 const result=await new Function('readTrustedTarget','performance','setTimeout','return ('+code+')')(
  async()=>source,{now:()=>tick},pause)(target);
 if(control.live)throw Error('Leaked element handle');
 checkActionResult(result);
 return {result};
};
await import('../../tools/devaiaye-mcp.mjs');
