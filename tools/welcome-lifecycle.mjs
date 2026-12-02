import {scriptValue} from './script-data.mjs';
import {writeFile,mkdir,unlink} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {readBoundedJSON} from './bounded-json.mjs';
import {atomicReplace} from './atomic-replace.mjs';

// Runs only in the exact connection document. Closing is delayed until the
// transport detaches, otherwise the acknowledgement itself would be lost.
export async function welcomeLifecycleRuntime(req){
 const key='__devaiayeWelcomeOwnership045';
 const self=await chrome.tabs.getCurrent();
 const contexts=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});
 const document=contexts.find(c=>c.documentId)?.documentId;
 if(!document||self.id!==req.record.tabId||document!==req.record.connectionDocument)throw Error('Welcome document identity mismatch');
 if(req.action==='enroll'){
  const prior=globalThis[key];
  if(prior&&(prior.session!==req.record.session||prior.nonce!==req.record.nonce))throw Error('Welcome already has another owner');
  globalThis[key]={...req.record};return {state:'owned',tabId:self.id,connectionDocument:document};
 }
 const own=()=>globalThis[key]?.nonce===req.record.nonce&&globalThis[key]?.session===req.record.session;
 if(!own())throw Error('Welcome owner mismatch');
 if(req.action==='inspect')return {state:'owned',tabId:self.id};
 if(req.action!=='schedule')throw Error('Unknown welcome lifecycle action');
 const end=performance.now()+12000;
 const poll=async()=>{
  try{
   if(!own()||performance.now()>=end)return;
   const live=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});
   if(!live.some(c=>c.documentId===document))return;
   let status;
   try { status=await chrome.runtime.sendMessage({type:'getConnectionStatus'}); }
   catch { /* The extension may still be disconnecting; recheck within the deadline. */ }
   if(performance.now()>=end||!own())return;
   const disconnected = Array.isArray(status?.connections) && status.connections.every(connection => {
    const ids = connection?.connectedTabIds;
    return Array.isArray(ids) && ids.every(id => Number.isSafeInteger(id) && id >= 0) && !ids.includes(self.id);
   });
   if(disconnected){
    const current=await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[self.id]});
    if(current.some(c=>c.documentId===document)&&own()&&performance.now()<end)await chrome.tabs.remove(self.id);
    return;
   }
   if(performance.now()<end)setTimeout(poll,200);
  }catch{/* Unknown state is not permission to close a different tab. */}
 };
 setTimeout(poll,200);
 return {state:'close-scheduled-after-disconnect',tabId:self.id,maxWaitMs:12000,verifiedClosed:false};
}
const valid=r=>r&&r.kind==='welcome-owner'&&Number.isSafeInteger(r.tabId)&&r.tabId>=0&&typeof r.connectionDocument==='string'&&typeof r.nonce==='string'&&typeof r.session==='string';
async function readOwner(client){
 try{const record=await readBoundedJSON(path.join(client.dir,'welcome.json'),{maxBytes:8192,maxDepth:4});if(!valid(record))throw Error('Invalid Welcome owner record');return record;}
 catch(e){if(e.code!=='ENOENT')throw e;return null;}
}
export async function enrollWelcome(client,info,run=code=>client.run(code)){
 const prior=await readOwner(client);
 const record=valid(prior)&&prior.session===client.session&&prior.tabId===info.welcomeId&&prior.connectionDocument===info.connectionDocument?prior:{kind:'welcome-owner',session:client.session,tabId:info.welcomeId,connectionDocument:info.connectionDocument,nonce:randomUUID()};
 // Installed CLI attach starts a fresh daemon and opens a new connection page;
 // qualified against cli0.1.23 startSession and extension _openConnectPageInBrowser.
 // Persist before enrollment: failure must not leave an unrecorded browser marker.
 await mkdir(client.dir,{recursive:true,mode:0o700});
 const file=path.join(client.dir,'welcome.json'),temp=file+'.'+randomUUID()+'.tmp';
 try{await writeFile(temp,JSON.stringify(record),{flag:'wx',mode:0o600});await atomicReplace(temp,file);}
 finally{await unlink(temp).catch(()=>{});}
 client.welcomeOwner=record;
 const result=await run(`async page=>{const w=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(w.length!==1)throw Error('Ambiguous welcome');return w[0].evaluate(${welcomeLifecycleRuntime.toString()},${scriptValue({action:'enroll',record})});}`);
 return result;
}
export async function scheduleWelcomeCleanup(client){
 const record=await readOwner(client);
 if(!valid(record)||record.session!==client.session)return {state:'not-owned-no-close',verifiedClosed:false};
 return client.run(`async page=>{const w=page.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));if(w.length!==1)throw Error('Ambiguous welcome');return w[0].evaluate(${welcomeLifecycleRuntime.toString()},${scriptValue({action:'schedule',record})});}`);
}
