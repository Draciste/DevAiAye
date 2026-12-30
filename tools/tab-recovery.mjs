import {documentMarkerSource,markerSchema} from './document-marker.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {commandSummary} from './command-observation072.mjs';
import {scriptValue} from './script-data.mjs';
import {checkReadOptions,waitForReadInterval} from './read-contract.mjs';
import {dataProperty066} from './data-boundary066.mjs';

export const reconciliationBudget=Symbol('shared observation deadline');
export const recoverySchemas={
 reconcileTab:{type:'object',additionalProperties:false,
  description:'Check a claimed tab once after an uncertain navigation, failed read or suspected browser interruption. No retry, new tab or close.',
  properties:{budgetMs:{type:'integer',minimum:300,maximum:15000},settleMs:{type:'integer',minimum:0,maximum:2000},
   expectedTitle:{type:'string',minLength:1,maxLength:1024,pattern:'\\S',
    description:'Match the normalized document title independently. Never proves visible content.'},
   marker:markerSchema}}
};
const history=new WeakMap();
export function noteAttempt(lease,error,stage){
 if(!lease||typeof lease!=='object')return;
 const command=commandSummary(dataProperty066(error,'commandObservation'));
 if(!command)return;
 const recent=history.get(lease)??[];
 recent.push({stage,signal:command.providerSignal,...(command.elapsedMs!==undefined?{elapsedMs:command.elapsedMs}:{}),
  ...(command.preparationMs!==undefined?{preparationMs:command.preparationMs}:{})});
 history.set(lease,recent.slice(-8));
}

// Runs in the provider. Only examine the specific Page known to this binding.
// Never send a Page, tab list, query string or a provider handle to the caller.
export async function inspectBoundTab(page,opt,legacy,sampleDocument,wait=waitForReadInterval){
 const {tabId,binding,budgetMs,settleMs,marker,expectedTitle}=opt;
 const start=Date.now(),out={access:'unverified',page:'unverified',document:'unverified',marker:'not-checked'};
 let target=legacy,entry;
 if(!legacy){
  const context=page.context(),s=context[Symbol.for('DevAiAye.extension-page-provider092')];
  if(!s||s.binding!==binding)return {...out,access:'connection-changed'};
  entry=opt.creationId&&s.creations.get(opt.creationId);
  target=context.pages().find(p=>s.ids.get(p)===tabId);
  if(entry&&(entry.tabId!==tabId||target&&entry.page!==target))return {...out,access:'claim-conflict'};
  if(entry?.page?.isClosed())return {...out,access:'page-closed',page:'closure-observed'};
  if(!target)return {...out,access:'out-of-scope'};
  if(s.released.has(target))return {...out,access:'released'};
 }
 const snapshot=()=>{
  if(target.isClosed())return {access:'page-closed',page:'closure-observed'};
  const url=target.url(),scheme=/^(https?|about|file|chrome-error|chrome-extension|edge-error):/.exec(url)?.[1]??'other';
  const warning=['chrome-error','edge-error'].includes(scheme);
  return {page:'present',scheme,access:warning?'browser-interstitial':/^(https?:|about:blank$|file:)/.test(url)?'in-scope':'protected-surface'};
 };
 Object.assign(out,snapshot());
 if(out.access!=='in-scope')return out;
 const deadline=Symbol('deadline');
 const one=async()=>{
  let timer;
  try{
   return await Promise.race([target.evaluate(sampleDocument,{marker,expectedTitle}),new Promise(resolve=>{timer=setTimeout(()=>resolve(deadline),Math.max(1,budgetMs-(Date.now()-start)));})]);
  }catch{return null;}finally{clearTimeout(timer);}
 };
 const a=await one();
 let b=a;
 if(a&&a!==deadline&&settleMs&&Date.now()-start+settleMs+25<budgetMs){
  await wait(settleMs);
  b=await one();
 }
 Object.assign(out,snapshot());
 if(out.access!=='in-scope')return out;
 out.readMs=Math.max(0,Date.now()-start);
 if(!b||b===deadline)return {...out,document:b===deadline?'deadline':'unavailable'};
 if(target.url()!==b.route||a.route!==b.route||a.timeOrigin!==b.timeOrigin)return {...out,document:'changed'};
 return {...out,document:'observed',readyState:b.readyState,body:b.body,title:b.title,httpStatus:b.httpStatus,marker:b.marker,
  comparison:b===a?'single-sample':a.nodes===b.nodes&&a.readyState===b.readyState&&a.marker===b.marker&&a.title===b.title?'sampled-fields-stable':'sampled-fields-changed'};
}

const enumOf=(v,allowed,other='unverified')=>allowed.includes(v)?v:other;
function projectProbe(raw){
 const access=enumOf(raw?.access,['in-scope','connection-changed','claim-conflict','out-of-scope','released','browser-interstitial','protected-surface','page-closed']);
 const page=enumOf(raw?.page,['present','closure-observed']);
 const document=access==='in-scope'&&page==='present'?enumOf(raw.document,['observed','unavailable','deadline','changed']):'unverified';
 const scheme=enumOf(raw?.scheme,['http','https','about','file','chrome-error','edge-error','chrome-extension','other']);
 const r={access,page,document,scheme,marker:'not-checked'};
 if(Number.isSafeInteger(raw?.readMs)&&raw.readMs>=0)r.readMs=raw.readMs;
 if(document==='observed')Object.assign(r,{
  readyState:enumOf(raw.readyState,['complete','interactive','loading']),
  comparison:enumOf(raw.comparison,['single-sample','sampled-fields-changed','sampled-fields-stable']),
  ...(typeof raw.body==='boolean'?{body:raw.body}:{}),
  httpStatus:Number.isInteger(raw.httpStatus)&&raw.httpStatus>=100&&raw.httpStatus<=599?raw.httpStatus:null,
  title:enumOf(raw.title,['observed','absent','mismatch','unavailable','not-checked']),
  marker:enumOf(raw.marker,['unavailable','observed','missing','ambiguous','hidden','mismatch','invalid-selector','not-checked'])});
 return r;
}

export const reconciliationMethods={
 async reconcileTab(tabId,options={}){
  checkReadOptions('reconcileTab',recoverySchemas.reconcileTab,options);
  const started=performance.now(),{budgetMs=4500,settleMs=120,marker,expectedTitle}=options;
  const guard=originalClaimGuard083(this,tabId),lease=guard.lease;
  const recent=(history.get(lease)??[]).map(record=>({...record}));
  const until=started+budgetMs;
  let sample,command,providerAt,stage='claim-check',input;
  try{
   if(lease.navigationNotAttempted)sample={access:'not-navigated',page:'unverified',document:'unverified'};
   else{
    const binding=await this.pageProviderBinding092?.();
    guard.check();
    stage='provider-preparation';
    const opt={binding,tabId,creationId:lease.owned===true?lease.creationId:undefined,
     settleMs,budgetMs:Math.max(50,Math.floor(until-performance.now())-Math.min(800,Math.floor(budgetMs/3))),marker,expectedTitle};
    for(const k of Object.keys(opt))if(opt[k]===undefined)delete opt[k];
    if(binding&&binding!==guard.connection)sample={access:'connection-changed',page:'unverified',document:'unverified'};
    else{
     input=binding?`async page=>await (${inspectBoundTab.toString()})(page,${scriptValue(opt)},null,${documentMarkerSource},${waitForReadInterval.toString()})`:
      await this.targetCode(tabId,`return await (${inspectBoundTab.toString()})(null,${scriptValue(opt)},target,${documentMarkerSource},${waitForReadInterval.toString()});`);
     guard.check();
     const timeoutMs=Math.floor(until-performance.now());
     if(timeoutMs<=0)sample={access:'budget-exhausted',page:'unverified',document:'unverified'};
     else{
      stage='provider-read';providerAt=performance.now();
      sample=projectProbe(await this.run(input,{sensitiveCode:true,admissionGuard:guard.check,timeoutMs,[reconciliationBudget]:until}));
     }
    }
   }
  }catch(e){
   noteAttempt(lease,e,stage);
   command=commandSummary(dataProperty066(e,'commandObservation'));
   sample={access:e.code==='CLAIM_CHANGED'?'claim-conflict':e.code==='READ_BUDGET_EXHAUSTED'?'budget-exhausted':
    command?.providerSignal==='claim-unavailable'?'out-of-scope':'unverified',page:'unverified',document:'unverified'};
  }
  guard.check();
  if(!marker&&sample.marker)sample.marker='not-checked';
  if(!expectedTitle&&sample.title)sample.title='not-checked';
  const elapsed=performance.now()-started;
  const useful=sample.document==='observed'&&sample.body===true;
  const wait=!useful&&sample.access==='in-scope'&&['changed','deadline'].includes(sample.document)||
    useful&&(sample.readyState==='loading'||sample.comparison==='sampled-fields-changed')&&sample.marker!=='observed';
  const next=sample.access==='browser-interstitial'?'Inspect the browser warning. Do not send a form again or override a browser warning.':
   useful&&sample.marker==='observed'?'Check the observed marker and read the intended scope. A matching marker alone does not establish server effects.':
   wait?'Wait only for evidence still expected in this tab, within the remaining task budget.':
   useful?'Inspect the current document and intended goal. Do not assume the previous operation succeeded.':
   'Stop dependent reads. Reconcile this exact session, tab and operation receipt before replacing the tab or detaching.';
  return {kind:'tab-reconciliation',tabId,stage,...sample,...(command?{command}:{}),
   readUsability:useful?'sampled':'unverified',waiting:wait?'may-help':'no-positive-signal',
   history:{scope:'last eight reported failures on this claim in this client before the probe',recent},
   timing:{budgetMs,totalMs:Math.round(elapsed),preparationMs:Math.round(providerAt===undefined?elapsed:providerAt-started),
    providerAndTransportMs:providerAt===undefined?0:Math.round(performance.now()-providerAt),
    overBudget:elapsed>budgetMs,scope:'One transport deadline including preparation. Process teardown may add time.'},
   cleanup:{owned:lease.owned===true,nativeTab:'unverified',
    ...(lease.owned===true?{creationId:lease.creationId,close:'closeOwned only after confirming the original task still owns this tab'}:{close:'not-authorized'}),
    ...(lease.tabWitness?.state==='paired'?{pairedNativeTabId:lease.tabWitness.nativeTabId}:{}),
    meaning:'Creation evidence is historical. Provider and native closure require separate observations.'},
   siteOperation:'unverified',automaticReplay:false,next};
 }
};
