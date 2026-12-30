import {visibleTextSource} from './field-runtime.mjs';

// The same sampled contract is used by Puppeteer and Playwright. No page text
// is interpreted as code or used as a receipt from a remote service.
export function sampleCondition(nodes,q,visible){
 const count=nodes.length,here={document:String(performance.timeOrigin),url:location.href};
 if(q.url!==undefined&&q.url!==here.url)return {matched:false,count,reason:'url-mismatch',here};
 if(q.count!==undefined)return {matched:count===q.count,count,here};
 if(q.selector===undefined)return {matched:true,count,here};
 if(count!==1)return {matched:count?null:false,count,reason:count?'ambiguous':'missing',here};
 const el=nodes[0],raw=q.textMode==='dom-contains';
 const sample=visible(el,raw?undefined:q.text,'rendered-equals');
 const text=q.text===undefined?undefined:raw?Reflect.get(Node.prototype,'textContent',el):
  el instanceof HTMLElement?Reflect.get(HTMLElement.prototype,'innerText',el):undefined;
 const bounded=typeof text==='string'&&text.length<=10000;
 const valueMatched=q.value===undefined||el.value===q.value;
 const textMatched=q.text===undefined?sample.visible:raw?(bounded?text.includes(q.text):null):sample.matched;
 const matched=sample.incomplete||textMatched===null?null:!!textMatched&&valueMatched;
 return {matched,count,here,visible:sample.visible,...(bounded?{text}:{}),
   ...(!matched?{reason:sample.reason??(matched===null?'incomplete':!valueMatched?'value-mismatch':'condition-not-observed')}:{})};
}

export async function awaitSample(read,timeout,stability=0){
 const now=()=>typeof performance==='object'?performance.now():Date.now(),start=now();
 let first=null,key,last,samples=0;
 for(;;){
  if(samples&&now()-start>=timeout)break;
  last=await read();samples++;
  const at=now(),source=JSON.stringify(last.here);
  if(last.matched!==true||source!==key)first=null;
  key=source;
  if(at-start>timeout)break;
  if(last.matched===true){
   first??=at;
   if(at-first>=stability)return {verified:true,last,samples,elapsedMs:Math.round(at-start)};
  }
  await new Promise(resolve=>setTimeout(resolve,Math.min(50,Math.max(1,timeout-at+start))));
 }
 return {verified:false,last,samples,elapsedMs:Math.round(now()-start)};
}

export function requireCondition(q){
 if(!q||!['rendered-equals','dom-contains'].includes(q.textMode===undefined?'rendered-equals':q.textMode)||
    typeof q.text!=='string'||!q.text.trim()||q.text.length>10000||
    q.timeoutMs!==undefined&&(!Number.isSafeInteger(q.timeoutMs)||q.timeoutMs<1||q.timeoutMs>30000)||
    q.stabilityMs!==undefined&&(!Number.isSafeInteger(q.stabilityMs)||q.stabilityMs<0||q.stabilityMs>=(q.timeoutMs??1500)))
  throw Error('Expected non-empty text, supported textMode and stabilityMs below the observation timeout');
}
export function beforeCondition(q,document){
 requireCondition(q);
 return `const check=${JSON.stringify(q)};
 const readCondition=()=>target.locator(check.selector).evaluateAll(
   (nodes,q)=>(${sampleCondition.toString()})(nodes,q,${visibleTextSource}),check);
 const prior=await readCondition();
 if(prior.count!==1||prior.matched===null||prior.here.document!==${JSON.stringify(document)})return {verified:false,dispatch:'not-attempted',reason:'baseline-unavailable'};
 if(prior.matched)return {verified:false,dispatch:'not-attempted',reason:'baseline-already-matched'};`;
}
export function afterCondition(property){
 return `const outcome=await (${awaitSample.toString()})(readCondition,check.timeoutMs??1500,check.stabilityMs??0);
 const last=outcome.last,sameDocument=last.here.document===prior.here.document&&last.here.url===prior.here.url;
 const verified=outcome.verified&&sameDocument;
 return {verified,${property},postconditionText:last.text,confirmation:{sameDocument,baselineMatched:prior.matched,
   state:verified?'observed':!sameDocument?'source-changed':'not-confirmed',samples:outcome.samples,
   textMode:check.textMode??'rendered-equals',stabilityMs:check.stabilityMs??0,elapsedMs:outcome.elapsedMs,
   reason:last.reason,retry:verified?undefined:'Inspect the same target. Do not replay an unconfirmed action.'}};`;
}
