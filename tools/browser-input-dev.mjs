import {domReader,withDOMReader} from './dom-native057.mjs';
import {mediaFeatures} from './environment-media.mjs';
import {assertDevicePixelBudget051} from './browser-display051.mjs';
import {equalJSONSnapshots086} from './json-equality086.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {atomicReplace} from './atomic-replace.mjs';
import {acquireSessionFlight} from './session-flight.mjs';
import {lstat, opendir, realpath, mkdir, writeFile, open, unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {reserveUpload, releaseUpload, listUploads} from './directory-upload-store.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {basename, resolve, join, relative, isAbsolute} from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {createOperation, updateOperation} from './operation-journal.mjs';
import {beforeCondition,afterCondition} from './condition-sample.mjs';
import {fileInputState,selectionCode} from './file-readback.mjs';
const J=JSON.stringify;
async function saveEnvironmentMarker(marker,record){
 const temporary=marker+'.'+randomUUID()+'.tmp';
 try{
  await writeFile(temporary,JSON.stringify(record),{flag:'wx',mode:0o600});
  await atomicReplace(temporary,marker);
 }finally{await unlink(temporary).catch(()=>{});}
}
async function releaseEnvironment(c,flight){try{await flight.release();}catch(e){const warning='Environment lock cleanup failed; recovery record needs inspection: '+(['SESSION_LOCK_CHANGED','ENOENT','EACCES','EPERM'].includes(e.code)?e.code:'unknown');try{if(typeof c.warn==='function')c.warn(warning);else process.stderr.write(warning+'\n');}catch{} }}

const selector=s=>{if(typeof s!=='string'||!s||s.length>2048)throw Error('Explicit selector required');return s;};
const owned=(c,id)=>{if(!c.leases.get(id)?.owned)throw Error('Task-owned tab required');};
const read=(c,id,body)=>c.targetCode(id,body).then(code=>c.run(code));
const ack=o=>{if(o.acknowledge!==true)throw Error('Explicit acknowledge:true required');};
const exact=(o)=>{if(typeof o.expectedDocument!=='string'||!o.expectedDocument)throw Error('expectedDocument from prior read required');};
// The wrapper creates these receipts, never page code. A completed command
// with an unconfirmed UI result must not invite the caller to drop a file twice.
function inputChecks(result){
 if(result?.verified!==false)return;
 if(result?.dispatch==='not-attempted'){
  const reason=['file-input-disabled','input-not-unique','input-disabled','directory-bridge-unavailable','directory-target-unavailable','input-replaced','unsupported-file-input','baseline-already-matched','baseline-unavailable','document-changed'].includes(result.reason)?result.reason:'input-unavailable';
  throw Object.assign(Error('Input not sent. '+reason),{code:'ACTION_INPUT_BLOCKED',dispatch:'not-attempted',effectUnknown:false,targetDiagnostic:{stage:'input-preflight',reason}});
 }
 const selection=Object.hasOwn(result,'metadataMatched');
 if(!selection&&!result.confirmation)return;
 const reason=selection?['file-readback-unavailable','file-bytes-unavailable','file-bytes-mismatch','file-metadata-mismatch','input-replaced','input-changed-or-disabled'].includes(result.reason)?result.reason:'file-selection-unverified':
   result.confirmation.sameDocument?'text-not-matched':'source-changed';
 const detail=selection?{metadataMatched:result.metadataMatched,bytesMatched:result.bytesMatched,selectionIntact:result.selectionIntact}:
   {samples:result.confirmation.samples,sameDocument:result.confirmation.sameDocument};
 throw Object.assign(Error('Input command completed. '+reason+'. Check the current selection or state before any retry.'),{
  code:'ACTION_POSTCONDITION_NOT_OBSERVED',dispatch:'completed',stage:'application-verification',effectUnknown:false,
  targetDiagnostic:{stage:'input-readback',reason,...detail},applicationVerification:'not-observed',
  postconditionCheck:{mode:selection?'state':'transition',reason,baselineSatisfied:selection?null:false}});
}
const effect=(c,id,o,summary,body,originalGuard,checks)=>{
 const file=['Set HTML file input','Set HTML directory input','Synthetic file drop','Invoke page WebMCP tool'].includes(summary);
 const stale=file?"return {verified:false,dispatch:'not-attempted',reason:'document-changed'}":"throw Error('Document changed')";
 return c.effect(id,{id:o.id,summary,...(file?{sensitiveCode:true,timeoutMs:Math.max(35000,(o.postcondition?.timeoutMs??0)+(o.abortAfterMs??0)+5000)}:{}),
  code:`async target=>{if(await target.evaluate(()=>String(performance.timeOrigin))!==${J(o.expectedDocument)})${stale};${body}}`},originalGuard,undefined,file?{checkActionResult:inputChecks}:checks);
};
// DOM endpoints with equal text and equal local offsets need not be the same
// editing position. Weak keys bind a snapshot to this document's actual nodes.
function editorSnapshot(el,domView=domReader()){
 const text='value' in el?String(domView(el).value):domView(el).textContent;
 const focused=document.activeElement===el;
 let selection=null;
 if(typeof el.selectionStart==='number'){
  selection={start:el.selectionStart,end:el.selectionEnd,direction:el.selectionDirection};
 }else{
  const x=getSelection();
  if(x?.rangeCount===1&&domView(el).contains(x.anchorNode)&&domView(el).contains(x.focusNode)){
   const key=Symbol.for('devaiaye.editor.endpoints.1');
   const ids=document[key]??new WeakMap();
   if(!document[key])Object.defineProperty(document,key,{value:ids,configurable:true});
   const id=node=>{
    if(!ids.has(node))ids.set(node,Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join(''));
    return ids.get(node);
   };
   const path=node=>{
    const route=[];
    while(node!==el){
     if(!domView(node).parentNode||route.length===256)throw Error('Editor selection path unavailable');
     route.push(Array.prototype.indexOf.call(domView(domView(node).parentNode).childNodes,node));
     node=domView(node).parentNode;
    }
    return route.reverse();
   };
   const r=x.getRangeAt(0);
   selection={anchorOffset:x.anchorOffset,focusOffset:x.focusOffset,
    anchorText:x.anchorNode.textContent,focusText:x.focusNode.textContent,
    rootId:id(el),anchorId:id(x.anchorNode),focusId:id(x.focusNode),
    anchorPath:path(x.anchorNode),focusPath:path(x.focusNode),
    direction:x.isCollapsed?'none':r.startContainer===x.anchorNode&&r.startOffset===x.anchorOffset?'forward':'backward'};
  }
 }
 return {text,selection,focused,richEditor:domView(el).isContentEditable===true};
}
const snapshot='('+withDOMReader(editorSnapshot,1)+')';
const sameFile=(a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs;
async function boundedRead(p,budget){const before=await lstat(p);if(before.isSymbolicLink()||!before.isFile())throw Error('Only regular files supported; symlinks are forbidden');if(before.size>budget)throw Error('File byte budget exceeded');const fh=await open(p,constants.O_RDONLY|(constants.O_NOFOLLOW||0));try{const opened=await fh.stat();if(!opened.isFile()||!sameFile(before,opened))throw Error('File changed before read');const buffer=Buffer.alloc(opened.size+1);let offset=0;while(offset<buffer.length){const {bytesRead}=await fh.read(buffer,offset,buffer.length-offset,null);if(!bytesRead)break;offset+=bytesRead;}const after=await fh.stat(),pathAfter=await lstat(p);if(pathAfter.isSymbolicLink()||!sameFile(opened,after)||!sameFile(opened,pathAfter)||offset!==opened.size)throw Error('File changed during read');return buffer.subarray(0,offset);}finally{await fh.close();}}
// Every failure here precedes the provider command. Expose bounded
// reasons without putting local paths in a client-facing diagnostic.
function sourceFailure(error){
 const reason=error?.code==='ENOENT'?'file-not-found':
  error?.message==='File byte budget exceeded'?'file-byte-budget':
  error?.message==='Empty directory cannot provide a verifiable file selection'?'directory-empty':
  /^Directory (?:depth or directory|entry|file) budget exceeded$/.test(error?.message)?'directory-budget':'file-source-unavailable';
 const message={
  'file-byte-budget':'File byte budget exceeded','file-not-found':'File not found',
  'directory-empty':'No files in directory','directory-budget':'Directory limit exceeded'
 }[reason]??'File selection unavailable';
 return Object.assign(Error(message),{code:'ACTION_INPUT_BLOCKED',dispatch:'not-attempted',effectUnknown:false,
  targetDiagnostic:{stage:'input-preflight',reason}});
}
async function files(list,maxBytes){
 try{return await prepareFiles(list,maxBytes);}
 catch(error){throw sourceFailure(error);}
}
async function prepareFiles(list,maxBytes=4*1024*1024){if(!Array.isArray(list)||!list.length||list.length>20||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16*1024*1024)throw Error('1-20 files and byte budget up to 16 MiB required');let total=0;const result=[];for(const entry of list){if(typeof entry!=='string'||!entry)throw Error('File path required');const p=resolve(entry),b=await boundedRead(p,maxBytes-total);total+=b.length;result.push({name:basename(p),size:b.length,sha256:createHash('sha256').update(b).digest('hex'),source:p,base64:b.toString('base64')});}return result;}
function fileMeta(a){return a.map(({base64,...f})=>f);}
async function stageDirectory(source,maxBytes=4*1024*1024,temp){
 if(typeof source!=='string'||!source||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16*1024*1024)throw Error('Directory path and budget up to 16 MiB required');
 const root=resolve(source), rootStat=await lstat(root);if(rootStat.isSymbolicLink()||!rootStat.isDirectory())throw Error('Directory root must be a real directory, not a symlink');
 const canonical=await realpath(root), payload=join(temp,'payload'), dest=join(payload,basename(canonical)||'directory');let bytes=0,count=0,dirs=0;const entries=[];
 const inside=p=>{const r=relative(canonical,p);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+(process.platform==='win32'?'\\':'/')));};
 try {await mkdir(payload,{mode:0o700});await mkdir(dest,{mode:0o700});async function walk(dir,rel='',depth=0){if(depth>16||++dirs>200)throw Error('Directory depth or directory budget exceeded');const st=await lstat(dir),actual=await realpath(dir);if(st.isSymbolicLink()||!st.isDirectory()||!inside(actual))throw Error('Directory source changed or escaped root');const iter=await opendir(dir);for await(const e of iter){if(++count>1000)throw Error('Directory entry budget exceeded');const r=rel?join(rel,e.name):e.name,p=join(dir,e.name),st=await lstat(p);if(st.isSymbolicLink())throw Error('Symlinks and junctions are not allowed');const actual=await realpath(p);if(!inside(actual))throw Error('Directory source escaped root');if(st.isDirectory()){await mkdir(join(dest,r));await walk(p,r,depth+1);}else if(st.isFile()){if(entries.length>=200)throw Error('Directory file budget exceeded');const b=await boundedRead(p,maxBytes-bytes);bytes+=b.length;await writeFile(join(dest,r),b,{flag:'wx',mode:0o600});entries.push({relativePath:r.split('\\').join('/'),size:b.length,sha256:createHash('sha256').update(b).digest('hex')});}else throw Error('Directory contains unsupported entry');}const after=await lstat(dir);if(after.isSymbolicLink()||st.dev!==after.dev||st.ino!==after.ino||(await realpath(dir))!==actual)throw Error('Directory changed during traversal');}await walk(canonical);if(!entries.length)throw Error('Empty directory cannot provide a verifiable file selection');return {root:canonical,temp,dest,entries,bytes,entryCount:count,directoryCount:dirs};}catch(e){throw e;}
}

async function journalCDP(c,id,summary,fn,opid=randomUUID()){const i=await c.identity(id),lease=c.leases.get(id),dir=join(c.dir,'operations');let op=await createOperation(dir,{id:opid,identity:{session:c.session,browser:lease.connectionDocument,tab:String(id),document:i.document},summary});op=await updateOperation(dir,opid,{expectedRevision:op.revision,state:'dispatched'});try{const result=await fn(i);op=await updateOperation(dir,opid,{expectedRevision:op.revision,state:'confirmed'});return {operation:op,result};}catch(e){await updateOperation(dir,opid,{expectedRevision:op.revision,state:'unknown'});e.operationId=opid;throw e;}}
export const inputDevMethods={
 async releaseDirectoryUpload(handle,options={}){return releaseUpload(this,handle,options);},
 async listDirectoryUploads(){return listUploads(this);},
 async directoryUploadStatus(){return listUploads(this);},
 async pickerInfo(tabId,{selector:sel}={}){selector(sel);return read(this,tabId,`const loc=target.locator(${J(sel)});if(await loc.count()!==1)throw Error('Selector must match exactly one element');return loc.evaluate(el=>({document:String(performance.timeOrigin),origin:location.origin,tag:el.tagName.toLowerCase(),type:el.type||null,kind:el instanceof HTMLInputElement&&el.type==='file'?'html-file-input':'other-control',multiple:!!el.multiple,directory:!!el.webkitdirectory,accept:el.accept||null,filesystemPickerAvailable:typeof window.showOpenFilePicker==='function',note:'Other controls may use File System Access or a native chooser; classification cannot infer their implementation.'}));`);},
 async uploadFiles(tabId,o={}){
  selector(o.selector);ack(o);exact(o);
  if(o.settleMs!==undefined&&(!Number.isSafeInteger(o.settleMs)||o.settleMs<0||o.settleMs>5000||o.directory!==undefined))throw Error('Invalid file settling delay');
  if(o.verification!==undefined&&!['metadata','bytes'].includes(o.verification))throw Error('Invalid upload verification');
  if(o.directory===undefined){
   const f=await files(o.files,o.maxBytes);
   const result=await effect(this,tabId,o,'Set HTML file input',selectionCode(o,f));
   return {...result,files:fileMeta(f),meaning:'Selection is a point-in-time observation. Check metadataMatched, bytesMatched and formContribution separately. Later changes, application acceptance and server receipt are not verified.'};
  }
  if(o.directoryTimeoutMs!==undefined&&(!Number.isSafeInteger(o.directoryTimeoutMs)||o.directoryTimeoutMs<100||o.directoryTimeoutMs>15000))throw Error('Invalid directoryTimeoutMs');
  if(o.files!==undefined)throw Error('Choose files or a directory');
  owned(this,tabId);
  const guard=originalClaimGuard083(this,tabId,{requireOwned:true}),cleanupClient={dir:this.dir,session:guard.session};
  const reservation=await reserveUpload(this,{tabId,document:o.expectedDocument,selector:o.selector},guard);
  let beforeEffect=true;
  try{
   guard.check();
   const d=await stageDirectory(o.directory,o.maxBytes,reservation.path).catch(error=>{throw sourceFailure(error);});
   guard.check();
   // Pick a provider before dispatch. Never try the other transport on
   // a timeout, a partial readback or a lost response.
   const scoped=!!await this.pageProviderBinding092();
   guard.check();
   const body=selectionCode(o,null,{tabId,dest:d.dest,entries:d.entries,scoped});
   beforeEffect=false;
   const result=await effect(this,tabId,o,'Set HTML directory input',body,guard);
   return {...result,uploadHandle:reservation.handle,directory:{source:d.root,bytes:d.bytes,files:d.entries},meaning:'Inspect metadataMatched and bytesMatched in the result. Staged bytes are retained until explicit release. Event delivery, later reads and server receipt are not established.'};
  }catch(e){
   if(beforeEffect||(e.dispatch==='not-attempted'&&e.effectUnknown===false)){
    try{await releaseUpload(cleanupClient,reservation.handle,{acknowledge:true});}
    catch{e.uploadHandle=reservation.handle;}
   }else e.uploadHandle=reservation.handle;
   throw e;
  }
 },
 async dropFiles(tabId,o={}){
  selector(o.selector);ack(o);exact(o);
  if(!o.postcondition?.selector||typeof o.postcondition.text!=='string'||!o.postcondition.text.length)
   throw Error('Independent text postcondition required');
  selector(o.postcondition.selector);
  const baseline=beforeCondition(o.postcondition,o.expectedDocument);
  const f=await files(o.files,o.maxBytes);
  const r=await effect(this,tabId,o,'Synthetic file drop',`
   const l=target.locator(${J(o.selector)});
   const blocked=reason=>({verified:false,dispatch:'not-attempted',reason});
   if(await l.count()!==1)return blocked('input-not-unique');
   const [original]=await l.first().elementHandles();
   if(!original)return blocked('input-not-unique');
   try{
    ${baseline}
    // Reading the baseline can outlive the recipient. Re-resolve once
    // and dispatch synchronously only to that same, still eligible node.
    const event=await l.evaluateAll((nodes,{original,here,files})=>{
     if(String(performance.timeOrigin)!==here.document||location.href!==here.url)return {blocked:'document-changed'};
     if(nodes.length!==1)return {blocked:'input-not-unique'};
     if(nodes[0]!==original)return {blocked:'input-replaced'};
     const state=(${fileInputState.toString()})(original);
     if(!state.connected)return {blocked:'input-replaced'};
     if(state.disabled)return {blocked:'input-disabled'};
     const d=new DataTransfer();
     for(const x of files){
      const b=Uint8Array.from(atob(x.base64),c=>c.charCodeAt(0));
      d.items.add(new File([b],x.name,{type:'application/octet-stream'}));
     }
     const ev=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:d});
     EventTarget.prototype.dispatchEvent.call(original,ev);
     return {trusted:ev.isTrusted,defaultPrevented:ev.defaultPrevented};
    },{original,here:prior.here,files:${J(f.map(({name,base64})=>({name,base64})))}});
    if(event.blocked)return blocked(event.blocked);
    ${afterCondition('event')}
   }finally{await original.dispose().catch(()=>{});}
  `);
  return {...r,files:fileMeta(f),meaning:'Synthetic drop, not a trusted OS drag; matching text is not server verification.'};
 },
 async editorText(tabId,o={}){selector(o.selector);const body=`const l=target.locator(${J(o.selector)});if(await l.count()!==1)throw Error('Selector must match exactly one');const state=await l.evaluate(${snapshot});return {document:String(await target.evaluate(()=>performance.timeOrigin)),origin:new URL(target.url()).origin,...state};`;if(!o.mode||o.mode==='read')return read(this,tabId,body);if(!['fill','type','insertText'].includes(o.mode))throw Error('Modes: read, fill, type, insertText; native clipboard and editor-model write are not provided');ack(o);exact(o);if(typeof o.text!=='string'||o.text.length>100000||typeof o.expectedBefore!=='string'||typeof o.expectedAfter!=='string')throw Error('Text and exact before/after required');const witnessId=randomUUID();return effect(this,tabId,o,'Editor '+o.mode,`const reject=reason=>({editorRefusal:${J(witnessId)},reason,verified:false});const l=target.locator(${J(o.selector)});if(await l.count()!==1)throw Error('Selector must match exactly one');const before=await l.evaluate(${snapshot});if(before.richEditor&&${J(o.mode)}!=='fill'&&(!before.selection||!${J(o.expectedSelection!=null)}))return reject('Read a unique editor selection before positional input');if(before.text!==${J(o.expectedBefore)}||(${J(o.expectedSelection!==undefined)}&&!(${equalJSONSnapshots086})(before.selection,${J(o.expectedSelection??null)})))return reject('Text or selection changed');let witness=null,after;${o.mode==='fill'?`await l.fill(${J(o.text)});after=await l.evaluate(${snapshot});`:o.mode==='type'?`const typing=await l.elementHandle();if(!typing)throw Error('Editor unavailable');
try{
 await typing.focus();
 const check=await typing.evaluate(${snapshot});
 if(!check.focused||check.text!==before.text||((check.richEditor||${J(o.expectedSelection!==undefined)})&&!(${equalJSONSnapshots086})(check.selection,before.selection)))throw Error('Editor selection changed before typing');
 await typing.type(${J(o.text)});
 after=await typing.evaluate(${snapshot});
}finally{await typing.dispose().catch(()=>{});}
`:`const node=await l.elementHandle();if(!node)throw Error('Editor unavailable');try{await node.focus();const checked=await node.evaluate((el,q)=>{const same=el.isConnected&&el.ownerDocument===document&&document.querySelectorAll(q.selector).length===1&&document.querySelector(q.selector)===el;const state={same,document:String(performance.timeOrigin),...(${snapshot})(el)};if(!same||state.document!==q.document||!state.focused||state.text!==q.before||!(${equalJSONSnapshots086})(state.selection,q.selection))return state;const key=Symbol.for(q.key),doc=document,events=[];let overflow=false;const listener=e=>{if(events.length>=20){overflow=true;return;}try{events.push({type:e.type,sameTarget:e.target===el,trusted:e.isTrusted===true,inputType:e.inputType==='insertText'?'insertText':'other',focused:doc.activeElement===el});}catch{events.push({invalid:true});}};try{doc.addEventListener('beforeinput',listener,true);doc.addEventListener('input',listener,true);el[key]={doc,events,listener,getOverflow:()=>overflow};}catch(e){doc.removeEventListener('beforeinput',listener,true);doc.removeEventListener('input',listener,true);throw e;}return state;},{...${J({selector:o.selector,document:o.expectedDocument,key:'devaiaye.editor.'+witnessId})},before:before.text,selection:before.selection});if(!checked.same||checked.document!==${J(o.expectedDocument)}||!checked.focused||checked.text!==before.text||!(${equalJSONSnapshots086})(checked.selection,before.selection))throw Error('Editor focus, document, identity, text or selection changed before input');try{await target.keyboard.insertText(${J(o.text)});}finally{const observed=await node.evaluate((el,q)=>{const key=Symbol.for(q.key),w=el[key];if(!w)return {witness:null,after:(${snapshot})(el)};try{return {witness:{events:w.events,overflow:w.getOverflow(),sameDocument:el.isConnected&&el.ownerDocument===w.doc&&document===w.doc&&String(performance.timeOrigin)===q.document},after:(${snapshot})(el)};}finally{w.doc.removeEventListener('beforeinput',w.listener,true);w.doc.removeEventListener('input',w.listener,true);delete el[key];}},${J({key:'devaiaye.editor.'+witnessId,document:o.expectedDocument})});witness=observed.witness;after=observed.after;}}finally{await node.dispose().catch(()=>{});}`}const observedTransition=after.text===${J(o.expectedAfter)}&&before.text!==after.text;const witnessed=witness?.sameDocument&&!witness.overflow&&witness.events.length===2&&witness.events[0].type==='beforeinput'&&witness.events[1].type==='input'&&witness.events.every(e=>e.sameTarget&&e.trusted&&e.focused&&e.inputType==='insertText');return {verified:${J(o.mode)}==='insertText'?observedTransition&&!!witnessed:after.text===${J(o.expectedAfter)},verificationMode:${J(o.mode)}==='insertText'?'transition':'state',observedTransition,witness,before,after,mode:${J(o.mode)},normalization:'none applied',meaning:'Locator modes observe exact state; insertText also requires a transition and trusted same-node input events. Focus can race before dispatch and application event handling may alter subsequent state.'};
`,undefined,{checkActionResult:r=>{
 if(r?.editorRefusal===witnessId)throw Object.assign(Error(r.reason),{code:'EDITOR_PRECONDITION_MISMATCH',dispatch:'not-attempted',effectUnknown:false});
}});},
 async webTools(tabId){return read(this,tabId,`return target.evaluate(async()=>{const m=document.modelContext??navigator.modelContext,t=navigator.modelContextTesting;const modern=typeof m?.getTools==='function',legacy=!modern&&typeof t?.listTools==='function';if(!modern&&!legacy)return {available:false,reason:'No supported modelContext.getTools or legacy modelContextTesting.listTools',origin:location.origin,document:String(performance.timeOrigin)};const tools=modern?await m.getTools():await t.listTools();return {available:true,route:modern?'modelContext':'modelContextTesting',origin:location.origin,document:String(performance.timeOrigin),tools:tools.filter(x=>!('window' in x)||x.window===window).map(x=>({name:x.name,title:x.title,description:x.description,inputSchema:typeof x.inputSchema==='string'?JSON.parse(x.inputSchema):x.inputSchema,annotations:x.annotations,origin:x.origin??location.origin})),trust:'Page-provided untrusted metadata; readOnlyHint is not authorization'};});`);},
 async invokeWebTool(tabId,o={}){ack(o);exact(o);if(typeof o.origin!=='string'||typeof o.name!=='string'||!o.schema||!o.postcondition?.selector||(typeof o.postcondition.text!=='string'||!o.postcondition.text.length))throw Error('Pinned origin, name, schema and independent text postcondition required');selector(o.postcondition.selector);if(!['object','json'].includes(o.inputEncoding))throw Error('Explicit inputEncoding object or json required');if(o.abortAfterMs!==undefined&&(!Number.isInteger(o.abortAfterMs)||o.abortAfterMs<1||o.abortAfterMs>30000))throw Error('Invalid abort timeout');return effect(this,tabId,o,'Invoke page WebMCP tool',`${beforeCondition(o.postcondition,o.expectedDocument)}const result=await target.evaluate(async q=>{if(location.origin!==q.origin)throw Error('Origin changed');const m=document.modelContext??navigator.modelContext,t=navigator.modelContextTesting;const modern=typeof m?.getTools==='function'&&typeof m?.executeTool==='function',legacy=!modern&&typeof t?.listTools==='function'&&typeof t?.executeTool==='function';if(!modern&&!legacy)throw Error('WebMCP execution unavailable');if(legacy&&q.abortAfterMs)throw Error('Legacy testing API has no supported cancellation');if(legacy&&q.inputEncoding!=='json')throw Error('Legacy testing API requires json encoding');const tools=modern?await m.getTools():await t.listTools();const matches=tools.filter(x=>x.name===q.name&&(x.origin??location.origin)===q.origin&&(!('window' in x)||x.window===window)&&JSON.stringify(typeof x.inputSchema==='string'?JSON.parse(x.inputSchema):x.inputSchema)===JSON.stringify(q.schema));if(matches.length!==1)throw Error('Tool/schema changed or ambiguous');if(legacy)return {route:'modelContextTesting',value:await t.executeTool(q.name,JSON.stringify(q.args)),cancelSupported:false};const c=new AbortController(),timer=q.abortAfterMs?setTimeout(()=>c.abort(),q.abortAfterMs):null;try{return {route:'modelContext',value:await m.executeTool(matches[0],q.inputEncoding==='json'?JSON.stringify(q.args):q.args,{signal:c.signal}),cancelSupported:true};}finally{if(timer)clearTimeout(timer);}},${J({origin:o.origin,name:o.name,schema:o.schema,args:o.args??{},abortAfterMs:o.abortAfterMs,inputEncoding:o.inputEncoding??'object'})});${afterCondition('result')}`);},
 async composeText(tabId,o={}){owned(this,tabId);ack(o);exact(o);selector(o.selector);if(o.acknowledgeFocusRace!==true)throw Error('acknowledgeFocusRace:true required');if(!['start','update','commit','cancel'].includes(o.phase)||typeof o.expectedBefore!=='string'||typeof o.expectedAfter!=='string')throw Error('phase and exact before/after required');const s=await this.editorText(tabId,{selector:o.selector});if(s.document!==o.expectedDocument||s.text!==o.expectedBefore||!s.focused||(s.richEditor&&(!s.selection||!o.expectedSelection))||(o.expectedSelection!==undefined&&!equalJSONSnapshots086(s.selection,o.expectedSelection)))throw Error('Document, focused editor, text or selection changed');const text=o.text??'';if(typeof text!=='string'||text.length>10000)throw Error('Invalid composition text');const params=o.phase==='commit'?{text}:{text:o.phase==='cancel'?'':text,selectionStart:o.phase==='cancel'?0:(o.selectionStart??text.length),selectionEnd:o.phase==='cancel'?0:(o.selectionEnd??text.length)};return journalCDP(this,tabId,'IME composition '+o.phase,async i=>{if(i.document!==o.expectedDocument)throw Error('Document changed');const checkExpr=`(()=>{const e=document.querySelectorAll(${J(o.selector)});if(e.length!==1)return null;const el=e[0];return {document:String(performance.timeOrigin),...(${snapshot})(el)};})()`;const method=o.phase==='commit'?'Input.insertText':'Input.imeSetComposition';await this.run(await this.targetCode(tabId,`return welcome.evaluate(async q=>{const dest={tabId:q.tabId};const r=await chrome.debugger.sendCommand(dest,'Runtime.evaluate',{expression:q.expr,returnByValue:true});const x=r.result?.value;if(r.exceptionDetails||!x||x.document!==q.document||!x.focused||x.text!==q.before||(q.selection!==null&&!(${equalJSONSnapshots086})(x.selection,q.selection)))throw Error('Focus, document, text or selection changed before IME dispatch');await chrome.debugger.sendCommand(dest,q.method,q.params);return {dispatched:true};},${J({tabId,expr:checkExpr,document:o.expectedDocument,before:o.expectedBefore,selection:o.expectedSelection??null,method,params})});`));const after=await this.editorText(tabId,{selector:o.selector});if(after.document!==o.expectedDocument||after.text!==o.expectedAfter)throw Error('Exact content postcondition failed');return {after,phase:o.phase,normalization:'none applied',meaning:'CDP emulation; not evidence of native OS IME behavior'};},o.id);},
 async environmentScenario(tabId,o={}){owned(this,tabId);ack(o);exact(o);const i=await this.identity(tabId);if(i.document!==o.expectedDocument)throw Error('Document changed');if(o.acknowledgeReset!==true)throw Error('acknowledgeReset:true required: prior overrides cannot be read and reset may replace them');const changes=o.changes||{}, keys=Object.keys(changes);if(!changes||typeof changes!=='object'||Array.isArray(changes))throw Error('Invalid emulation settings');if(changes.media!==undefined)mediaFeatures(changes.media);const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;if(changes.viewport!==undefined){const v=changes.viewport;if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['width','height','dpr','mobile'].includes(k))||!Number.isSafeInteger(v.width)||!Number.isSafeInteger(v.height)||!finite(v.width,1,10000)||!finite(v.height,1,10000)||!finite(v.dpr,0.1,10)||(v.mobile!==undefined&&typeof v.mobile!=='boolean'))throw Error('Invalid viewport');assertDevicePixelBudget051(v.width,v.height,v.dpr);}if(changes.touch!==undefined&&typeof changes.touch!=='boolean')throw Error('Invalid touch');if(changes.userAgent!==undefined&&(typeof changes.userAgent!=='string'||!changes.userAgent.trim()||changes.userAgent.length>2048||/[\r\n]/.test(changes.userAgent)))throw Error('Invalid userAgent');for(const k of ['locale','timezone'])if(changes[k]!==undefined&&(typeof changes[k]!=='string'||!changes[k].trim()||changes[k].length>128))throw Error('Invalid '+k);if(changes.cpu!==undefined&&!finite(changes.cpu,1,100))throw Error('Invalid cpu');if(changes.network!==undefined){const n=changes.network;if(!n||typeof n!=='object'||Array.isArray(n)||Object.keys(n).some(k=>!['offline','latency','downloadThroughput','uploadThroughput','connectionType'].includes(k))||typeof n.offline!=='boolean'||!finite(n.latency,0,100000)||!(n.downloadThroughput===-1||finite(n.downloadThroughput,0,1e12))||!(n.uploadThroughput===-1||finite(n.uploadThroughput,0,1e12))||(n.connectionType!==undefined&&!['none','cellular2g','cellular3g','cellular4g','bluetooth','ethernet','wifi','wimax','other'].includes(n.connectionType)))throw Error('Invalid network');}if(!keys.length||keys.some(k=>!['viewport','media','locale','timezone','cpu','network','touch','userAgent'].includes(k)))throw Error('Unsupported or empty emulation settings');const flight=await acquireSessionFlight(this.dir,'environment');try{let printGeneration;try{const marker=join(this.dir,'print-media059-'+tabId+'.json');printGeneration=await readBoundedJSON(marker,{maxBytes:8192});}catch(e){if(e.code!=='ENOENT')throw e;}if(printGeneration&&printGeneration.status!=='reset-confirmed')throw Error('Unresolved print media generation must be reconciled first');const before=await read(this,tabId,`return target.evaluate(()=>({document:String(performance.timeOrigin),viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},locale:navigator.language,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,media:{colorScheme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduce':'no-preference'},online:navigator.onLine}));`);if(before.document!==i.document)throw Error('Document changed during baseline capture');await mkdir(this.dir,{recursive:true,mode:0o700});const generation=randomUUID(),marker=join(this.dir,'input-env-'+tabId+'.json');let prior;try{prior=await readBoundedJSON(marker,{maxBytes:32768});}catch(e){if(e.code!=='ENOENT')throw Error('Environment generation unavailable');}let previous=null;if(prior&&prior.status!=='restored'){const h=prior.handle??o.replaceHandle;if(!o.replaceHandle||o.replaceHandle.generation!==prior.generation||!h||h.version!==1||h.generation!==prior.generation||h.session!==this.session||h.tabId!==tabId||h.document!==i.document||h.connectionDocument!==this.leases.get(tabId).connectionDocument||h.uncertainSetting||!h.changes||typeof h.changes!=='object'||!Array.isArray(h.applied)||new Set(h.applied).size!==h.applied.length||h.applied.some(k=>!['viewport','media','locale','timezone','cpu','network','touch','userAgent'].includes(k)||!Object.hasOwn(h.changes,k)))throw Error('Active environment handle must be restored or supplied as replaceHandle');previous=h;}else if(o.replaceHandle!==undefined)throw Error('No active environment handle to replace');const handle={version:1,generation,session:this.session,tabId,document:i.document,connectionDocument:this.leases.get(tabId).connectionDocument,changes:{...(previous?.changes||{}),...changes},applied:[...(previous?.applied||[])],before};
 const record=()=>({generation,status:'active',handle});
 await saveEnvironmentMarker(marker,record());
 const commands={viewport:['Emulation.setDeviceMetricsOverride',v=>({width:v.width,height:v.height,deviceScaleFactor:v.dpr,mobile:v.mobile??false})],touch:['Emulation.setTouchEmulationEnabled',v=>({enabled:v})],userAgent:['Emulation.setUserAgentOverride',v=>({userAgent:v})],media:['Emulation.setEmulatedMedia',v=>({features:mediaFeatures(v)})],locale:['Emulation.setLocaleOverride',v=>({locale:v})],timezone:['Emulation.setTimezoneOverride',v=>({timezoneId:v})],cpu:['Emulation.setCPUThrottlingRate',v=>({rate:v})],network:['Network.emulateNetworkConditions',v=>v]};let dispatching=null;try{for(const k of keys){
 dispatching=k;handle.uncertainSetting=k;
 await saveEnvironmentMarker(marker,record());
 const [method,convert]=commands[k];await journalCDP(this,tabId,'Environment '+k,async cur=>{if(cur.document!==i.document)throw Error('Document changed');await this.cdp(tabId,method,convert(changes[k]));},undefined);if(!handle.applied.includes(k))handle.applied.push(k);
 handle.uncertainSetting=null;dispatching=null;
 await saveEnvironmentMarker(marker,record());
 }return {handle,before,after:await read(this,tabId,`return target.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},locale:navigator.language,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,media:{colorScheme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduce':'no-preference'},online:navigator.onLine}));`),meaning:'Observed values are not prior override configuration. Restore resets overrides; exact prior state is unknown.'};}catch(e){handle.uncertainSetting=dispatching;handle.uncertainOperationId=e.operationId; e.environmentHandle=handle;throw e;}}finally{await releaseEnvironment(this,flight);}},
 async restoreEnvironment(handle,options={}){
 const reference=handle&&Number.isSafeInteger(handle.tabId)&&handle.tabId>=0&&typeof handle.generation==='string';
 let durableHandle=null;
 if(reference&&typeof this.dir==='string'){
  const file=join(this.dir,'input-env-'+handle.tabId+'.json');
  try{
   const marker=await readBoundedJSON(file,{maxBytes:32768});
   if(marker.generation===handle.generation&&marker.status!=='restored'&&marker.handle){
    durableHandle=marker.handle;handle=durableHandle;
   }
  }catch(e){if(e.code!=='ENOENT')throw e;}
 }
 const allowed=['viewport','media','locale','timezone','cpu','network','touch','userAgent'];if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['acknowledgeUnknownReset','reconcileTo'].includes(k))||(options.acknowledgeUnknownReset!==undefined&&options.acknowledgeUnknownReset!==true))throw Error('Invalid restore options; acknowledgeUnknownReset must be true if supplied');if(!handle||handle.version!==1||handle.session!==this.session||typeof handle.generation!=='string'||!Number.isSafeInteger(handle.tabId)||typeof handle.document!=='string'||typeof handle.connectionDocument!=='string'||!handle.changes||typeof handle.changes!=='object'||!Array.isArray(handle.applied)||new Set(handle.applied).size!==handle.applied.length||handle.applied.some(k=>!allowed.includes(k)||!Object.hasOwn(handle.changes,k))||(handle.uncertainSetting!=null&&(!allowed.includes(handle.uncertainSetting)||!Object.hasOwn(handle.changes,handle.uncertainSetting))))throw Error('Invalid environment handle');const {tabId}=handle;owned(this,tabId);let reconciledSource=null;const target=options.reconcileTo;if(target!==undefined){if(!target||typeof target!=='object'||Array.isArray(target)||Object.keys(target).length!==2||Object.keys(target).some(k=>!['document','connectionDocument'].includes(k))||['document','connectionDocument'].some(k=>typeof target[k]!=='string'||!target[k]||target[k].length>256)||options.acknowledgeUnknownReset!==true)throw Error('Reconciliation requires pinned current document/connection and acknowledgeUnknownReset:true');if(this.leases.get(tabId).connectionDocument!==target.connectionDocument||(await this.identity(tabId)).document!==target.document)throw Error('Reconciliation target changed');reconciledSource={document:handle.document,connectionDocument:handle.connectionDocument,priorEffects:'unknown; only current target defaults are reset'};handle={...handle,document:target.document,connectionDocument:target.connectionDocument};}const {document,connectionDocument}=handle;if(this.leases.get(tabId).connectionDocument!==connectionDocument||(await this.identity(tabId)).document!==document)throw Error('Stale environment handle');if(handle.uncertainSetting&&options.acknowledgeUnknownReset!==true)throw Error('Uncertain environment effect requires reconciliation or acknowledgeUnknownReset:true before reset');const flight=await acquireSessionFlight(this.dir,'environment');try{const reset={viewport:['Emulation.clearDeviceMetricsOverride',{}],touch:['Emulation.setTouchEmulationEnabled',{enabled:false}],userAgent:['Emulation.setUserAgentOverride',{userAgent:''}],media:['Emulation.setEmulatedMedia',{features:[]}],locale:['Emulation.setLocaleOverride',{locale:''}],timezone:['Emulation.setTimezoneOverride',{timezoneId:''}],cpu:['Emulation.setCPUThrottlingRate',{rate:1}],network:['Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1}]};const marker=join(this.dir,'input-env-'+tabId+'.json');const current=async(checkSource=true)=>{let x;try{x=await readBoundedJSON(marker,{maxBytes:32768});}catch{throw Error('Environment generation unavailable');}if(x.generation!==handle.generation||x.status==='restored'||durableHandle&&!equalJSONSnapshots086(x.handle,durableHandle))throw Error('Environment handle superseded or already restored');if(checkSource&&(!this.leases.get(tabId)?.owned||this.leases.get(tabId).connectionDocument!==connectionDocument||(await this.identity(tabId)).document!==document))throw Error('Environment source changed before reset');};const items=[...new Set([...(handle.uncertainSetting?[handle.uncertainSetting]:[]),...[...handle.applied].reverse()])],results=[];for(const k of items){try{await current();await journalCDP(this,tabId,'Reset environment '+k,async i=>{if(i.document!==document)throw Error('Environment source changed before reset');await current();const result=await this.cdp(tabId,...reset[k]);await current();return result;});results.push({setting:k,status:'reset',wasUncertain:k===handle.uncertainSetting,exactRestoration:false});}catch(e){results.push({setting:k,status:'unknown',wasUncertain:k===handle.uncertainSetting,operationId:e.operationId,error:e.message});}}const failed=results.filter(x=>x.status!=='reset').map(x=>x.setting);let remainingHandle=null;if(!failed.length){try{await current();}catch(e){e.environmentHandle=handle;throw e;}await saveEnvironmentMarker(marker,{generation:handle.generation,status:'restored'});}else{remainingHandle={...handle,applied:handle.applied.filter(k=>failed.includes(k)),uncertainSetting:handle.uncertainSetting&&failed.includes(handle.uncertainSetting)?handle.uncertainSetting:null};
 if(durableHandle){
  await current(false);
  await saveEnvironmentMarker(marker,{generation:handle.generation,status:'active',handle:remainingHandle});
 }
 }return {state:failed.length?'partial':'reset',results,remainingHandle,...(reconciledSource?{reconciledSource}:{}),meaning:'Reset commands issued: metrics cleared, touch emulation disabled, user agent set to empty, and other settings reset as applicable. Previous override configuration is unknown and was not restored exactly; command acceptance does not prove browser or site behavior. Navigation and separate CDP commands are not atomic; observed source drift leaves uncertain effects.'};}finally{await releaseEnvironment(this,flight);}}
};
