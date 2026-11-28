import {open, realpath, rename, stat, unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {stringifyData066} from './data-boundary066.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {equalJSONSnapshots086} from './json-equality086.mjs';
import {OUTPUT_CONVENTIONS066} from './value-context066.mjs';
import {withLockRecovery} from './session-flight.mjs';

const budget={maxBytes:134217728,maxNodes:1000000,phase:'output'};
const inert=v=>JSON.parse(stringifyData066(v,budget));
const cursor=v=>Number.isSafeInteger(v)&&v>=0;
const pageId=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
const fail=(code,message,checkpoint)=>Object.assign(Error(message),{code,recovery:checkpoint});
const pageCursor=pending=>pending.page?.cursor??pending.handle?.cursor;
const alreadyAcknowledged=(handle,id,ackCursor)=>handle?.kind==='diagnostics'&&handle.cursor===ackCursor&&
 handle.lastAcknowledgedPage?.cursor===ackCursor&&handle.lastAcknowledgedPage.id===id;
const closeConfirmed=value=>value?.closed===true&&typeof value.reset==='boolean';
const terminalEmpty=page=>page?.closed===true&&page.entries?.length===0;
function validateHandle(handle,handlePath,mode='compact'){
 const closure=handle?.closure;
 if(!handle||handle.kind!=='diagnostics'||!Number.isSafeInteger(handle.tabId)||handle.tabId<0||!handle.watch||!Array.isArray(handle.sources)||
  !cursor(handle.cursor)||!['full','compact'].includes(mode)||closure!==undefined&&
  !(closure?.state==='closing'||closure?.state==='closed'&&closeConfirmed(closure)&&(closure.dropped===undefined||cursor(closure.dropped))))
  throw fail('DIAGNOSTICS_HANDLE_INVALID','Invalid diagnostics handle, cursor, mode or closure receipt.',handlePath);
}
function closeReceipt(handle,handlePath,closure,{replayed=false,persistence='saved'}={}){
 const observer=Object.fromEntries(['id','generation','connectionDocument'].filter(key=>handle.watch[key]!==undefined).map(key=>[key,handle.watch[key]]));
 return {kind:'diagnostics-close',state:closure.reset?'reset-unverified':'closed',tabId:handle.tabId,observer,handlePath,
  handlePersistence:persistence,closed:true,reset:closure.reset,dispatch:replayed||closure.reset?'not-attempted':'command-completed',...(replayed?{replayed:true}:{})};
}
function terminalDelivery(page,handle,source){
 return {...page,delivery:{state:page.reset?'reset-unverified':'closed',source,committedCursor:handle.cursor}};
}
function savedClosurePage(handle,handlePath,mode){
 if(handle.closure?.state==='closing')
  throw fail('DIAGNOSTICS_CLOSE_PENDING','Close is pending reconciliation. Repeat diagnostics close using this handle.',handlePath);
 if(handle.closure?.state==='closed'){
  const {state,...closure}=handle.closure;
  return {...terminalDelivery({...closure,entries:[],tabId:handle.tabId,sources:handle.sources,mode},handle,'saved-close'),
   diagnosticsReceipt:closeReceipt(handle,handlePath,closure,{replayed:true})};
 }
}

function matchesCheckpoint(pending,handle){
 const identity=({cursor,lastAcknowledgedPage,lastExportedPage,...rest})=>rest;
 return (pending?.version===1||pending?.version===2&&pageId(pending.pageId))&&cursor(pending.handle?.cursor)&&
  equalJSONSnapshots086(identity(pending.handle),identity(handle))&&
  [pending.handle.cursor,pageCursor(pending)].includes(handle.cursor);
}

async function saveStdoutCheckpoint(checkpoint,pending,replace){
 const destination=replace?checkpoint+'.'+randomUUID()+'.tmp':checkpoint;
 const data=stringifyData066(pending,budget);
 const file=await open(destination,'wx',0o600);
 try{
  try{await file.writeFile(data);}finally{await file.close();}
  if(replace)await rename(destination,checkpoint);
 }finally{if(replace)await unlink(destination).catch(()=>{});}
}

async function cleanupCheckpoint(checkpoint,remove=unlink){
 try{await remove(checkpoint);}
 catch(e){if(e.code!=='ENOENT')return {state:'removal-unconfirmed',path:checkpoint,code:e.code??'DIAGNOSTICS_CHECKPOINT_UNLINK_FAILED'};}
 return {state:'removed'};
}

function committedFileExport(pending,handle){
 const saved=handle.lastExportedPage;
 return pending.version===2&&saved?.id===pending.pageId&&
  saved.cursor===handle.cursor&&saved.cursor===pageCursor(pending)&&saved.mode===pending.mode&&
  typeof saved.output==='string'&&saved.output.length>0?saved:null;
}

async function recoverFileExport(saved,checkpoint,remove){
 return {kind:'diagnostics-export',state:'already-exported',output:saved.output,checkpoint,pageId:saved.id,
  cursor:saved.cursor,cursorPersistence:'saved',replayed:true,checkpointCleanup:await cleanupCheckpoint(checkpoint,remove),
  meaning:'The saved handle records the earlier file export. This call did not read the observer or write another artifact.'};
}

// Called with the handle lock, only after an exclusive output reservation collided.
export async function recoverCollidingDiagnosticsOutput(handle,handlePath,outputPath){
 if(handle?.kind!=='diagnostics'||handle.lastExportedPage?.output!==outputPath)return null;
 const checkpoint=handlePath+'.diagnostics-pending.json';
 let pending;
 try{pending=await readBoundedJSON(checkpoint,{maxBytes:budget.maxBytes,maxNodes:budget.maxNodes});}
 catch(e){
  if(e.code==='ENOENT')return null;
  throw fail('DIAGNOSTICS_CHECKPOINT_INCOMPLETE','Pending diagnostics page is unreadable; inspect it before reading.',checkpoint);
 }
 if(!matchesCheckpoint(pending,handle))return null;
 const saved=committedFileExport(pending,handle);
 if(!saved)return null;
 validatePage(pending.page,pending.handle,pending.mode,checkpoint);
 return recoverFileExport(saved,checkpoint);
}

// The CLI session lock cannot coordinate access to the same handle from callers
// using different session directories. Reload under the handle lock before
// reading, advancing the cursor, deleting a checkpoint or closing the observer.
export async function withDiagnosticsHandle(handlePath,work){
 const resolved=await realpath(handlePath);
 const checkpoint=resolved+'.diagnostics-pending.json';
 try{
  return await withLockRecovery(checkpoint,async()=>work(await readBoundedJSON(resolved),resolved),{preserveOutcome:true});
 }catch(e){
  if(e.code==='RECOVERY_BUSY')throw fail('DIAGNOSTICS_HANDLE_BUSY','Diagnostics handle update already in progress or interrupted. Retry after the active caller finishes. Inspect the marker and saved checkpoint if it persists.',checkpoint+'.recovery');
  throw e;
 }
}

// Called with the handle lock. Persist intent before dispatch so an interrupted
// close is reconciled on the original observer, and reads never issue a new ACK.
export async function closeDiagnosticsHandle({client,handle,handlePath,persist}){
 validateHandle(handle,handlePath);
 if(handle.closure?.state==='closed'){
  const {state,...closure}=handle.closure;
  return {...closure,diagnosticsReceipt:closeReceipt(handle,handlePath,closure,{replayed:true})};
 }
 const checkpoint=handlePath+'.diagnostics-pending.json';
 try{await stat(checkpoint);throw fail('DIAGNOSTICS_CHECKPOINT_PENDING','Recover the pending diagnostics page before closing the observer.',checkpoint);}
 catch(e){if(e.code!=='ENOENT')throw e;}
 if(handle.closure?.state!=='closing'){
  try{await persist(handlePath,{...handle,closure:{state:'closing'}});}
  catch(e){throw Object.assign(e,{dispatch:'not-attempted',effectUnknown:false,failurePhase:'diagnostics-close-intent-persistence'});}
 }
 const recovery='Inspect the same diagnostics handle and reconcile the original close.';
 let result;
 try{result=await client.closeDiagnostics(handle);}
 catch(e){e.recovery=recovery;throw e;}
 if(!closeConfirmed(result))throw Object.assign(fail('DIAGNOSTICS_CLOSE_UNCONFIRMED','Provider did not confirm closure or report a reset.',recovery),
  {dispatch:'attempted-effect-unknown',effectUnknown:true});
 const closure={state:'closed',closed:true,reset:result.reset,...(cursor(result.dropped)?{dropped:result.dropped}:{})};
 try{await persist(handlePath,{...handle,closure});}
 catch(e){throw Object.assign(e,{diagnosticsReceipt:closeReceipt(handle,handlePath,closure,{persistence:'unconfirmed'}),
  dispatch:closure.reset?'not-attempted':'command-completed',effectUnknown:closure.reset,
  failurePhase:'diagnostics-close-receipt-persistence',recovery});}
 return {...result,diagnosticsReceipt:closeReceipt(handle,handlePath,closure)};
}

function validatePage(page,handle,mode,checkpoint){
 const resetWithoutCursor=page?.reset===true&&page.closed===true&&page.cursor===undefined&&Array.isArray(page.entries)&&page.entries.length===0;
 if(!page||typeof page!=='object'||Array.isArray(page)||!Array.isArray(page.entries)||page.tabId!==handle.tabId||page.mode!==mode||!equalJSONSnapshots086(page.sources,handle.sources)||(!resetWithoutCursor&&(!cursor(page.cursor)||page.cursor<handle.cursor)))
  throw fail('DIAGNOSTICS_PAGE_INVALID','Diagnostics page or cursor is invalid; inspect retained checkpoint before proceeding.',checkpoint);
}

// Keep the page until explicit consumer acknowledgement. A successful OS write
// does not establish that the reader consumed or processed it.
export async function readDiagnosticsToStdout({client,handle,handlePath,mode,stdoutBudget,measure,removeCheckpoint=unlink}){
 handle=inert(handle);
 validateHandle(handle,handlePath,mode);
 const closed=savedClosurePage(handle,handlePath,mode);if(closed)return closed;
 const checkpoint=handlePath+'.diagnostics-pending.json';let pending;
 try{pending=await readBoundedJSON(checkpoint,{maxBytes:134217728,maxNodes:1000000});}catch(e){if(e.code!=='ENOENT')throw fail('DIAGNOSTICS_CHECKPOINT_INCOMPLETE','Pending diagnostics page is unreadable; inspect it before reading.',checkpoint);}
 if(pending!==undefined){
  if(!matchesCheckpoint(pending,handle))throw fail('DIAGNOSTICS_CHECKPOINT_MISMATCH','Pending diagnostics page does not match this handle.',checkpoint);
  const exported=committedFileExport(pending,handle);
  if(exported){
   validatePage(pending.page,pending.handle,pending.mode,checkpoint);
   return recoverFileExport(exported,checkpoint,removeCheckpoint);
  }
  if(pending.mode!==mode)throw fail('DIAGNOSTICS_CHECKPOINT_MISMATCH','Pending diagnostics page does not match this mode.',checkpoint);
 }
 const received=pending?pending.page:await client.readDiagnostics(handle,{after:handle.cursor,mode});
 const id=pending?.version===2?pending.pageId:randomUUID();
 const originalHandle=pending?.handle??handle;
 const acknowledged=pending?.version===2&&alreadyAcknowledged(handle,id,pageCursor(pending));
 let page,result;
 try{
  page=inert(received);validatePage(page,originalHandle,mode,checkpoint);
  if(terminalEmpty(page)){
   const terminal=terminalDelivery(page,handle,pending?'legacy-terminal-checkpoint':'provider');
   if(pending)terminal.delivery.checkpointCleanup=await cleanupCheckpoint(checkpoint,removeCheckpoint);
   return terminal;
  }
  const delivery={state:acknowledged?'acknowledged':'pending-ack',pageId:id,cursor:page.cursor??originalHandle.cursor,checkpoint,
   ...(acknowledged?{checkpointCleanup:{state:'pending',path:checkpoint}}:{}),
   meaning:acknowledged
    ?'The saved handle already acknowledges this page. Repeat diagnostics ack for this exact page ID and cursor to finish checkpoint cleanup.'
    :'Use this pageId and cursor to acknowledge this specific page after receipt.'};
  result={...page,...(measure?{executionMetrics:client.metrics()}:{}),delivery};
  stringifyData066({ok:true,result,valueConventions:OUTPUT_CONVENTIONS066},{maxBytes:stdoutBudget,maxNodes:1000000,phase:'output'});
 }catch(e){
  e.recovery=acknowledged
   ?'The acknowledgement is already saved. Inspect the saved handle and retained checkpoint before another read.'
   :'Saved diagnostics cursor was not advanced; retained observer events may be read again while still available.';
  throw e;
 }
 if(pending?.version!==2)await saveStdoutCheckpoint(checkpoint,{version:2,pageId:id,mode,handle:originalHandle,page},!!pending);
 return result;
}

export async function acknowledgeDiagnosticsStdout({handle,handlePath,ackCursor,ackPageId,persist}){
 handle=inert(handle);
 const checkpoint=handlePath+'.diagnostics-pending.json';
 const receipt={kind:'diagnostics-acknowledgement',state:'acknowledged',pageId:ackPageId,cursor:ackCursor,cursorPersistence:'saved',handlePath,checkpoint,
  meaning:'Caller acknowledged receipt; processing or durable downstream effects are not independently verified.'};
 let pending;
 try{pending=await readBoundedJSON(checkpoint,{maxBytes:134217728,maxNodes:1000000});}
 catch(e){
  if(e.code!=='ENOENT')throw fail('DIAGNOSTICS_CHECKPOINT_INCOMPLETE','Pending diagnostics page is unreadable; inspect it before acknowledging receipt.',checkpoint);
  if(cursor(ackCursor)&&pageId(ackPageId)&&alreadyAcknowledged(handle,ackPageId,ackCursor))
   return {...receipt,state:'already-acknowledged',replayed:true,checkpointCleanup:{state:'removed'}};
  throw fail('DIAGNOSTICS_CHECKPOINT_MISSING','No pending diagnostics page matches this acknowledgement. Run diagnostics read with this handle to obtain the next page ID and cursor.',checkpoint);
 }
 if(cursor(ackCursor)&&pageId(ackPageId)&&alreadyAcknowledged(handle,ackPageId,ackCursor)&&pending?.pageId!==ackPageId)
  return {...receipt,state:'already-acknowledged',replayed:true,checkpointCleanup:{state:'preserved-next-page',path:checkpoint}};
 if(!cursor(ackCursor)||!pageId(ackPageId)||pending?.version!==2||!matchesCheckpoint(pending,handle)||pageCursor(pending)!==ackCursor||pending.pageId!==ackPageId)
  throw fail('DIAGNOSTICS_ACK_MISMATCH','Exact pending page ID and cursor required. Read the pending page to obtain its current identity before acknowledging receipt.',checkpoint);
 validatePage(pending.page,pending.handle,pending.mode,checkpoint);
 if(committedFileExport(pending,handle))
  throw fail('DIAGNOSTICS_ALREADY_EXPORTED','This page was saved to a file. Run diagnostics read to recover the file receipt and finish checkpoint cleanup.',checkpoint);
 const replayed=alreadyAcknowledged(handle,ackPageId,ackCursor);
 if(!replayed)await persist(handlePath,{...handle,cursor:ackCursor,lastAcknowledgedPage:{id:ackPageId,cursor:ackCursor}});
 const checkpointCleanup=await cleanupCheckpoint(checkpoint);
 return {...receipt,...(replayed?{replayed:true}:{}),checkpointCleanup};
}

// A pending page is retained until both its artifact and cursor are saved; no fsync guarantee.
export async function exportDiagnosticsPage({client, handle, handlePath, output, persist, io={open,unlink},readCheckpoint=readBoundedJSON}) {
 const checkpoint=handlePath+'.diagnostics-pending.json';
 handle=inert(handle);
 validateHandle(handle,handlePath,output.mode);
 const closed=savedClosurePage(handle,handlePath,output.mode);
 if(closed){
  await output.reservation.write(closed);
  return {...closed.diagnosticsReceipt,output:output.reservation.path};
 }
 let file, page, pending, id, inertPage=false;
 try { file=await io.open(checkpoint,'wx',0o600); }
 catch(e) {
  if(e.code!=='EEXIST') throw e;
  try { pending=await readCheckpoint(checkpoint,{maxBytes:134217728,maxNodes:1000000}); }
  catch { throw Object.assign(Error('Diagnostics checkpoint is incomplete; inspect it before any new read.'),{code:'DIAGNOSTICS_CHECKPOINT_INCOMPLETE',recovery:checkpoint}); }
  if(!matchesCheckpoint(pending,handle)||!pending.page)
   throw Object.assign(Error('Diagnostics checkpoint does not match the handle; reconcile before reading.'),{code:'DIAGNOSTICS_CHECKPOINT_MISMATCH',recovery:checkpoint});
  const exported=committedFileExport(pending,handle);
  if(exported){
   validatePage(pending.page,pending.handle,pending.mode,checkpoint);
   return recoverFileExport(exported,checkpoint,io.unlink);
  }
  if(pending.version===2&&['full','compact'].includes(pending.mode)&&alreadyAcknowledged(handle,pending.pageId,pageCursor(pending))){
   validatePage(pending.page,pending.handle,pending.mode,checkpoint);
   const checkpointCleanup=await cleanupCheckpoint(checkpoint,io.unlink);
   if(checkpointCleanup.state!=='removed'){
    const error=fail('DIAGNOSTICS_CHECKPOINT_CLEANUP_UNCONFIRMED','The saved handle acknowledges this page, but checkpoint removal could not be confirmed.',
     'Repeat diagnostics ack with the same handle, page ID and cursor in the receipt to finish checkpoint cleanup.');
    error.diagnosticsReceipt={kind:'diagnostics-acknowledgement',state:'acknowledged',pageId:pending.pageId,cursor:handle.cursor,
     cursorPersistence:'saved',handlePath,checkpoint,checkpointCleanup};
    throw error;
   }
   // The handle lock still covers the next read and the new checkpoint.
   pending=undefined;
   file=await io.open(checkpoint,'wx',0o600);
  }else{
   if(pending.mode!==output.mode)throw fail('DIAGNOSTICS_MODE_MISMATCH','Retry diagnostics export using the checkpoint original mode.',checkpoint);
   page=pending.page;
   validatePage(page,pending.handle,pending.mode,checkpoint);
   id=pending.version===2?pending.pageId:randomUUID();
   if(pending.version===1){
    pending={...pending,version:2,pageId:id};
    await saveStdoutCheckpoint(checkpoint,pending,true);
   }
  }
 }
 if(file){
  try {
   page=await client.readDiagnostics(handle,{after:handle.cursor,mode:output.mode});
   page=inert(page);inertPage=true;
   if(!terminalEmpty(page)){
    id=randomUUID();
    await file.writeFile(stringifyData066({version:2,pageId:id,mode:output.mode,handle,page},budget));
   }
   await file.close();file=null;
  } catch(e) {
   await file?.close().catch(()=>{});
   if(page){
    if(inertPage)try{validatePage(page,handle,output.mode,checkpoint);}catch(invalid){invalid.partial=page;invalid.recovery='Invalid diagnostics page was not published as a normal artifact. Inspect the checkpoint and partial error before further reads.';throw invalid;}
    if(!inertPage){e.recovery='Diagnostics page could not be safely represented. Inspect the checkpoint before further reads.';throw e;}
    try {
     await output.reservation.write(page);
     e.output=output.reservation.path;
     e.diagnosticsReceipt={kind:'diagnostics-export',state:'artifact-saved',output:e.output,checkpoint,pageId:id,cursor:page.cursor??handle.cursor,cursorPersistence:'not-attempted'};
    }
    catch { e.partial=page; }
    e.recovery='Read returned data but checkpoint failed. Preserve the artifact or partial result; inspect checkpoint before any new read.';
   } else await io.unlink(checkpoint).catch(()=>{});
   throw e;
  }
 }
 if(!pending)validatePage(page,handle,output.mode,checkpoint);
 if(terminalEmpty(page)){
  const checkpointCleanup=await cleanupCheckpoint(checkpoint,io.unlink);
  await output.reservation.write(terminalDelivery(page,handle,pending?'legacy-terminal-checkpoint':'provider'));
  return {kind:'diagnostics-export',state:'exported',output:output.reservation.path,checkpoint,cursor:handle.cursor,
   cursorPersistence:'unchanged',checkpointCleanup,observerState:page.reset?'reset-unverified':'closed'};
 }
 const nextCursor=page.cursor??handle.cursor;
 const receipt={kind:'diagnostics-export',state:'artifact-saved',output:output.reservation.path,checkpoint,pageId:id,cursor:nextCursor,
  ...(pending?{recoveredFromCheckpoint:true}:{})};
 try{await output.reservation.write(page);}
 catch(e){e.recovery=`Diagnostics page retained at ${checkpoint}; retry with a fresh --output path, without a new observer read.`;throw e;}
 try{await persist(handlePath,{...handle,cursor:nextCursor,lastExportedPage:{id,cursor:nextCursor,mode:output.mode,output:receipt.output}});}
 catch(e){
  e.output=receipt.output;
  e.diagnosticsReceipt={...receipt,cursorPersistence:'unconfirmed'};
  e.recovery='Inspect the existing artifact, saved handle and retained checkpoint using this receipt. If the cursor is pending and you received this exact page, acknowledge its page ID and cursor. If the cursor commit is already saved, run diagnostics read with the same handle to recover the commit receipt. Explicit export to a new path writes another copy.';
  throw e;
 }
 const checkpointCleanup=await cleanupCheckpoint(checkpoint,io.unlink);
 return {...receipt,state:'exported',cursorPersistence:'saved',checkpointCleanup};
}
