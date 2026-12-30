import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';

const requireRuntime=createRequire(new URL('../runtime/package.json',import.meta.url));
const checks=new WeakMap();
let ajv;
export function checkReadOptions(method,schema,options){
 try{inspectData066(options,{phase:'input'});}
 catch(error){throw Object.assign(error,{dispatch:'not-attempted',effectUnknown:false});}
 if(!checks.has(schema)){
  const Ajv=requireRuntime('ajv');
  ajv??=new Ajv({strict:false,ownProperties:true,allErrors:true,formats:{
   // The only date-time field here requires UTC seconds or milliseconds.
   // The schema also validates the syntax. Reject rollover calendar dates.
   'date-time':text=>{
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(text))return false;
    const time=Date.parse(text);
    return Number.isFinite(time)&&new Date(time).toISOString()===(text.length===20?text.slice(0,-1)+'.000Z':text);
   }
  }});
  checks.set(schema,ajv.compile(schema));
 }
 const check=checks.get(schema);
 if(check(options))return;
 const error=schemaFailure082(check.errors,{method,schema,schemaId:'browser.'+method});
 const key=error.validationErrors[0]?.field;
 const hint=method==='frameSummary'?key==='limit'?'maxFrames':key==='selector'?'ownerSelector':null:
  method==='controlCandidates'&&key==='limit'?'maxRows':null;
 if(hint){
  error.message+=' Use '+hint+' for browser.'+method+'.';
  error.diagnostic.next='Use '+hint+'. '+error.diagnostic.next;
 }
 throw error;
}

// Called with a validated positive interval. A timer callback can arrive
// early. Measure the gap, sleep only the remainder and sample just once more.
export async function waitForReadInterval(ms){
 // Also sent as source to the Playwright provider. A restricted provider
 // may only supply Date. Never keep rearming against a stalled clock.
 const now=typeof globalThis.performance?.now==='function'?()=>performance.now():()=>Date.now();
 const started=now();
 let elapsed=0,stalls=0;
 while(elapsed<ms){
  await new Promise(resolve=>setTimeout(resolve,Math.ceil(ms-elapsed)));
  const next=now()-started;
  stalls=next===elapsed?stalls+1:0;
  if(!Number.isFinite(next)||next<elapsed||stalls>=32)throw Error('Read interval clock unavailable');
  elapsed=next;
 }
 return Math.floor(elapsed);
}
