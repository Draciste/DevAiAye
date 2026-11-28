import {mkdir,writeFile,readFile,rm,open} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {originalClaimGuard083} from './claim-guard083.mjs';

// Private, bounded, session-owned copies. Lock and slot files coordinate this
// implementation; this is not a hostile-local-user security boundary.
const root=c=>join(c.dir,'directory-uploads');
const slot=(c,n)=>join(root(c),String(n));
const valid=(c,h)=>h&&h.version===1&&h.session===c.session&&Number.isInteger(h.slot)&&h.slot>=0&&h.slot<8&&typeof h.token==='string'&&/^[0-9a-f-]{36}$/.test(h.token)&&Number.isSafeInteger(h.tabId)&&typeof h.document==='string'&&typeof h.connectionDocument==='string'&&typeof h.selectorHash==='string'&&/^[0-9a-f]{64}$/.test(h.selectorHash);
const equal=(a,b)=>['version','session','slot','token','tabId','document','connectionDocument','selectorHash'].every(k=>a[k]===b[k]);
export async function reserveUpload(c,{tabId,document,selector},originalGuard){
 if(typeof c.dir!=='string'||!c.session||!c.leases.get(tabId)?.owned)throw Error('Owned session and tab required for directory staging');
 const guard=originalGuard??originalClaimGuard083(c,tabId,{requireOwned:true});guard.check();
 await mkdir(root(c),{recursive:true,mode:0o700});guard.check();
 for(let n=0;n<8;n++){
  const path=slot(c,n);try{await mkdir(path,{mode:0o700});}catch(e){if(e.code==='EEXIST')continue;throw e;}
  let handle;try{guard.check();handle={version:1,session:guard.session,slot:n,token:randomUUID(),tabId,document,connectionDocument:guard.connection,selectorHash:createHash('sha256').update(selector).digest('hex')};await writeFile(join(path,'handle.json'),JSON.stringify(handle),{flag:'wx',mode:0o600});guard.check();return {path,handle};}catch(e){try{await rm(path,{recursive:true,force:true});}catch(cleanupError){if(handle)e.uploadHandle=handle;e.stagingCleanup={state:'failed',slot:n,path,code:cleanupError.code??'UNAVAILABLE'};}throw e;}
 }
 throw Error('Directory upload staging limit reached; reconcile and release retained copies');
}
export async function releaseUpload(c,handle,options={}){
 if(!valid(c,handle)||!options||options.acknowledge!==true||Object.keys(options).some(k=>k!=='acknowledge'))throw Error('Valid session upload handle and acknowledge:true required');
 const path=slot(c,handle.slot),lock=join(path,'release.lock');let fd;
 try{fd=await open(lock,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Error('Directory upload release already in progress or requires recovery');throw e;}
 try{
  const stored=JSON.parse(await readFile(join(path,'handle.json'),'utf8'));
  if(!valid(c,stored)||!equal(handle,stored))throw Error('Directory upload handle mismatch');
  // Close before removal for Windows; the still-present lock blocks competing releases.
  await fd.close();fd=null;
  await rm(path,{recursive:true});
  return {state:'released',slot:handle.slot,meaning:'Staged bytes removed; browser File objects or outstanding reads may no longer work.'};
 }catch(e){if(fd)await fd.close().catch(()=>{});await rm(lock,{force:true}).catch(()=>{});throw e;}
}
export async function listUploads(c){
 if(typeof c.dir!=='string'||!c.session)throw Error('Session required');
 const uploads=[],unreadableSlots=[];
 for(let n=0;n<8;n++)try{const h=JSON.parse(await readFile(join(slot(c,n),'handle.json'),'utf8'));if(!valid(c,h)||h.slot!==n)throw Error('Invalid record');uploads.push(h);}catch(e){if(e.code!=='ENOENT')unreadableSlots.push(n);else{try{const {lstat}=await import('node:fs/promises');await lstat(slot(c,n));unreadableSlots.push(n);}catch(x){if(x.code!=='ENOENT')unreadableSlots.push(n);}}}
 return {uploads,unreadableSlots,limit:8,meaning:'Handles identify retained local copies; selected-file and browser-read state is not established.'};
}
