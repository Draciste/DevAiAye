import {traverseResults} from './traverse-results.mjs';
import {readTraversalState} from './browser-extraction.mjs';
import {equalJSONSnapshots086} from './json-equality086.mjs';
import {readOperation} from './operation-journal.mjs';
import {stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const traversalMethods={
 async traverse(tabId,{recipe,checkpointPath,budgets,resume=false,continuityRemap}={}){
  if(!recipe?.extract||!recipe.queryRecipe||!recipe.cursorRecipe||!recipe.advance||!['click','dom-click','scroll'].includes(recipe.advance.type))throw new Error('Browser traversal requires extract/query/cursor recipes and explicit click/scroll advance');
  if(['click','dom-click'].includes(recipe.advance.type)&&(typeof recipe.advance.selector!=='string'||!recipe.advance.selector))throw new Error('Explicit next control selector required');
  if(recipe.advance.force!==undefined&&typeof recipe.advance.force!=='boolean')throw new Error('Invalid explicit force choice');
  if(recipe.advance.type==='scroll'&&(!Number.isSafeInteger(recipe.advance.pixels)||recipe.advance.pixels<1||recipe.advance.pixels>10000))throw new Error('Explicit bounded scroll distance required');
  const stateSelectors=['loadingSelector','errorSelector','blockedSelector','exhaustedSelector'];
  for(const name of stateSelectors)if(recipe[name]!==undefined&&(typeof recipe[name]!=='string'||!recipe[name]))throw new Error('Invalid state selector');
  // identity() is a live CDP read through the existing claimed lease. No
  // content-derived value can substitute for this session/target/document key.
  let lastSource;
  const readSourceIdentity=async()=>{
   const lease=this.leases?.get(tabId);
   if(!lease||typeof this.session!=='string'||!this.session||typeof lease.connectionDocument!=='string'||!lease.connectionDocument||typeof this.identity!=='function')throw new Error('Traversal requires an active claimed source lease');
   const connection=lease.connectionDocument,session=this.session;
   const current=await this.identity(tabId),url=new URL(current.url);
   if(typeof current.document!=='string'||!current.document||this.leases.get(tabId)!==lease||lease.connectionDocument!==connection||this.session!==session)throw new Error('Traversal source identity unavailable or lease changed');
   // Opaque origins retain their document binding; cross-document remapping
   // needs a comparable nonopaque origin and is deliberately unavailable there.
   return lastSource={session,connection,tab:String(tabId),origin:url.origin,document:current.document};
  };
  if(resume){const s=await stat(checkpointPath);if(s.size>(budgets?.maxCheckpointBytes??16777216))throw new Error('Checkpoint exceeds budget');}
  const adapter={
   readSourceIdentity,
   contentsChanged:(batch,last)=>last.recordsFingerprint===undefined
    ? fingerprint([batch.queryIdentity,last.cursor,batch.items])!==last.sourceFingerprint
    : batch.recordsFingerprint!==last.recordsFingerprint,
   readBatch:async()=>{
    const items=[{type:'extract',recipe:recipe.extract},{type:'extract',recipe:recipe.queryRecipe},{type:'extract',recipe:recipe.cursorRecipe}];
    const renderedCursorIndex=recipe.renderedCursorRecipe===undefined?null:items.push({type:'extract',recipe:recipe.renderedCursorRecipe})-1;
    const stateOffset=items.length;
    const statuses=[];
    for(const name of stateSelectors)if(recipe[name]){statuses.push(name);items.push({type:'visible-state',selector:recipe[name]});}
    const response=await this.readBatch(tabId,items,{maxRows:recipe.extract.maxRows??50,maxChars:recipe.maxChars??30000,maxBytes:recipe.maxBytes??131072,maxVisited:recipe.maxVisited??20000,maxMs:recipe.maxMs??1500},readTraversalState);
    if(response.coverage?.documentChanged||response.identityAfter!==undefined&&response.identityAfter!==response.identity)return {error:'document-changed'};
    // Runtime identity is returned beside the collection, independently of DOM
    // fields. Reuse it rather than another transport round trip after each read.
    const lease=this.leases.get(tabId);
    if(!lease||!lastSource||this.session!==lastSource.session||lease.connectionDocument!==lastSource.connection)return {error:'source-lease-changed'};
    const sourceIdentity=typeof response.identity==='string'&&response.identityAfter===response.identity?{...lastSource,document:response.identity}:undefined;
    const rows=response.results?.[0]?.result,query=response.results?.[1]?.result,cursor=response.results?.[2]?.result;
    if(!rows||rows.error||!query||query.error||!cursor||cursor.error)return {error:'collection-failed'};
    const records=rows.rows??rows.items;const queryRows=query.rows??query.items,cursorRows=cursor.rows??cursor.items;
    if(!Array.isArray(records)||queryRows?.length!==1||cursorRows?.length!==1)return {error:'query/cursor evidence missing'};
    const flags={};
    for(let i=0;i<statuses.length;i++){
     const name=statuses[i],part=response.results[stateOffset+i]?.result;
     // Accept the original readBatch adapter shape for existing in-process callers.
     const legacy=part?.rows??part?.items;
     if(part?.error||typeof part?.active!=='boolean'&&!Array.isArray(legacy))return {error:'state-collection-failed',diagnostic:{field:name,reason:part?.error??response.itemStatuses?.[stateOffset+i]?.reason??'state-unavailable',matches:part?.matches??null,matchesExact:part?.matchesExact??false}};
     flags[name]=part.active??legacy.some(x=>x.active===true);
    }
    if(rows.coverage?.truncated||response.coverage?.truncated)return {error:'collection-incomplete'};
    const loading=flags.loadingSelector;
    const invalidKey=records.findIndex(row=>{
     const key=row?.[recipe.keyField];
     return typeof key==='string'?!key.trim():!Number.isSafeInteger(key);
    });
    if(!loading&&invalidKey>=0)return {error:'missing-stable-id',diagnostic:{field:recipe.keyField,index:invalidKey}};
    const renderedCursor=renderedCursorIndex===null?null:response.results[renderedCursorIndex]?.result;
    if(renderedCursor?.error)return {error:'rendered-cursor-collection-failed',diagnostic:{field:'renderedCursorRecipe',reason:renderedCursor.error}};
    const renderedRows=renderedCursor?.rows??renderedCursor?.items;
    return {...(sourceIdentity?{sourceIdentity}:{}),items:records,queryIdentity:queryRows[0],cursor:cursorRows[0],sourceFingerprint:fingerprint([queryRows[0],cursorRows[0],records]),recordsFingerprint:fingerprint(records),...(renderedCursorIndex===null?{}:{renderedCursorConfirmed:renderedRows?.length===1&&equalJSONSnapshots086(renderedRows[0],cursorRows[0])}),loading,error:flags.errorSelector,blocked:flags.blockedSelector,exhausted:flags.exhaustedSelector,empty:records.length===0};
   },
   advance:async({operationId,sourceIdentity})=>{
    const advance=recipe.advance;
    const code=advance.type==='dom-click'?`async target=>{await target.locator(${JSON.stringify(advance.selector)}).evaluate(el=>{if(typeof el.click!=='function'||el.matches(':disabled'))throw new Error('DOM activation target disabled or unsupported');el.click();});return {verified:true,meaning:'Explicit synthetic DOM activation; dataset change checked separately, not trusted mouse input.'};}`:advance.type==='click'?`async target=>{await target.bringToFront();await target.locator(${JSON.stringify(advance.selector)}).click({timeout:${Math.min(budgets.waitMs,30000)},force:${recipe.advance.force===true}});return {verified:true,meaning:'Control activation acknowledged; dataset change is verified separately.'};}`:
     `async target=>{await target.evaluate(({selector,pixels})=>{const el=selector?document.querySelector(selector):document.scrollingElement;if(!el)throw new Error('Scroll target missing');el.scrollTop+=pixels;},${JSON.stringify({selector:advance.selector||null,pixels:advance.pixels})});return {verified:true,meaning:'Scroll activation acknowledged; dataset change is verified separately.'};}`;
    const guardedCode=`async target=>{const identity=await target.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));if(identity.document!==${JSON.stringify(sourceIdentity.document)}||new URL(identity.url).origin!==${JSON.stringify(sourceIdentity.origin)})throw new Error('Traversal source changed before activation');return (${code})(target);}`;
    await this.effect(tabId,{id:operationId,summary:'Explicit result traversal control activation',code:guardedCode});return {status:'applied'};
   },
   reconcile:async({operationId})=>{
    const source=await readSourceIdentity();
    let op;try{op=await readOperation(path.join(this.dir,'operations'),operationId);}catch{return {status:'unknown'};}
    if(op.identity.session!==this.session||op.identity.tab!==String(tabId)||op.identity.browser!==source.connection||op.identity.document!==source.document)return {status:'unknown'};
    if(op.state==='confirmed')return {status:'applied'};
    // Dataset movement alone cannot prove that an unknown previous effect completed.
    return {status:'unknown'};
   }
  };
  return traverseResults({recipe,checkpointPath,adapter,budgets,resume,sourceBinding:{mode:'required',continuityRemap,validateRemap:({from,to})=>from.origin!=='null'&&from.origin===to.origin}});
 }
};
