import {withDOMReader} from './dom-native057.mjs';
import {checkReadOptions} from './read-contract.mjs';
import {advancedRead086Schemas} from './reading-input-schemas.mjs';
import {scriptValue} from './script-data.mjs';
import {randomUUID} from 'node:crypto';
import {subtreeRuntime,frameOwnersRuntime} from './subtree-runtime.mjs';
import {controlEvidenceRuntime} from './control-evidence090-runtime.mjs';
import {projectResourceURL,safeResourceURL} from './browser-inspection.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {scopedControlCapability100} from './scoped-control-capability100.mjs';

const integer=(v,d,min,max,name)=>{v??=d;if(!Number.isSafeInteger(v)||v<min||v>max)throw new Error('Invalid '+name);return v;};
// Recognize functions, not fragments inside a literal, escaped identifier
// or comment. Native parsing remains responsible for CSS validity.
export function excludedSelectorFunction(css){
 const escapeAt=i=>{
  const hex=/^[a-f\d]{1,6}/i.exec(css.slice(i+1));
  if(!hex)return [css[i+1]??'',i+2];
  const end=i+1+hex[0].length,n=parseInt(hex[0],16);
  return [String.fromCodePoint(n>0&&n<=0x10ffff?n:0xfffd),end+(css[end]==='\r'&&css[end+1]==='\n'?2:/[\t\r\n\f ]/.test(css[end]??'')?1:0)];
 };
 let quote=null;
 for(let i=0;i<css.length;){
  const c=css[i];
  if(c==='\\'){i=escapeAt(i)[1];continue;}
  if(quote){if(c===quote)quote=null;i++;continue;}
  if(c==="'"||c==='"'){quote=c;i++;continue;}
  if(css.startsWith('/*',i)){
   const end=css.indexOf('*/',i+2);
   if(end<0)break;
   i=end+2;continue;
  }
  i++;
  if(c!==':')continue;
  let name='';
  while(i<css.length){
   if(css[i]==='\\'){const [value,end]=escapeAt(i);name+=value;i=end;}
   else if(/[a-z-]/i.test(css[i]))name+=css[i++];
   else break;
  }
  if(/^has(?:-text)?$/i.test(name)&&/^\s*\(/.test(css.slice(i)))return true;
 }
 return false;
}
const selector=(v,name,optional=false)=>{if(optional&&v==null)return null;if(typeof v!=='string'||!v.trim()||v.length>512)throw fail('INVALID_SELECTOR','Invalid '+name);
 if(excludedSelectorFunction(v))throw fail('UNSUPPORTED_SELECTOR','Invalid '+name+': native CSS without :has or :has-text is required. Narrow the scope or use readPage.');
 return v;};
const fail=(code,message)=>Object.assign(new Error(message),{code});
const valueOf=r=>{if(r?.exceptionDetails||!Object.hasOwn(r?.result||{},'value'))throw fail('FRAME_EVALUATION_UNAVAILABLE','Requested frame evaluation failed; no main-frame fallback.');return r.result.value;};
const same=(a,b)=>a?.document===b?.document&&a?.url===b?.url;
const frameURL=f=>String(f.url??'')+String(f.urlFragment??'');
const frameKey=f=>JSON.stringify([f.id,f.parentId??null,f.loaderId??null,frameURL(f)]);
const frameIdentityExpression='({document:String(performance.timeOrigin),url:location.href})';
const limitations=['Only frames exposed by the currently claimed Chrome target are eligible. OOPIFs can be listed but require a successful isolated-world read; no separate-target attachment or universal OOPIF coverage.','Chrome/connection grants still apply. Other engines and private browser/extension UI are not qualified.'];

function limits(options={},operation) {
 const fields=Object.create(null);
 if(options.fields!=null){
  if(typeof options.fields!=='object'||Array.isArray(options.fields)||!Object.keys(options.fields).length||Object.keys(options.fields).length>24)throw new Error('Invalid fields');
  for(const [name,s] of Object.entries(options.fields)){
   if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name)||!s||typeof s!=='object')throw new Error('Invalid field');
   const kind=s.kind??'text';if(!['text','value','attr','href','datetime'].includes(kind))throw new Error('Invalid field kind');
   if(kind==='attr'&&(typeof s.attribute!=='string'||!/^[A-Za-z_:][A-Za-z0-9_.:-]{0,127}$/.test(s.attribute)))throw new Error('Invalid attribute');
   fields[name]={kind,selector:selector(s.selector,'field selector',true),attribute:kind==='attr'?s.attribute:null};
  }
 }
 const rowSelector=selector(options.rowSelector,'rowSelector',true);
 if(rowSelector&&!Object.keys(fields).length)throw new Error('rowSelector requires explicit fields');
 if(options.stableKey!=null&&!Object.hasOwn(fields,options.stableKey))throw new Error('stableKey must name a field');
 for(const key of ['includeOpenShadow','includeClosedShadow','includeFormFields','includeContext','includeAssociatedLabels','visibleOnly','includeVisualCandidates'])if(options[key]!==undefined&&typeof options[key]!=='boolean')throw new Error('Invalid '+key);
 const detail=operation==='controls'?options.detail:'source';
 if(detail!==undefined&&!['source','evidence'].includes(detail))throw new Error('Invalid control detail');
 const selectorPath=operation==='controls'?options.selectorPath:undefined;
 const region=options.viewportRegion;
 if(operation==='controls'&&[options.controlSelector,selectorPath,options.visibleOnly,options.includeVisualCandidates,region].some(value=>value!==undefined)&&detail!=='evidence')throw new Error('Control evidence options require evidence detail');
 if(region!==undefined&&(!region||typeof region!=='object'||Array.isArray(region)||Object.keys(region).length!==4||
   !['x','y','width','height'].every(key=>Object.hasOwn(region,key)&&Number.isFinite(region[key])&&
   region[key]>=(key==='x'||key==='y'?0:1)&&region[key]<=32768)))throw new Error('Invalid viewportRegion');
 if(selectorPath!==undefined&&(options.selector!==undefined||!Array.isArray(selectorPath)||!selectorPath.length||selectorPath.length>33||
  Array.from(selectorPath).some(part=>typeof part!=='string'||part.length>512||part.split(' > ').some(step=>!/^[a-zA-Z_][a-zA-Z0-9_-]{0,63}:nth-child\([1-9][0-9]{0,5}\)$/.test(step)))||
  selectorPath.reduce((sum,part)=>sum+part.length,0)>2048))throw new Error('Invalid selectorPath; supply a structural evidence path without selector');
 const evidence=detail==='evidence';
 if(options.scopeMode!==undefined&&(operation!=='controls'||!['unique','first','all'].includes(options.scopeMode)||
    options.selector===undefined||selectorPath||options.scopeMode==='all'&&options.includeClosedShadow))
  throw fail('INVALID_SCOPE_MODE','Use an explicit selector. all cannot include closed shadow roots. scopeMode is unique, first or all for controlCandidates only. For extractSubtree choose one scope.');
 return {...(operation==='controls'?{scopeMode:options.scopeMode??(selectorPath?'path':options.selector===undefined?'document':'unique')}:{}),selector:selectorPath?null:selector(options.selector??'body','selector'),rowSelector,fields,stableKey:options.stableKey??null,
  ...(evidence?{detail,controlSelector:selector(options.controlSelector,'controlSelector',true),visibleOnly:options.visibleOnly===true,
   includeVisualCandidates:options.includeVisualCandidates===true,...(region?{viewportRegion:{...region}}:{}),...(selectorPath?{selectorPath:[...selectorPath]}:{})}:{}),
  includeOpenShadow:options.includeOpenShadow!==false,includeClosedShadow:options.includeClosedShadow===true,includeFormFields:options.includeFormFields===true,includeContext:options.includeContext===true,includeAssociatedLabels:options.includeAssociatedLabels===true,
  maxFieldChars:integer(options.maxFieldChars,4096,1,200000,'maxFieldChars'),maxNodes:integer(options.maxNodes,10000,1,100000,'maxNodes'),maxChars:integer(options.maxChars,12000,1,200000,'maxChars'),
  maxBytes:integer(options.maxBytes,evidence?16384:65536,4096,262144,'maxBytes'),maxRows:integer(options.maxRows,evidence?12:50,1,500,'maxRows'),
  maxMs:integer(options.maxMs,1000,1,5000,'maxMs'),maxShadowDepth:integer(options.maxShadowDepth,8,0,32,'maxShadowDepth')};
}
function leaseOf(client,tabId){const lease=client.leases?.get(tabId);if(!lease||typeof lease.connectionDocument!=='string'||!client.session)throw fail('SOURCE_LEASE_REQUIRED','Explicit active claimed source lease required');return {lease,connection:lease.connectionDocument,session:client.session};}
function checkLease(client,tabId,source){if(client.leases.get(tabId)!==source.lease||source.lease.connectionDocument!==source.connection||client.session!==source.session)throw fail('SOURCE_CHANGED','Connection/session/tab lease changed during subtree read');}
function findFrame(tree,id){const stack=[tree];let count=0;while(stack.length){const n=stack.pop();if(++count>100000)throw fail('FRAME_TREE_LIMIT','Frame tree exceeds identity lookup safety bound');if(n?.frame?.id===id)return n.frame;for(const child of n?.childFrames||[])stack.push(child);}return null;}
async function begin(client,tabId,frameId){
 const source=leaseOf(client,tabId),main=await client.identity(tabId),tree=await client.cdp(tabId,'Page.getFrameTree');
 frameId??=tree.frameTree?.frame?.id;
 const frame=findFrame(tree.frameTree,frameId);if(!frame)throw fail('FRAME_OUTSIDE_TARGET','Requested frame is outside the current claimed target tree');
 checkLease(client,tabId,source);
 let executionContextId;
 try{({executionContextId}=await client.cdp(tabId,'Page.createIsolatedWorld',{frameId,worldName:'DevAiAye-subtree:'+client.session,grantUniveralAccess:false}));}
 catch{throw fail('FRAME_UNAVAILABLE','Requested frame isolated world unavailable (including possible OOPIF or permission limitation); no main-frame fallback.');}
 if(!Number.isSafeInteger(executionContextId))throw fail('FRAME_UNAVAILABLE','Requested frame isolated execution context unavailable');
 const identity=valueOf(await client.cdp(tabId,'Runtime.evaluate',{contextId:executionContextId,expression:frameIdentityExpression,returnByValue:true}));
 if(typeof identity?.document!=='string'||typeof identity?.url!=='string'||identity.url!==frameURL(frame))throw fail('FRAME_IDENTITY_UNAVAILABLE','Requested frame document identity unavailable or inconsistent with its tree');
 return {...source,main,frame,frameId,executionContextId,identity};
}
async function end(client,tabId,scope){
 const after=valueOf(await client.cdp(tabId,'Runtime.evaluate',{contextId:scope.executionContextId,expression:frameIdentityExpression,returnByValue:true}));
 const tree=await client.cdp(tabId,'Page.getFrameTree'),frame=findFrame(tree.frameTree,scope.frameId),main=await client.identity(tabId);
 checkLease(client,tabId,scope);
 if(!same(scope.identity,after)||!same(scope.main,main)||!frame||frameKey(scope.frame)!==frameKey(frame))throw fail('SOURCE_CHANGED','Frame, loader or document changed during subtree read; collected data discarded');
}
function publicSource(tabId,scope){return {session:scope.session,connectionDocument:scope.connection,tabId,frameId:scope.frameId,parentFrameId:scope.frame.parentId??null,loaderId:scope.frame.loaderId??null,document:scope.identity.document,...projectResourceURL(scope.identity.url)};}
async function frameOwnerInventory(client,tabId,mainId,options,exposedChildren){
 try{
  const scope=await begin(client,tabId,mainId),request={maxOwners:options.maxOwners,maxNodes:options.maxOwnerNodes,maxChars:12000,maxBytes:32768,maxMs:1000,includeGeometry:options.includeOwnerGeometry,expectedIdentity:scope.identity};
  const collected=valueOf(await client.cdp(tabId,'Runtime.evaluate',{contextId:scope.executionContextId,expression:`(${withDOMReader(frameOwnersRuntime,1)})(${scriptValue(request)})`,returnByValue:true,timeout:1000}));
  if(collected.identity!==scope.identity.document||collected.identityAfter!==scope.identity.document||!collected.urlStable||!collected.expectedIdentityMatched)throw fail('SOURCE_CHANGED','Main document changed during frame-owner inventory');
  await end(client,tabId,scope);
  const ownerCounts=new Map(),childCounts=new Map();
  for(const owner of collected.owners)if(owner.urlComplete&&owner.resolvedSrc)ownerCounts.set(owner.resolvedSrc,(ownerCounts.get(owner.resolvedSrc)||0)+1);
  for(const frame of exposedChildren)childCounts.set(frameURL(frame),(childCounts.get(frameURL(frame))||0)+1);
  const owners=collected.owners.map(owner=>{
   const ownerCount=ownerCounts.get(owner.resolvedSrc)||0,exposedCount=childCounts.get(owner.resolvedSrc)||0;
   const correspondence=!owner.urlComplete||!owner.resolvedSrc?'unresolved':ownerCount>1||exposedCount>1?'ambiguous':exposedCount===1?'url-correspondence':'owner-not-exposed-candidate';
   const {resolvedSrc,src,...metadata}=owner;
   return {...metadata,src:resolvedSrc?safeResourceURL(resolvedSrc).slice(0,1024):src?'invalid-or-incomplete-src':'',srcAttributePresent:src.length>0,correspondence,exposedDirectChildURLCount:exposedCount,...(correspondence==='owner-not-exposed-candidate'?{hint:'Frame owner exists but no exact direct-child URL is exposed; possible OOPIF omission, redirect, pending navigation or src change. No fallback/target attachment attempted.'}:{})};
  });
  const candidates=owners.filter(owner=>owner.correspondence==='owner-not-exposed-candidate');
  return {state:collected.coverage.truncated?'partial':'available',owners,ownerNotExposedCount:candidates.length,ownerNotExposedCandidates:candidates,ambiguousOwnerCount:owners.filter(owner=>owner.correspondence==='ambiguous').length,
   coverage:{...collected.coverage,returned:owners.length,comparison:'Exact current owner-src URL versus exposed direct-child frame URLs only; URL correspondence is not a verified owner/frame binding. Redirects, src changes and in-flight loads can also explain an unmatched owner.',countsAreObservedLowerBounds:collected.coverage.truncated}};
 }catch(e){if(e.code==='SOURCE_CHANGED')throw e;return {state:'unavailable',owners:[],ownerNotExposedCount:null,ownerNotExposedCandidates:[],ambiguousOwnerCount:null,error:e.code||'FRAME_OWNER_INVENTORY_UNAVAILABLE',coverage:{truncated:true,total:null,meaning:'Owner source read unavailable; empty owners do not establish the absence of child frame targets.'}};}
}
async function collect(client,tabId,options,operation){
 const req=limits(options,operation),scope=await begin(client,tabId,options.frameId),group='devaiaye-subtree-'+randomUUID();
 const results=[],closed={requested:req.includeClosedShadow,scope:'selected host only; nested closed roots are omitted',state:req.includeClosedShadow?'unavailable':'excluded',roots:0};
 let visited=0,chars=0,sourceMs=0,sourceBytes=0,returnedRows=0;
 // maxMs bounds execution in the page, separately from existing transport
 // deadlines. CLI round trips do not consume this source-inspection budget.
 const remaining=()=>({...req,expectedIdentity:scope.identity,maxRows:Math.max(0,req.maxRows-returnedRows),maxNodes:Math.max(0,req.maxNodes-visited),maxChars:Math.max(0,req.maxChars-chars),maxMs:Math.max(0,req.maxMs-sourceMs),maxBytes:Math.max(0,req.maxBytes-2048-sourceBytes),operation});
 const evaluate=async(expression,returnByValue=true)=>client.cdp(tabId,'Runtime.evaluate',{contextId:scope.executionContextId,expression,returnByValue,objectGroup:group,timeout:req.maxMs});
 const call=async(objectId,fn,args=[],returnByValue=true)=>client.cdp(tabId,'Runtime.callFunctionOn',{objectId,functionDeclaration:fn,arguments:args.map(value=>({value})),returnByValue,objectGroup:group});
 try{
  // Locate once under the source budget, then keep the actual selected node as
  // a short-lived remote object. A failed frame/selector never reads main DOM.
  const located=await evaluate(`(${withDOMReader(subtreeRuntime,3)})(${scriptValue({...remaining(),operation:'locate'})})`,false);
  if(located.exceptionDetails||!located.result?.objectId)throw fail('SUBTREE_UNAVAILABLE','Bounded subtree lookup unavailable');
  const wrapper=located.result.objectId,lookup=valueOf(await call(wrapper,'function(){return {scopeSelection:this.scopeSelection,visited:this.visited,chars:this.chars,shadowPath:this.shadowPath,elapsedMs:this.elapsedMs,reason:this.reason,error:this.error};}'));
  visited+=lookup.visited||0;chars+=lookup.chars||0;sourceMs+=lookup.elapsedMs||0;
  const selectedScope=req.selectorPath?{selectorPath:req.selectorPath}:{selector:req.selector};
  const evidenceDetail=req.detail==='evidence'?{detail:req.detail,controlSelector:req.controlSelector}:{};
  if(lookup.error||lookup.reason){await end(client,tabId,scope);return {kind:operation==='controls'?'control-candidates':'subtree-extraction',source:publicSource(tabId,scope),...(req.detail==='evidence'?{...selectedScope,...evidenceDetail}:{}),state:lookup.error==='selector_not_found'?'unavailable':'partial',error:lookup.error||lookup.reason,
   ...(lookup.error?{code:lookup.error.toUpperCase(),next:lookup.error==='scope_ambiguous'?'Narrow the selector or explicitly choose scopeMode first or all.':'Check native CSS grammar, selector scope and read budgets.'}:{}),subtrees:[],coverage:{tree:{openShadow:req.includeOpenShadow,closedShadowRequested:req.includeClosedShadow,selectorDialect:'bounded-css'},scopeSelection:lookup.scopeSelection,completeWithinCollectedRepresentation:false,maxRows:req.maxRows,returnedRows:0,visited,chars,truncated:true,endReason:lookup.reason||lookup.error,closedShadow:closed},limitations};}
  const selected=await call(wrapper,'function(){return this.root;}',[],false),objectId=selected.result?.objectId;
  if(selected.exceptionDetails||!objectId)throw fail('SUBTREE_UNAVAILABLE','Selected subtree object unavailable');
  const read=async(id,shadow)=>{
   const budget=remaining();if(budget.maxRows<1||budget.maxNodes<1||budget.maxChars<1||budget.maxMs<1||budget.maxBytes<1024)return false;
   const evidence=req.detail==='evidence'?',('+withDOMReader(controlEvidenceRuntime,1)+')':'';
   const part=valueOf(await call(id,`function(request){return (${withDOMReader(subtreeRuntime,3)})(request,this${evidence});}`,[budget]));
   if(part.identity!==scope.identity.document||part.identityAfter!==scope.identity.document||!part.urlStable||!part.expectedIdentityMatched)throw fail('SOURCE_CHANGED','Resolved subtree document differs from the requested frame');
   visited+=part.coverage.visited;chars+=part.coverage.chars;sourceMs+=part.coverage.elapsedMs||0;returnedRows+=(part.rows||part.controls||[]).length;
   const {identity,identityAfter,urlStable,expectedIdentityMatched,...data}=part,item={shadow,state:part.error?'unavailable':part.coverage.truncated?'partial':'available',...data};sourceBytes+=Buffer.byteLength(JSON.stringify(item));results.push(item);return !part.coverage.truncated;
  };
  await read(objectId,{type:'selected',hostPath:req.selectorPath??req.selector,ancestorShadowPath:lookup.shadowPath||[]});
  if(req.includeClosedShadow){
   try{
    // depth:0 never requests an unbounded pierced document. Only roots owned by
    // this already resolved host are eligible; backend IDs are not caller input.
    const {node}=await client.cdp(tabId,'DOM.describeNode',{objectId,depth:0,pierce:true});
    const roots=(node?.shadowRoots||[]).filter(n=>n.shadowRootType==='closed');
    closed.state='available';closed.roots=roots.length;
    for(const root of roots){
     if(roots.length>4||visited>=req.maxNodes||chars>=req.maxChars||sourceMs>=req.maxMs){closed.state='partial';break;}
     const resolved=await client.cdp(tabId,'DOM.resolveNode',{backendNodeId:root.backendNodeId,executionContextId:scope.executionContextId,objectGroup:group});
     if(!resolved.object?.objectId){closed.state='unavailable';break;}
     if(!await read(resolved.object.objectId,{type:'closed',hostPath:req.selectorPath??req.selector,ancestorShadowPath:lookup.shadowPath||[],backendNodeId:root.backendNodeId}))closed.state='partial';
    }
   }catch(e){if(e.code==='SOURCE_CHANGED')throw e;closed.state='unavailable';closed.reason='Closed-root inspection unavailable in this permitted frame/context';}
  }
  await end(client,tabId,scope);
  const truncated=results.some(r=>r.coverage.truncated)||visited>=req.maxNodes||chars>=req.maxChars||sourceMs>=req.maxMs||req.includeClosedShadow&&['partial','unavailable'].includes(closed.state);
  const out={kind:operation==='controls'?'control-candidates':'subtree-extraction',source:publicSource(tabId,scope),...selectedScope,...evidenceDetail,state:truncated?'partial':'available',subtrees:results,
   coverage:{tree:{openShadow:req.includeOpenShadow,closedShadowRequested:req.includeClosedShadow,selectorDialect:'bounded-css'},scopeSelection:req.scopeMode==='all'?results[0]?.coverage?.scopeSelection:lookup.scopeSelection,maxRows:req.maxRows,returnedRows,visited,chars,sourceMs,sourceBytes,truncated,closedShadow:closed,completeWithinCollectedRepresentation:!truncated,completeWithinSelectedSource:false,wholeDocumentComplete:false,atomic:false,omissions:['child-frame contents: collect each explicit frame separately','nested closed roots','unobserved virtual rows','rendered slot/composed-tree reconstruction']},limitations};
  // A final envelope cap is separate from each source-bounded subread. Never
  // transport an oversized aggregate and call it complete.
  while(Buffer.byteLength(JSON.stringify(out))>req.maxBytes&&out.subtrees.length){const omitted=out.subtrees.pop();out.coverage.returnedRows-=(omitted.rows||omitted.controls||[]).length;out.state='partial';out.coverage.truncated=true;out.coverage.completeWithinCollectedRepresentation=false;out.coverage.endReason='maxBytes';}
  return budgetHint(out,req.maxBytes,req);
 }finally{await client.cdp(tabId,'Runtime.releaseObjectGroup',{objectGroup:group}).catch(()=>{});}
}

async function collectScopedControls(client,tabId,options,binding){
 const req=limits(options,'controls'),guard=originalClaimGuard083(client,tabId);
 if(guard.connection!==binding)throw fail('SOURCE_CHANGED','Original claim does not match the scoped Playwright connection');
 if(options.frameId!==undefined||req.includeClosedShadow)throw scopedControlCapability100('controlCandidates');
 const scope=req.selectorPath?{selectorPath:req.selectorPath}:{selector:req.selector};
 const request={...req,operation:'controls',maxBytes:req.maxBytes-1536};
 const body=`return target.evaluate(request=>{
  const identity=()=>({document:String(performance.timeOrigin),url:location.href});
  const before=identity();
  const part=(${withDOMReader(subtreeRuntime,3)})(request,null,${withDOMReader(controlEvidenceRuntime,1)});
  return {before,after:identity(),part};
 },${scriptValue(request)});`;
 const code=await client.targetCode(tabId,body);
 guard.check();
 const read=await client.run(code,{admissionGuard:guard.check});
 guard.check();
 if(!same(read?.before,read?.after)||typeof read?.before?.document!=='string'||read.before.document.length>128||
    typeof read.before.url!=='string'||!read.part?.coverage)
  throw fail('SOURCE_CHANGED','Scoped page identity or evidence unavailable; no candidates returned');
 const {identity,identityAfter,urlStable,expectedIdentityMatched,...part}=read.part;
 const state=part.error==='selector_not_found'||part.error==='invalid_selector'?'unavailable':part.coverage.truncated?'partial':'available';
 const result={kind:'control-candidates',source:{session:guard.session,connectionDocument:binding,tabId,frameId:null,
  parentFrameId:null,loaderId:null,document:read.before.document,...projectResourceURL(read.before.url),provider:'playwright-extension-pages'},
  ...scope,...(req.detail==='evidence'?{detail:req.detail,controlSelector:req.controlSelector}:{}),state,
  ...(part.error?{error:part.error,code:part.error.toUpperCase(),next:part.error==='scope_ambiguous'?'Narrow the selector or explicitly choose scopeMode first or all.':'Check native CSS grammar, selector scope and read budgets.'}:{}),subtrees:Array.isArray(part.controls)?[{shadow:{type:'selected',hostPath:req.selectorPath??req.selector},state,...part}]:[],
  coverage:{tree:{openShadow:req.includeOpenShadow,closedShadowRequested:req.includeClosedShadow,selectorDialect:'bounded-css'},scopeSelection:part.coverage.scopeSelection,maxRows:req.maxRows,returnedRows:part.controls?.length??0,visited:part.coverage.visited,chars:part.coverage.chars,sourceMs:part.coverage.elapsedMs??null,truncated:part.coverage.truncated,
   ...(part.coverage.viewportRegion?{viewportRegion:part.coverage.viewportRegion}:{}),
   endReason:part.coverage.endReason,completeWithinCollectedRepresentation:state==='available',completeWithinSelectedSource:false,
   wholeDocumentComplete:false,atomic:false,closedShadow:{requested:false,state:'excluded'},omissions:['child-frame contents','closed shadow roots','unobserved virtual rows','composed slot reconstruction']},
  limitations:['Read-only DOM evidence from the main Playwright Page. No native frame identity, browser accessibility tree, or action references are established.']};
 if(Buffer.byteLength(JSON.stringify(result))>req.maxBytes){
  result.subtrees=[];result.coverage.returnedRows=0;result.state='partial';result.coverage.truncated=true;result.coverage.endReason='maxBytes';result.coverage.completeWithinCollectedRepresentation=false;
  if(Buffer.byteLength(JSON.stringify(result))>req.maxBytes){
   return {kind:'control-candidates',state:'partial',source:{tabId,document:read.before.document,provider:'playwright-extension-pages'},
    subtrees:[],coverage:{truncated:true,endReason:'maxBytes',completeWithinCollectedRepresentation:false,
     returnedRows:0,maxRows:req.maxRows,maxBytes:req.maxBytes,next:'Narrow the selected scope or raise maxBytes. Zero returned does not prove absence.',
     completeWithinSelectedSource:false,wholeDocumentComplete:false,omissions:['candidate and selector metadata exceeded the output budget']}};
  }
 }
 return budgetHint(result,req.maxBytes,req);
}
function budgetHint(result,limit,req){
 const c=result.coverage;
 const reason=c.endReason??result.subtrees?.find(s=>s.coverage?.truncated)?.coverage.endReason;
 if(c.truncated&&/^max(?:Bytes|Rows|Chars|Nodes|Ms|FieldChars)$/.test(reason)){
  const hint='Partial sample ('+reason+'). Narrow the selected scope or raise that limit. Zero returned does not prove absence.';
  // A hint must fit in the reserved envelope, even on a tight byte budget.
  c.next=hint;c.maxBytes=limit;
  if(Buffer.byteLength(JSON.stringify(result))>limit)delete c.maxBytes;
  if(Buffer.byteLength(JSON.stringify(result))>limit)delete c.next;
 }
 if(result.kind==='control-candidates'&&c.returnedRows===0&&result.state!=='unavailable'){
  const prior=c.next,options=[];
  if(!req.includeFormFields)options.push('includeFormFields:true');
  if(!req.includeOpenShadow)options.push('includeOpenShadow:true');
  if(options.length){
   c.next=(prior??'Zero returned does not prove absence.')+' For matching fields or open roots consider '+options.join(', ')+' in the same scope.';
   if(Buffer.byteLength(JSON.stringify(result))>limit){
    if(prior)c.next=prior;else delete c.next;
   }
  }
 }
 return result;
}

export const subtreeMethods={
 async inspectFrames(tabId,{maxFrames=32,maxDepth=8,probe=true,includeOwners=true,maxOwners=64,maxOwnerNodes=10000,includeOwnerGeometry=false}={}){
  integer(maxFrames,32,1,128,'maxFrames');integer(maxDepth,8,0,32,'maxDepth');integer(maxOwners,64,1,500,'maxOwners');integer(maxOwnerNodes,10000,1,100000,'maxOwnerNodes');if(typeof probe!=='boolean'||typeof includeOwners!=='boolean'||typeof includeOwnerGeometry!=='boolean')throw new Error('Invalid frame inventory option');
  const source=leaseOf(this,tabId),before=await this.identity(tabId),tree=await this.cdp(tabId,'Page.getFrameTree').catch(error=>{
   error.diagnostic??={kind:'provider-capability',scope:'frameset',reason:'frame-tree-unavailable',next:'If the original tab is still claimed, try browser.frameSummary with includeReadTargets:true, then browser.readFrame050 for an identified frame. Missing CDP evidence does not establish an empty document.'};
   throw error;
  }),frames=[],stack=[{node:tree.frameTree,depth:0}],seen=[];let truncated=false;
  while(stack.length){
   if(frames.length>=maxFrames){truncated=true;break;}
   const {node,depth}=stack.pop();if(!node?.frame)continue;
   const f=node.frame;seen.push(f);const item={frameId:f.id,parentFrameId:f.parentId??null,loaderId:f.loaderId??null,url:safeResourceURL(f.url),depth,capability:{state:'unverified',operation:'isolated subtree read'}};
   if(probe)try{const scope=await begin(this,tabId,f.id);await end(this,tabId,scope);item.document=scope.identity.document;item.capability.state='available';item.capability.evidence='Isolated-world identity read succeeded in this frame';}catch(e){if(e.code==='SOURCE_CHANGED')throw e;item.capability={state:'unavailable',code:e.code||'FRAME_UNAVAILABLE',meaning:'Current permitted target could not read this frame; no empty/main-frame substitute'};}
   frames.push(item);
   if(depth>=maxDepth){if(node.childFrames?.length)truncated=true;continue;}
   for(let i=(node.childFrames?.length||0)-1;i>=0;i--)stack.push({node:node.childFrames[i],depth:depth+1});
  }
  const ownerInventory=includeOwners?await frameOwnerInventory(this,tabId,tree.frameTree?.frame?.id,{maxOwners,maxOwnerNodes,includeOwnerGeometry},(tree.frameTree?.childFrames||[]).map(n=>n.frame).filter(Boolean)):{state:'excluded',owners:[],ownerNotExposedCount:null,ownerNotExposedCandidates:[],ambiguousOwnerCount:null};
  const latest=await this.cdp(tabId,'Page.getFrameTree'),after=await this.identity(tabId);checkLease(this,tabId,source);
  const ownerChildTreeChanged=includeOwners&&JSON.stringify((tree.frameTree?.childFrames||[]).map(n=>n.frame&&frameKey(n.frame)))!==JSON.stringify((latest.frameTree?.childFrames||[]).map(n=>n.frame&&frameKey(n.frame)));
  if(!same(before,after)||ownerChildTreeChanged||seen.some(f=>{const current=findFrame(latest.frameTree,f.id);return !current||frameKey(f)!==frameKey(current);}))throw fail('SOURCE_CHANGED','Frame/document tree changed during inventory');
  return {kind:'frame-inventory',source:{session:source.session,connectionDocument:source.connection,tabId,document:before.document,url:safeResourceURL(before.url)},frames,ownerInventory,coverage:{truncated,returned:frames.length,total:null,treeCollection:'CDP returns its target frame tree before local count/depth bounds; individual probes and main-document owner source reads are bounded',oopif:'conditional; no target/session attachment; main-document owner inventory can reveal candidates absent from this tree'},limitations};
 },
 async extractSubtree(tabId,options={}){checkReadOptions('extractSubtree',advancedRead086Schemas.extractSubtree,options);return collect(this,tabId,options,'extract');},
 async controlCandidates(tabId,options={}){
  checkReadOptions('controlCandidates',advancedRead086Schemas.controlCandidates,options);
  const binding=await this.pageProviderBinding092?.();
  return binding?collectScopedControls(this,tabId,options,binding):collect(this,tabId,options,'controls');
 }
};

/** Collect externally observed virtual row sets without changing live DOM.
 * read must perform the actual bounded source read. stop() always makes one
 * final read before closing, unless the source binding has already failed.
 * maxBatches caps regular read attempts, including rejected/failed batches,
 * and reserves one additional observation for this final read. A record
 * or byte limit can reject its data; coverage never claims dataset exhaustion.
 */
export function createVirtualRowCapture({read,keyField,sourceIdentity,maxBatches=100,maxRecords=10000,maxBytes=8*1024*1024}={}){
 if(typeof read!=='function'||typeof keyField!=='string'||!keyField||sourceIdentity==null)throw new Error('Virtual capture requires read, sourceIdentity and source keyField');
 integer(maxBatches,100,1,10000,'maxBatches');integer(maxRecords,10000,1,100000,'maxRecords');integer(maxBytes,8*1024*1024,1024,64*1024*1024,'maxBytes');
 const canonical=value=>{if(value===null||typeof value==='string'||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&Object.getPrototypeOf(value)===Object.prototype)return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';throw new Error('Finite JSON source data required');};
 const binding=canonical(sourceIdentity),rows=new Map(),batches=[],updates=[];let closed=false,busy=false,status='collecting',bindingFailed=false,stopped=false,finalRead='not-observed',regularReads=0,lastKeys=new Set(),lastDelta=null;
 const snapshot=()=>JSON.parse(canonical({kind:'virtual-row-capture',status,sourceIdentity:JSON.parse(binding),rows:[...rows.values()],batches,updates,coverage:{observedBatches:batches.length,records:rows.size,finalRead,exhausted:false,wholeDatasetComplete:false,basis:'Only observed source-keyed row sets; scroll count/text similarity never proves exhaustion'}}));
 const summary=()=>({kind:'virtual-row-capture-summary',status,sourceIdentity:JSON.parse(binding),lastBatch:lastDelta?{...lastDelta}:null,coverage:{observedBatches:batches.length,records:rows.size,finalRead,exhausted:false,wholeDatasetComplete:false,basis:'Only committed observed source-keyed row sets; removedFromDOM means absent from the latest observed row set, not deleted from the source.'}});
 async function observe(final=false,detail='full'){
  if(closed)throw new Error('Virtual capture is closed');if(busy)throw new Error('Virtual capture reads must be sequential');busy=true;
  try{
   if(bindingFailed)throw fail('SOURCE_CHANGED','Virtual row source identity already changed; no further source reads');
   if(!final&&regularReads>=maxBatches){status='limit';return detail==='summary'?summary():snapshot();}
   if(!final)regularReads++;
   const batch=await read({final});if(final)finalRead='observed';
   if(!batch||canonical(batch.sourceIdentity)!==binding){bindingFailed=true;status='source-changed';throw fail('SOURCE_CHANGED','Virtual row source identity changed; batch discarded');}
   if(batch.error||batch.coverage?.truncated||!Array.isArray(batch.rows))throw fail('VIRTUAL_BATCH_UNAVAILABLE','Virtual row read unavailable or incomplete; batch discarded');
   // Validate the whole batch before committing any record. Repeated keys in a
   // single observation are ambiguous; repeated keys across observations update.
   const keys=new Set(),next=new Map(rows),changes=[];let newUnique=0,updated=0,duplicates=0;
   for(const row of batch.rows){const key=row?.[keyField];if(!['string','number'].includes(typeof key)||key===''||typeof key==='number'&&!Number.isFinite(key))throw new Error('Missing stable source row key');const k=canonical(key);if(keys.has(k))throw new Error('Duplicate source key in observed row set');keys.add(k);const copy=JSON.parse(canonical(row));if(!next.has(k))newUnique++;else if(canonical(next.get(k))!==canonical(copy)){updated++;changes.push({key,before:next.get(k),after:copy});}else duplicates++;next.set(k,copy);}
   const entry={index:batches.length,final,keys:[...keys].map(k=>JSON.parse(k)),rowCount:batch.rows.length,...(batch.cursor!==undefined?{cursor:JSON.parse(canonical(batch.cursor))}:{})};
   if(next.size>maxRecords||Buffer.byteLength(canonical({rows:[...next.values()],batches:[...batches,entry],updates:[...updates,...changes]}))>maxBytes){status='limit';if(final)finalRead='rejected-limit';return detail==='summary'?summary():snapshot();}
   const removedFromDOM=[...lastKeys].filter(k=>!keys.has(k)).length;rows.clear();for(const pair of next)rows.set(...pair);batches.push(entry);updates.push(...changes);lastKeys=keys;lastDelta={index:entry.index,final,rowCount:batch.rows.length,newUnique,updated,duplicates,removedFromDOM,accumulated:rows.size};if(final)finalRead='committed';return detail==='summary'?summary():snapshot();
  }catch(e){if(!bindingFailed)status='error';if(final)finalRead='failed';throw e;}finally{busy=false;}
 }
 return {observe:(options={})=>{if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>k!=='detail')||options.detail!==undefined&&!['full','summary'].includes(options.detail))throw Error('Invalid virtual capture observe options');return observe(false,options.detail??'full');},snapshot,summary,async stop(){if(stopped)return snapshot();if(busy)throw new Error('Stop after the current source read completes');try{if(!bindingFailed)await observe(true);if(status==='collecting')status='stopped';}finally{closed=true;stopped=true;}return snapshot();}};
}
