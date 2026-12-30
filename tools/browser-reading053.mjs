import {domReader,withDOMReader} from './dom-native057.mjs';
// Opt-in, in-memory post-processing of an existing bounded extract response.
// A caller must supply a live source/view witness; URLs alone are not a witness.
import {scriptValue} from './script-data.mjs';
import {createHash,randomUUID} from 'node:crypto';

const nonempty=x=>typeof x==='string'&&x.length>0&&x.length<=512;
const witnessOK=w=>w&&['session','tab','document','view','revision'].every(k=>nonempty(w[k]));
const same=(a,b)=>['session','tab','document','view','revision'].every(k=>a[k]===b[k]);
const clone=x=>JSON.parse(JSON.stringify(x));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');

// Serialized into the selected main-frame document; no page mutations.
export function reading053WitnessRuntime(spec,domView=domReader()){
 try{
  const roots=document.querySelectorAll(spec.scope||'html');if(roots.length!==1)return null;
  const root=roots[0],matches=domView(root).querySelectorAll(spec.selector),rootMatches=domView(root).matches(spec.selector);
  if(matches.length+(rootMatches?1:0)!==1)return null;
  const node=rootMatches?root:matches[0];
  const value=f=>{
   if(f.kind==='attr'){const v=domView(node).getAttribute(f.attribute);return typeof v==='string'&&v.length>0&&v.length<=512?v:null;}
   let out='',n=node,visited=0;
   while(n){if(++visited>10000)return null;if(domView(n).nodeType===3){out+=domView(n).nodeValue||'';if(out.length>512)return null;}if(domView(n).firstChild){n=domView(n).firstChild;continue;}while(n&&n!==node&&!domView(n).nextSibling)n=domView(n).parentNode;if(n===node)break;n=domView(n)?.nextSibling;}
   return out||null;
  };
  const view=value(spec.view),revision=value(spec.revision);return view&&revision?{document:String(performance.timeOrigin),view,revision}:null;
 }catch{return null;}
}

/** readExtract returns the unmodified BrowserAccess.extract envelope. */
export function createReading053({readExtract,witness,now=Date.now,maxRules=64}={}) {
 if(typeof readExtract!=='function'||typeof witness!=='function'||typeof now!=='function')throw Error('readExtract and live witness functions required');
 if(!Number.isSafeInteger(maxRules)||maxRules<1||maxRules>256)throw Error('maxRules must be between 1 and 256');
 const rules=new Map(); let busy=false;
 const suspend=reason=>{for(const r of rules.values())if(r.state==='active'){r.state='suspended';r.reason=reason;}};
 const expire=()=>{for(const r of rules.values())if(r.state==='active'&&now()>=r.expiresAt){r.state='expired';r.reason='expired';}};
 const publicRule=r=>({id:r.id,purpose:r.purpose,caller:r.caller,key:r.key,protectedKeys:[...r.protectedKeys],createdAt:r.createdAt,expiresAt:r.expiresAt,state:r.state,reason:r.reason??null,suppressed:r.suppressed});
 async function collect() {
  expire(); let before,after,response;
  try {before=await witness(); if(!witnessOK(before)){suspend('view_unknown');return {response:await readExtract(),reason:'view_unknown'};} before={...before};
   response=await readExtract(); after=await witness(); expire();
  } catch(e){suspend('observation_failed');throw e;}
  if(!witnessOK(after)||!same(before,after)){suspend('view_changed_or_unknown');return {response,reason:'view_changed_or_unknown'};}
  for(const r of rules.values())if(r.state==='active'&&!same(r.witness,before)){r.state='suspended';r.reason='view_changed';}
  const item=response?.results?.[0]?.result;
  const complete=response?.results?.length===1&&response?.itemStatuses?.length===1&&response.itemStatuses[0].status==='completed'&&response.identity===response.identityAfter&&response.identity===before.document&&nonempty(response.identity)&&!response.coverage?.truncated&&!item?.coverage?.truncated&&item?.coverage?.exhausted===true&&!item?.error&&Array.isArray(item?.rows);
  if(!complete){suspend('extract_incomplete_or_unknown');return {response,reason:'extract_incomplete_or_unknown'};}
  const rows=item.rows, keys=new Set();
  for(const row of rows){if(!row||!nonempty(row._key)||typeof row.text!=='string'||row._key!==row.key||keys.has(row._key)){suspend('row_identity_unknown');return {response,reason:'row_identity_unknown'};}keys.add(row._key);}
  return {response,rows,witness:before};
 }
 async function exclusive(fn){if(busy)throw Error('Reading session already in use');busy=true;try{return await fn();}finally{busy=false;}}
 return {
  async add({key,protectedKeys,purpose,caller,ttlMs}={}) {return exclusive(async()=>{
   if(!nonempty(key)||!nonempty(purpose)||!nonempty(caller)||!Array.isArray(protectedKeys)||!protectedKeys.length||protectedKeys.length>500||protectedKeys.some(x=>!nonempty(x))||new Set(protectedKeys).size!==protectedKeys.length||protectedKeys.includes(key)||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>3600000)throw Error('Invalid rule; explicit protected keys and TTL up to one hour required');
   if(rules.size>=maxRules)throw Error('Reading rule limit reached; remove or reset rules');
   expire();for(const r of rules.values())if(r.state==='active'&&(r.protectedKeys.includes(key)||protectedKeys.includes(r.key)||r.key===key))throw Error('Conflicting suppression or protected row across rules');
   const c=await collect(); if(!c.rows)throw Error(`Cannot add rule: ${c.reason}`);
   const target=c.rows.find(x=>x._key===key), protectedRows=protectedKeys.map(k=>c.rows.find(x=>x._key===k));
   if(!target||protectedRows.some(x=>!x||!x.text)||protectedRows.some(x=>target.text.includes(x.text)||x.text.includes(target.text))||!target.text)throw Error('Target or protected content missing, empty or overlapping');
   const createdAt=now(),r={id:randomUUID(),key,protectedKeys:[...protectedKeys],purpose,caller,createdAt,expiresAt:createdAt+ttlMs,state:'active',witness:c.witness,documentIdentity:c.response.identity,baselineDigest:digest(target),suppressed:0};rules.set(r.id,r);return publicRule(r);
  });},
  async read({bypass=false}={}) {return exclusive(async()=>{
   if(typeof bypass!=='boolean')throw Error('Invalid bypass');const c=await collect();let response=c.response, suppressed=[];
   if(c.rows&&!bypass){const byKey=new Map(c.rows.map(x=>[x._key,x]));
    for(const r of rules.values()){if(r.state!=='active')continue;const target=byKey.get(r.key),protectedRows=r.protectedKeys.map(k=>byKey.get(k));
     if(c.response.identity!==r.documentIdentity||!target||digest(target)!==r.baselineDigest||protectedRows.some(x=>!x||!x.text||target.text.includes(x.text)||x.text.includes(target.text))){r.state='suspended';r.reason='content_changed_or_protection_uncertain';continue;}
     suppressed.push(r.key);r.suppressed++;
    }
    response=clone(response);response.results[0].result.rows=response.results[0].result.rows.filter(x=>!suppressed.includes(x._key));
    response.results[0].result.coverage.returned=response.results[0].result.rows.length;
   }
   return {response,reading053:{bypass,reason:c.reason??null,suppressedKeys:[...new Set(suppressed)],rules:[...rules.values()].map(publicRule),coverage:'Representation-only row filtering; existing extract coverage applies. Unloaded, virtualized, frames and shadow content remain unknown; caller defines and maintains protected content.'}};
  });},
  list(){expire();return [...rules.values()].map(publicRule);},
  remove(id){return rules.delete(id);},
  reset(){const count=rules.size;rules.clear();return count;}
 };
}

// Library integration only; caller provides an explicit selector and root-node
// field specifications for a unique, meaningful application view witness.
export const reading053Methods={
 readingSession(tabId,{recipe,viewWitness,limits={},maxRules=64}={}){
  if(!recipe||!viewWitness||typeof viewWitness.selector!=='string'||!viewWitness.selector.trim()||viewWitness.selector.length>512||(viewWitness.scope!=null&&(typeof viewWitness.scope!=='string'||!viewWitness.scope.trim()||viewWitness.scope.length>512))||!viewWitness.view||!viewWitness.revision)throw Error('Explicit extract recipe and view witness required');
  if(!limits||typeof limits!=='object'||Array.isArray(limits)||Object.keys(limits).some(k=>!['maxChars','maxBytes','maxVisited','maxMs','maxFieldChars'].includes(k)))throw Error('Invalid extraction limits');
  if(recipe.stableKey!=='key'||Object.keys(recipe.fields||{}).sort().join(',')!=='key,text'||recipe.fields.key?.kind!=='attr'||recipe.fields.key?.selector!=null||recipe.fields.text?.kind!=='text'||recipe.fields.text?.selector!=null)throw Error('Recipe requires root key attribute and whole-row text fields with stableKey key');
  const field=f=>{if(!f||!['attr','text'].includes(f.kind)||f.selector!=null||(f.kind==='attr'&&typeof f.attribute!=='string'))throw Error('Witness fields must read a root attribute or text');return {...f};};
  recipe=clone(recipe);limits=clone(limits);const view=field(viewWitness.view),revision=field(viewWitness.revision);
  const spec={scope:viewWitness.scope||null,selector:viewWitness.selector,view,revision};
  const source=this;
  return createReading053({maxRules,readExtract:()=>source.extract(tabId,{...recipe,...limits}),witness:async()=>{
   const lease=source.leases?.get(tabId),session=source.session,connection=lease?.connectionDocument;
   if(!lease||!nonempty(session)||!nonempty(connection)||typeof source.targetCode!=='function'||typeof source.run!=='function')return null;
   const body=`return target.evaluate(${withDOMReader(reading053WitnessRuntime,1)},${scriptValue(spec)});`;
   const observed=await source.run(await source.targetCode(tabId,body),{timeoutMs:10000});
   if(source.leases?.get(tabId)!==lease||source.session!==session||lease.connectionDocument!==connection||!nonempty(observed?.document)||!nonempty(observed?.view)||!nonempty(observed?.revision))return null;
   return {session:JSON.stringify([session,connection]),tab:String(tabId),document:observed.document,view:observed.view,revision:observed.revision};
  }});
 }
};
