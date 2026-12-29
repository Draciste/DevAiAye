import {documentSurface,surfaceSummary} from './document-surface.mjs';
import {checkReadOptions} from './read-contract.mjs';
import {projectResourceURL} from './browser-inspection.mjs';
import {prefixUTF16,requireCodePointText} from './utf16-slice.mjs';
import {scriptValue} from './script-data.mjs';
import {fieldRuntimeSource} from './field-runtime.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {controlBudgetRecovery,gridPageNextStep,gridReadRecovery,validateReadPageOptions} from './browser-workflow.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {audit078Schemas} from './audit078.mjs';
import {projectedReadSources} from './result-completeness086.mjs';
import {pageContentTrust108} from './page-safety108.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';

const natural=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const frameDocument=`()=>String(performance.timeOrigin)`;
const frameReadPath=`frame=>{const path=[];for(let child=frame,parent=child.parentFrame();parent;child=parent,parent=child.parentFrame()){const index=parent.childFrames().indexOf(child);if(index<0||index>1000||path.length===16)return null;path.unshift(index);}return path;}`;
const frameRegistry=`const registryKey=Symbol.for('DevAiAye.frame-read050');
 const registry=target.context()[registryKey]??=( {ids:new WeakMap(),next:1} );
 const issuedPaths=registry.issuedPaths??=new WeakMap();`;
const frameInputFailure=(instancePath,keyword='type',params={},schemaId='browser.readFrame050')=>
 schemaFailure082([{instancePath,keyword,params}],{schemaId});

// Runs in Playwright. ElementHandle.boundingBox() projects child-frame
// elements to the main viewport; child DOM rectangles stay frame-local.
async function panelGeometry(frame,top,node,selector){
 const failure=reason=>({state:'unavailable',reason});
 const usable=box=>box&&[box.x,box.y,box.width,box.height].every(Number.isFinite)&&box.width>0&&box.height>0;
 const bounds=await top.evaluate(()=>({x:0,y:0,width:innerWidth,height:innerHeight}));
 const box=await node.boundingBox();
 if(!usable(box)||!usable(bounds))return failure('panel-not-measurable');
 let left=Math.max(0,box.x),topEdge=Math.max(0,box.y),right=Math.min(bounds.width,box.x+box.width),bottom=Math.min(bounds.height,box.y+box.height);
 for(let current=frame,parent=current.parentFrame();parent;current=parent,parent=current.parentFrame()){
  const owner=await current.frameElement();
  try{
   const region=await owner.boundingBox();
   if(!usable(region))return failure('frame-owner-not-measurable');
   left=Math.max(left,region.x);topEdge=Math.max(topEdge,region.y);
   right=Math.min(right,region.x+region.width);bottom=Math.min(bottom,region.y+region.height);
  }finally{await owner.dispose();}
 }
 if(right-left<1||bottom-topEdge<1)return failure('panel-outside-bounded-viewport');
 if(right-left>15360||bottom-topEdge>15360)return failure('panel-exceeds-clip-limit');
 const current=await node.evaluate((el,css)=>{
  const matches=document.querySelectorAll(css);
  return el.isConnected&&matches.length===1&&matches[0]===el;
 },selector);
 const after=await node.boundingBox();
 if(!current||!usable(after)||['x','y','width','height'].some(key=>after[key]!==box[key]))return failure('panel-selection-or-layout-changed');
 return {state:'observed',coordinateSpace:'main-viewport-css',
  clip:{x:left,y:topEdge,width:right-left,height:bottom-topEdge},selector,
  limits:'Axis-aligned bounds intersect the viewport and frame-owner boxes. Occlusion, precise border clipping and later layout changes are unverified.'};
}

export async function runSelectedFrame(client,tabId,selected,request,collect,{verifyTop=false,viewportGeometry=false}={}){
 const targetField=verifyTop?'target':'frameTarget';
 const schemaId=verifyTop?'browser.readFrame050':'browser.diagnoseRoutes';
 if(selected===undefined)throw frameInputFailure('','required',{missingProperty:targetField},schemaId);
 if(!selected||Object.keys(selected).some(key=>!Object.hasOwn(frameReadTarget.properties,key))||selected.tabId!==tabId||
  !natural(selected.frameRef,Number.MAX_SAFE_INTEGER)||!selected.frameRef||!Array.isArray(selected.path)||!selected.path.length||
  selected.path.length>16||selected.path.some(i=>!natural(i,1000))||
  ![selected.document,selected.topDocument].every(x=>typeof x==='string'&&x.length>0&&x.length<=128))throw frameInputFailure('/'+targetField,'type',{},schemaId);
 const guard=originalClaimGuard083(client,tabId);
 const out=await runTargetRead(client,tabId,`
  ${frameRegistry}
  const expected=${scriptValue(selected)},request=${scriptValue(request)},pathOf=(${frameReadPath});
  const identify=${frameDocument},top=target.mainFrame(),topUrl=top.url();
  if(await top.evaluate(identify)!==expected.topDocument)return {state:'source-changed'};
  let frame=top;
  for(const index of expected.path){frame=frame?.childFrames()[index];if(!frame)break;}
  const requestedPath=JSON.stringify(expected.path);
  if(registry.ids.get(frame)!==expected.frameRef){
   frame=target.frames().slice(0,1000).find(candidate=>registry.ids.get(candidate)===expected.frameRef&&issuedPaths.get(candidate)?.get?.(expected.document)?.includes(requestedPath));
   if(!frame)return {state:'source-changed',reason:'issued-frame-reference-unavailable'};
  }
  const resolvedPath=pathOf(frame);
  if(!resolvedPath?.length||frame.isDetached())return {state:'source-changed'};
  const resolvedPathKey=JSON.stringify(resolvedPath);
  const originalUrl=frame.url();
  let geometryRoot=null;
  try{
   ${viewportGeometry?`geometryRoot=await frame.evaluateHandle(selector=>{
    try{const values=document.querySelectorAll(selector);return values.length===1?values[0]:null;}
    catch(error){if(error.name==='SyntaxError')return null;throw error;}
   },request.selector);`:''}
   const sample=await frame.evaluate(({request,expectedDocument,geometryRoot})=>{
    if(String(performance.timeOrigin)!==expectedDocument)return {state:'source-changed'};
    return (${collect})(request,geometryRoot);
   },{request,expectedDocument:expected.document,geometryRoot});
   ${viewportGeometry?`if(sample.state==='observed'){
    const node=geometryRoot?.asElement();
    sample.geometry=node&&sample.geometryEligible?await (${panelGeometry.toString()})(frame,top,node,request.selector):
     {state:'unavailable',reason:'panel-not-measurable'};
    delete sample.geometryEligible;
   }`:''}
   if(frame.isDetached()||frame.url()!==originalUrl||top.url()!==topUrl||JSON.stringify(pathOf(frame))!==resolvedPathKey||await top.evaluate(identify)!==expected.topDocument||await frame.evaluate(identify)!==expected.document)return {state:'source-changed'};
   if(resolvedPathKey!==requestedPath)sample.framePosition={state:'changed-before-read',basis:'same-provider-frame-and-document',path:resolvedPath};
   return ${verifyTop}?{sample,topIdentity:{url:topUrl.length<=8192?topUrl:null,document:expected.topDocument}}:sample;
  }catch(error){if(frame.isDetached()||frame.url()!==originalUrl||top.url()!==topUrl)return {state:'source-changed'};throw error;}
  finally{if(geometryRoot)await geometryRoot.dispose().catch(()=>{});}`,{admissionGuard:guard.check,timeoutMs:12000});
 guard.check();
 inspectData066(out,{maxBytes:262144,maxNodes:50000,phase:'output'});
 return out;
}

// targetCode preserves the existing claimed-tab/native mapping. Both document checks
// and the Playwright frame snapshot execute in the same target run.
export const frameSummaryMethods={
 async frameSummary(tabId,options={}){
  checkReadOptions('frameSummary',frameSummarySchemas.frameSummary,options);
  const {provider='playwright',includeReadTargets=false,maxFrames=includeReadTargets?16:200,ownerSelector,preview}=options;
  if(!['playwright','both'].includes(provider)||typeof includeReadTargets!=='boolean'||!natural(maxFrames,includeReadTargets?24:1000)||maxFrames===0)throw Error('Invalid frame summary options');
  if(ownerSelector!==undefined&&(provider!=='playwright'||typeof ownerSelector!=='string'||!ownerSelector.trim()||ownerSelector.length>4096))
   throw frameInputFailure('/ownerSelector','type',{},'browser.frameSummary');
  const code=`const before=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
   const ownerSelector=${scriptValue(ownerSelector??null)},all=target.frames();
   let scopedFrame=null,ownerState=null;
   if(ownerSelector){
    const locator=target.locator(ownerSelector),count=await locator.count();
    ownerState=count===0?'not-found':count!==1?'ambiguous':'unverified';
    if(count===1){
     const owner=await locator.elementHandle({timeout:2000});
     try{
      if(await owner.evaluate(el=>el.localName==='iframe'||el.localName==='frame')){
       const child=await owner.contentFrame();
       if(child&&!child.isDetached()&&await locator.count()===1&&await locator.evaluate((el,original)=>el===original,owner,{timeout:2000})){
        scopedFrame=child;ownerState='bound';
       }
      }else ownerState='not-frame';
     }finally{await owner.dispose().catch(()=>{});}
    }
   }
   const selected=ownerSelector?(scopedFrame?[scopedFrame]:[]):all.slice(0,${maxFrames}),index=new Map(selected.map((f,i)=>[f,i]));
   const clip=(${prefixUTF16.toString()});
   const frames=selected.map((f,i)=>{
    const name=String(f.name()||''), namePrefix=clip(name,128), url=String(f.url()||'');
    return {index:i,parentIndex:index.has(f.parentFrame())?index.get(f.parentFrame()):null,
     name:namePrefix.toWellFormed(),nameTruncated:namePrefix.length<name.length||!namePrefix.isWellFormed(),
     url:url.length<=8192?url.toWellFormed():null,transportUrlTruncated:url.length>8192,
     navigationState:url==='about:blank'||url===''?'blank-document-observed':'address-observed'};
   });
   if(${includeReadTargets}){
    ${frameRegistry}
    const preview=${Boolean(preview)};
    const pathOf=(${frameReadPath});
    await Promise.all(selected.map(async (frame,i)=>{
     try{const path=pathOf(frame);if(!path||!path.length)return;
      const url=frame.url();if(frames[i].url!==url)return;
      let timer,document;
      try{
       const observed=await Promise.race([frame.evaluate(${preview?`()=>{
        const surface=(${documentSurface.toString()})({limit:1400,ms:25});
        const title=typeof document.title==='string'?document.title:'';
        return {surface,title:title.slice(0,160).toWellFormed(),titleTruncated:title.length>160,document:String(performance.timeOrigin)};
       }`:frameDocument}),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1800);})]);
       document=preview?observed?.document??null:observed;
       if(preview&&document!==null)frames[i].previewObserved=observed;
      }finally{clearTimeout(timer);}
      if(document===null){frames[i].readTargetState='sample-budget-expired';return;}
      if(!frame.isDetached()&&frame.url()===url&&JSON.stringify(pathOf(frame))===JSON.stringify(path)){
       if(!registry.ids.has(frame))registry.ids.set(frame,registry.next++);
       const current=issuedPaths.get(frame),issued=typeof current?.get==='function'?current:new Map();
       const previous=issued.get(document)??[];
       const key=JSON.stringify(path);
       issued.clear();
       issued.set(document,[...previous.filter(value=>value!==key),key].slice(-8));
       issuedPaths.set(frame,issued);
       frames[i].readTarget={tabId:${tabId},frameRef:registry.ids.get(frame),path,document,topDocument:before.document};
       frames[i].readTargetState='issued';
      }
     }catch{frames[i].readTargetState='unavailable';}
    }));
   }
   const after=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
   return {before,after,total:all.length,frames,ownerState};`;
  const value=await runTargetRead(this,tabId,code,ownerSelector||includeReadTargets?{timeoutMs:8000}:undefined);
  if(!value?.before||!value.after||value.before.document!==value.after.document||value.before.url!==value.after.url)throw Error('Frame summary source document changed');
  const previews=(raw,frame,url)=>{
   if(!preview)return {};
   if(!raw?.document||raw.document!==frame.readTarget?.document||raw.document!==raw.surface?.document)
    return {preview:{state:'unavailable',reason:frame.parentIndex===null&&!ownerSelector?'unselected-or-top':'frame-unavailable-or-changed'}};
   const sample=surfaceSummary(raw.surface);
   if(!sample)return {preview:{state:'unavailable'}};
   let origin=null,pathMatch=null,roleHint=null;
   try{
    const parsed=new URL(url);
    if(['https:','http:'].includes(parsed.protocol)){
     origin=parsed.origin;
     if(preview.expectedPath)pathMatch=parsed.pathname===preview.expectedPath;
     if(/(?:^|\/)(?:donate|donation|contribute)(?:\/|$)/i.test(parsed.pathname))roleHint='donation-route';
    }
   }catch{}
   const title=raw.title;
   if(/\b(?:donation|donate|support us|darujte|contribuez)\b/iu.test(title))roleHint='donation-title';
   const titleMatch=preview.titleIncludes?(title.normalize('NFC').toLowerCase().includes(preview.titleIncludes.normalize('NFC').toLowerCase())?true:raw.titleTruncated?null:false):null;
   return {preview:{...sample,title,titleTruncated:raw.titleTruncated,origin,pathMatch,titleMatch,roleHint,
    next:'Verify the selected frame with readFrame050. A match, a large document or a single readable child cannot prove relevance.'}};
  };
  const frames=value.frames.map(({url,transportUrlTruncated,previewObserved,...frame})=>({...frame,...previews(previewObserved,frame,url),
   ...(transportUrlTruncated?{url:null,urlTruncated:true,urlState:'transport-limit'}:projectResourceURL(url))}));
  const out={kind:'frame-summary',provider:'playwright',identity:{...projectResourceURL(value.before.url),document:value.before.document},count:value.total,frames,truncated:value.total>frames.length,coverage:{maxFrames,returnedFrames:frames.length,scope:'Playwright page.frames() as seen in this claimed target at collection time.',limits:'Frame content, owner-element binding, permissions, sandbox, workers and universal out-of-process coverage are not established. Parent index is null for the main frame or a parent omitted by the limit. Names and URLs are bounded; URL paths may contain secrets.',requestsMade:0}};
  if(frames.some(frame=>frame.navigationState==='blank-document-observed'||frame.readTargetState==='sample-budget-expired'||frame.readTargetState==='unavailable'))
   out.next='A blank or unreadable child may still load. Reinspect the original tab and the exact frame owner before interpreting an empty result.';
  if(ownerSelector){
   out.selection={state:value.ownerState,scope:'one explicit top-page frame owner',readTargetIssued:frames.some(frame=>frame.readTarget)};
   out.coverage.scope='Explicit frame owner and its bound provider Page frame at collection time.';
   out.coverage.limits='Unselected frames are outside this result. A bound owner does not establish access to its child document.';
  }
  if(provider==='both'){
   const tree=await this.cdp(tabId,'Page.getResourceTree'),after=await this.identity(tabId);if(after.document!==value.before.document||after.url!==value.before.url)throw Error('Frame summary source document changed during provider comparison');
   if(!tree?.frameTree?.frame){out.provider='both';out.comparison={state:'unavailable',cdpFrameCount:null,cdpCountTruncated:null,countRelation:'unknown',meaning:'CDP frame tree was unavailable.'};return out;}
   let count=0;const stack=tree?.frameTree?[tree.frameTree]:[];while(stack.length&&count<10000){const n=stack.pop();if(!n?.frame)continue;count++;if(Array.isArray(n.childFrames))stack.push(...n.childFrames);}
   const limited=stack.length>0;out.provider='both';out.comparison={cdpFrameCount:count,cdpCountTruncated:limited,countRelation:limited?'unknown':count===value.total?'equal':'different',meaning:'Counts compare separate snapshots, not frame identities or equivalent coverage; target trees may differ and frames may change between observations.'};
  }
  return out;
 },
 async readFrame050(tabId,options={}){
  inspectData066(options,{maxBytes:8192,maxNodes:128,maxDepth:8,phase:'input'});
  if(!options||Object.keys(options).some(key=>!Object.hasOwn(frameSummarySchemas.readFrame050.properties,key)))throw Error('Invalid frame read options');
  const {target,maxNodes=3000,maxChars=8000,maxItems=50,viewportGeometry=false,...readOptions}=options;
  const {selector}=readOptions;
  if(typeof viewportGeometry!=='boolean')throw frameInputFailure('/viewportGeometry');
  if(viewportGeometry&&selector===undefined)throw frameInputFailure('','required',{missingProperty:'selector'});
  if(selector!==undefined)requireCodePointText(selector,'selector',1024);
  if(!natural(maxNodes,10000)||!maxNodes||!natural(maxChars,32000)||!maxChars||!natural(maxItems,200)||!maxItems)throw Error('Invalid frame read bounds');
  const {req}=validateReadPageOptions({...readOptions,maxNodes,maxChars,maxItems,urlMode:'path'});
  const captured=await runSelectedFrame(this,tabId,target,{...req,selector:selector??null},`(request,geometryRoot)=>{
    let root,matches;
    try{
     if(request.selector===null)root=document.body??document.documentElement;
     else{matches=document.querySelectorAll(request.selector);root=matches[0];}
    }
    catch(error){
     if(error.name==='SyntaxError')return {state:'unavailable',reason:'invalid-selector',next:'Correct the CSS selector and repeat with the same frame target.'};
     throw error;
    }
    const scopeChoice={selection:request.selector!==null?'explicit':root===document.body&&root?'body':'document-root',contentType:document.contentType};
    if(!root)return {state:'scope-not-found',scopeChoice,reason:request.selector===null?'no-document-root':'selector-no-match',matches:0};
    if(matches?.length>1)return {state:'scope-ambiguous',scopeChoice,reason:'selector-multiple-matches',matches:matches.length,next:'Narrow the CSS selector to one element in this same frame.'};
    if(${viewportGeometry}&&geometryRoot!==root)return {state:'unavailable',reason:'panel-selection-changed',scopeChoice};
    const read=(${fieldRuntimeSource})(request,root);
    const geometryEligible=${viewportGeometry}&&read.coverage?.endReason!=='scope-excluded'&&!['hidden','collapse'].includes(getComputedStyle(root).visibility);
    return read.error?{state:'unavailable',reason:read.error,scopeChoice}:{state:'observed',read,scopeChoice,...(${viewportGeometry}?{geometryEligible}:{})};
   }`,{verifyTop:true,viewportGeometry});
  const out=captured.sample??captured;
  const paging=controlBudgetRecovery(out.read?.coverage,'browser.readFrame050')??
   gridPageNextStep(out.read,req,{method:'browser.readFrame050',maxItems:200,maxChars:32000,maxNodes:10000});
  const result={kind:'frame-read050',...out,...(out.read?{read:{...out.read,contentTrust:pageContentTrust108(out.read.text)}}:{}),...(paging?{nextStep:paging}:{}),...(Object.hasOwn(gridReadRecovery,out.reason)?{next:gridReadRecovery[out.reason]}:{}),
   target,scope:'Read-only light DOM of the selected frame document. The frame reference belongs to the originating Playwright connection. Re-inventory after a source change.'};
  if(captured.topIdentity)projectedReadSources.set(result,[captured.topIdentity]);
  return result;
 }
};
export const frameReadTarget={type:'object',additionalProperties:false,required:['tabId','frameRef','path','document','topDocument'],properties:{tabId:{type:'integer',minimum:0},frameRef:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},path:{type:'array',minItems:1,maxItems:16,items:{type:'integer',minimum:0,maximum:1000}},document:{type:'string',minLength:1,maxLength:128},topDocument:{type:'string',minLength:1,maxLength:128}}};
const frameBound=maximum=>({type:'integer',minimum:1,maximum});
export const frameSummarySchemas={
 frameSummary:{type:'object',properties:{provider:{enum:['playwright','both']},maxFrames:frameBound(1000),preview:{type:'object',additionalProperties:false,description:'Opt-in bounded child titles and structure. Requires includeReadTargets. Compare a pathname without query or fragment.',properties:{expectedPath:{type:'string',pattern:'^/[^?#]*$',maxLength:2048},titleIncludes:{type:'string',minLength:1,maxLength:160}}},includeReadTargets:{type:'boolean'},ownerSelector:{type:'string',minLength:1,maxLength:4096,pattern:'\\S'}},allOf:[{if:{required:['preview']},then:{required:['includeReadTargets'],properties:{includeReadTargets:{const:true}}}},{if:{properties:{includeReadTargets:{const:true}},required:['includeReadTargets']},then:{properties:{maxFrames:frameBound(24)}}},{if:{required:['ownerSelector']},then:{properties:{provider:{const:'playwright'}}}}],additionalProperties:false},
 readFrame050:{type:'object',properties:{target:frameReadTarget,selector:{type:'string',minLength:1,maxLength:1024,pattern:'\\S'},viewportGeometry:{type:'boolean',description:'Measure one explicit CSS-selected panel for a screenshot in main-viewport CSS pixels.'},maxNodes:frameBound(10000),maxChars:frameBound(32000),maxItems:frameBound(200),gridStructure:{type:'boolean'},collectControls:{type:'boolean'},independentBudgets:{type:'boolean'},visibility:{enum:['dom','css-visible']},visualInventory:audit078Schemas.readPage.properties.visualInventory,visualTypes:audit078Schemas.readPage.properties.visualTypes,gridPage:audit078Schemas.readPage.properties.gridPage,widgetState:{type:'boolean'},textBlocks:audit078Schemas.readPage.properties.textBlocks,exclude:audit078Schemas.readPage.properties.exclude,relatedContext:audit078Schemas.readPage.properties.relatedContext,requireResolved:audit078Schemas.readPage.properties.requireResolved,compactWhitespace:audit078Schemas.readPage.properties.compactWhitespace},required:['target'],allOf:[{if:{properties:{viewportGeometry:{const:true}},required:['viewportGeometry']},then:{required:['selector']}}],additionalProperties:false}
};
