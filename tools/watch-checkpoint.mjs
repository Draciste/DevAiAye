import {realpath} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {readBoundedJSON} from './bounded-json.mjs';
import {reserveCliOutput} from './cli-output.mjs';
import {equalJSONSnapshots086} from './json-equality086.mjs';
import {withLockRecovery} from './session-flight.mjs';

const isCursor=value=>Number.isSafeInteger(value)&&value>=0;
const isPage=(page,cursor)=>isCursor(page?.cursor)&&page.cursor===cursor&&typeof page.id==='string'&&
 /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(page.id);
const failure=(code,message,recovery)=>Object.assign(Error(message),{code,recovery});
const observerIdentity=handle=>Object.fromEntries(['id','generation','connectionDocument'].map(key=>[key,handle?.[key]]));
const closeConfirmed=result=>result?.closed===true&&typeof result.reset==='boolean';
const validClosure=closure=>closure?.state==='closing'||closure?.state==='closed'&&closeConfirmed(closure)&&
 (closure.dropped===undefined||isCursor(closure.dropped));

export async function loadWatchHandle(file){
 const handle=await readBoundedJSON(file);
 if(handle?.kind!=='event-watch'||!handle.handle||typeof handle.handle!=='object'||Array.isArray(handle.handle)||
    !isCursor(handle.cursor)||handle.deliveredCursor!==undefined&&
    (!isCursor(handle.deliveredCursor)||handle.deliveredCursor<handle.cursor)||
    handle.deliveredPage!==undefined&&!isPage(handle.deliveredPage,handle.deliveredCursor)||
    handle.lastAcknowledgedPage!==undefined&&!isPage(handle.lastAcknowledgedPage,handle.cursor)||
    handle.closure!==undefined&&!validClosure(handle.closure))
  throw failure('WATCH_HANDLE_INVALID','Invalid watch handle or delivery checkpoint. Inspect the local handle before retrying.',file);
 return handle;
}

export async function withWatchHandle(file,work){
 const resolved=await realpath(file);
 const lock=resolved+'.watch';
 try{
  return await withLockRecovery(lock,async()=>work(await loadWatchHandle(resolved),resolved),{preserveOutcome:true});
 }catch(e){
  if(e.code==='RECOVERY_BUSY')
   throw failure('WATCH_HANDLE_BUSY','Watch handle update is active or interrupted. Retry after the active caller finishes. Inspect the lock marker if it persists.',lock+'.recovery');
  throw e;
 }
}

export async function openWatchHandle(client,file,operation,openObserver){
 const destination=path.resolve(file);
 let reservation;
 try{reservation=await reserveCliOutput(destination);}
 catch(e){throw Object.assign(e,{dispatch:'not-attempted',effectUnknown:false});}
 try{
  const result=await openObserver();
  const watchReceipt={kind:'event-watch-open',operation,state:'opened',dispatch:'command-completed',
   observer:observerIdentity(result.handle),expiresAt:result.expiresAt,handlePath:destination,handlePersistence:'saved'};
  try{await reservation.write({kind:'event-watch',handle:result.handle,cursor:0});}
  catch(e){
   let cleanup='unconfirmed';
   try{
    const closed=await client.closeWatch(result.handle);
    if(closeConfirmed(closed))cleanup=closed.reset?'reset':'closed';
   }catch{}
   throw Object.assign(e,{watchReceipt:{...watchReceipt,handlePersistence:'unconfirmed',cleanup},
    failurePhase:'watch-handle-persistence',
    recovery:'Inspect the watch receipt for the exact observer identity, local path and cleanup outcome before opening again.'});
  }
  return {...result,watchReceipt};
 }finally{await reservation.abort();}
}

export async function closeWatchHandle(client,file,persist){
 return withWatchHandle(file,async(handle,destination)=>{
  const base={kind:'event-watch-close',operation:'close',observer:observerIdentity(handle.handle),handlePath:destination};
  if(handle.closure?.state==='closed'){
   const {state,...result}=handle.closure;
   return {...result,watchReceipt:{...base,state,reset:result.reset,dispatch:'not-attempted',handlePersistence:'saved',replayed:true}};
  }
  const recovery='Inspect this watch handle. If it still records a pending close, repeat watch close with the same handle to reconcile the observer.';
  // Change the snapshot before calling the provider so a read already in flight
  // cannot publish an active page after an interrupted or completed close.
  if(handle.closure?.state!=='closing'){
   try{await persist(destination,{...handle,closure:{state:'closing'}});}
   catch(e){throw Object.assign(e,{dispatch:'not-attempted',effectUnknown:false,failurePhase:'watch-close-intent-persistence'});}
  }
  let result;
  try{result=await client.closeWatch(handle.handle);}
  catch(e){e.recovery=recovery;throw e;}
  if(!closeConfirmed(result))
   throw Object.assign(failure('WATCH_CLOSE_UNCONFIRMED','Provider did not confirm the watch was closed or reset.',recovery),
    {dispatch:'attempted-effect-unknown',effectUnknown:true});
  const closure={state:'closed',closed:true,reset:result.reset};
  if(isCursor(result.dropped))closure.dropped=result.dropped;
  const watchReceipt={...base,state:closure.state,reset:closure.reset,dispatch:'command-completed',handlePersistence:'saved'};
  try{await persist(destination,{...handle,closure});}
  catch(e){throw Object.assign(e,{watchReceipt:{...watchReceipt,handlePersistence:'unconfirmed'},
   failurePhase:'watch-handle-persistence',recovery});}
  return {...result,watchReceipt};
 });
}

export async function readWatchPage(client,file){
 const resolved=await realpath(file),snapshot=await loadWatchHandle(resolved);
 if(snapshot.closure?.state==='closing')
  throw failure('WATCH_CLOSE_PENDING','Close is pending reconciliation for this observer. Retry watch close with the same handle.',resolved);
 if(snapshot.closure?.state==='closed'){
  const {state,...closure}=snapshot.closure;
  return {result:{...closure,entries:[],delivery:{state,source:'saved-close',committedCursor:snapshot.cursor}}};
 }
 const page=await client.readWatch(snapshot.handle,{after:snapshot.cursor});
 const cursor=page?.cursor??snapshot.cursor;
 if(!page||!Array.isArray(page.entries)||!isCursor(cursor)||cursor<snapshot.cursor)
  throw failure('WATCH_PAGE_INVALID','Watch observer returned an invalid page or cursor. Read again from the saved handle.',resolved);
 const terminal=page.closed===true;
 const id=terminal?undefined:randomUUID();
 const result={...page,delivery:terminal?{
  state:page.entries.length?'historical':'closed',source:'provider',committedCursor:snapshot.cursor
 }:{state:'awaiting-explicit-ack',committedCursor:snapshot.cursor,ackCursor:cursor,pageId:id,
  next:'After receiving this complete page, use watch ack --handle PATH --ack-cursor N --ack-page-id ID. A subsequent successful live read supersedes its page ID.'}};

 // Observe without holding a local lock. Publish only against the state read
 // above, then save delivery metadata only after stdout has been written.
 const deliver=async(write,persist)=>{
  const outcome=await withWatchHandle(resolved,async(current,destination)=>{
   if(!equalJSONSnapshots086(snapshot,current))
    throw failure('WATCH_READ_SUPERSEDED',current.closure
     ?'The watch was closed or began closing during this read. Inspect the same handle for its current state.'
     :'The watch checkpoint changed during this read. Run watch read again with the same handle.',destination);
   await write();
   if(terminal)return;
   try{await persist(destination,{...current,deliveredCursor:cursor,deliveredPage:{id,cursor}});}
   catch(e){
    e.failurePhase='delivery-watermark-persistence';
    e.recovery='Page delivery was written to stdout. If its identity is absent from the saved handle, run watch read again before acknowledging.';
    throw e;
   }
  });
  if(outcome?.recoveryCleanup)throw Object.assign(
   failure('WATCH_HANDLE_CLEANUP_UNCONFIRMED','Watch delivery was saved. Inspect the handle lock before the next request.',outcome.recoveryCleanup.path),outcome);
 };
 return {result,deliver};
}

export async function acknowledgeWatch(file,cursor,pageId,persist){
 return withWatchHandle(file,async(handle,destination)=>{
  const {deliveredPage,lastAcknowledgedPage,...checkpoint}=handle;
  const receipt={kind:'event-watch-ack',cursor,cursorPersistence:'saved',pageId};
  if(pageId!==undefined&&lastAcknowledgedPage?.id===pageId&&lastAcknowledgedPage.cursor===cursor)
   return {...receipt,state:'already-acknowledged',replayed:true};

  const validPage=deliveredPage!==undefined&&deliveredPage.id===pageId&&deliveredPage.cursor===cursor;
  const validLegacy=deliveredPage===undefined&&lastAcknowledgedPage===undefined&&pageId===undefined&&
   isCursor(cursor)&&cursor>=handle.cursor&&cursor<=(handle.deliveredCursor??handle.cursor);
  if(!validPage&&!validLegacy)
   throw Object.assign(failure('WATCH_ACK_INVALID','Use the cursor and page ID from the latest complete watch read. Run watch read again if they are unavailable.',destination),
    {dispatch:'not-attempted',effectUnknown:false});
  const next=validPage?{...checkpoint,cursor,deliveredCursor:cursor,lastAcknowledgedPage:deliveredPage}:{...checkpoint,cursor};
  await persist(destination,next);
  return receipt;
 });
}
