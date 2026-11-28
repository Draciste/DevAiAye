import path from 'node:path';
import os from 'node:os';
import {lstatSync,readdirSync} from 'node:fs';
import {link,lstat,mkdir,readdir,realpath,unlink,writeFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {readBoundedJSON} from './bounded-json.mjs';

// ENOENT is absence; inaccessible or malformed origins cannot authorize a fresh session.
export function sessionEvidenceExists(file,{stat=lstatSync}={}){
 try{stat(file);return true;}catch(cause){if(cause.code==='ENOENT')return false;throw Object.assign(Error('Session origin evidence cannot be inspected; no silent session fork'),{code:'SESSION_ORIGIN_UNAVAILABLE',originCode:cause.code??'UNKNOWN',dispatch:'not-attempted',effectUnknown:false,cause});}
}

// Native paths only. No shell expansion, filesystem case folding or Unicode
// normalization: those can change meaning on the actual mounted volume.
export function isNativeAbsolute(value,platform=process.platform){
 if(typeof value!=='string')return false;
 const p=platform==='win32'?path.win32:path.posix;
 return p.isAbsolute(value)&&(platform!=='win32'||p.parse(value).root.length>1);
}
export function userStateDirectory({platform=process.platform,env=process.env,home=os.homedir()}={}){
 const p=platform==='win32'?path.win32:path.posix;
 if(!isNativeAbsolute(home,platform))throw new Error('Absolute native home required');
 if(platform==='win32'){
  const base=env.LOCALAPPDATA;
  return {path:p.join(isNativeAbsolute(base,platform)?base:p.join(home,'AppData','Local'),'DevAiAye','state'),source:isNativeAbsolute(base,platform)?'LOCALAPPDATA':'home-layout-fallback',kind:'durable-state'};
 }
 if(platform==='darwin')return {path:p.join(home,'Library','Application Support','DevAiAye','state'),source:'macOS-user-application-support-layout',kind:'durable-state'};
 const base=env.XDG_STATE_HOME;
 return {path:p.join(isNativeAbsolute(base,platform)?base:p.join(home,'.local','state'),'devaiaye'),source:isNativeAbsolute(base,platform)?'XDG_STATE_HOME':'XDG-default-layout',kind:'durable-state'};
}
export function sessionPaths({root,session,stateRoot,env=process.env}={}){
 if(typeof root!=='string'||!path.isAbsolute(root)||typeof session!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(session))throw new Error('Absolute tool root and safe session required');
 const previous=env.DEVAIAYE_PREVIOUS_INSTALLATION;
 if(typeof previous==='string'&&isNativeAbsolute(previous)&&path.resolve(previous)!==path.resolve(root)&&sessionEvidenceExists(path.join(previous,'.devaiaye',session)))throw Object.assign(Error('This session has evidence in the previous installation. Reconcile it through its original server/tree before using a fresh session; no automatic replay, migration or silent session fork.'),{code:'LEGACY_SESSION_REQUIRES_RECONCILIATION',dispatch:'not-attempted',effectUnknown:false});
 const managed=env.DEVAIAYE_MANAGED_RELEASES_ROOT;
 if(typeof managed==='string'&&isNativeAbsolute(managed)){let entries;try{entries=readdirSync(managed,{withFileTypes:true});}catch(cause){throw Object.assign(Error('Managed release origins are unreadable; no silent session fork'),{code:'SESSION_ORIGIN_UNAVAILABLE',originCode:cause.code??'UNKNOWN',dispatch:'not-attempted',effectUnknown:false,cause});}for(const entry of entries){if(!entry.isDirectory()||!/^\d+\.\d+\.\d+$/.test(entry.name))continue;const origin=path.join(managed,entry.name);if(path.resolve(origin)!==path.resolve(root)&&sessionEvidenceExists(path.join(origin,'.devaiaye',session)))throw Object.assign(Error('This session has evidence in another managed release; reconcile its original state before using a fresh session'),{code:'LEGACY_SESSION_REQUIRES_RECONCILIATION',dispatch:'not-attempted',effectUnknown:false});}}
 const legacyBase=path.join(root,'.devaiaye'),legacy=path.join(legacyBase,session);
 const choice=stateRoot??env.DEVAIAYE_STATE_DIR;
 if(choice===undefined)return {base:legacyBase,dir:legacy,cwd:root,mode:'project-local',source:'existing-default'};
 const selected=choice==='auto'?userStateDirectory({env}):{path:choice,source:'explicit-native-path'};
 if(!isNativeAbsolute(selected.path))throw new Error('State root must be auto or an absolute native path; no tilde/environment expansion');
 const base=path.normalize(selected.path),dir=path.join(base,session);
 if(path.resolve(dir)!==path.resolve(legacy)&&sessionEvidenceExists(legacy))throw new Error('Existing project-local session evidence: resume its original state root or perform a reviewed move; no silent fork');
 return {base,dir,cwd:path.join(dir,'provider'),mode:'explicit-user-state',source:selected.source};
}

const originError=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false});
const sameOrigin=(a,b)=>a?.schema===1&&a.session===b.session&&a.sourceRoot===b.sourceRoot&&a.directory===b.directory&&a.providerCwd===b.providerCwd&&a.registryBase===b.registryBase;

async function readOrigin(file){
 try{
  if(!(await lstat(file)).isFile())throw Error('Nonregular session origin marker');
  return await readBoundedJSON(file,{maxBytes:16384,maxNodes:20,maxDepth:2});
 }catch(cause){
  if(cause.code==='ENOENT')return undefined;
  const error=originError('SESSION_ORIGIN_UNAVAILABLE','Session origin marker is unavailable. Use the original environment or reconcile the local evidence before dispatch.');
  error.cause=cause;
  throw error;
 }
}

async function verifyOrigin(file,record,{reserve=false}={}){
 let existing=await readOrigin(file);
 if(existing===undefined&&reserve){
  await mkdir(path.dirname(file),{recursive:true,mode:0o700});
  const tmp=file+'.'+randomUUID()+'.tmp';
  try{
   await writeFile(tmp,JSON.stringify(record)+'\n',{flag:'wx',mode:0o600});
   try{await link(tmp,file);}catch(e){if(e.code!=='EEXIST')throw e;}
  }finally{await unlink(tmp).catch(()=>{});}
  existing=await readOrigin(file);
 }
 if(existing!==undefined&&!sameOrigin(existing,record))throw originError('LEGACY_SESSION_REQUIRES_RECONCILIATION','Session state belongs to another release, state directory, or provider registry. Reconcile it in its original environment before using a fresh session.');
 return existing;
}

// Explicit state is writable independently of the code tree. Its local marker
// also works for standalone packages. Managed hosts add a per-user index so
// changing the chosen state root cannot silently create the same session anew.
export async function ensureSessionOrigin({root,session,paths,env=process.env,home=os.homedir()}){
 const explicit=paths.mode==='explicit-user-state';
 const stable=env.DEVAIAYE_PREVIOUS_INSTALLATION;
 const managed=isNativeAbsolute(stable)&&path.resolve(stable)!==path.resolve(root);
 if(!explicit&&!managed)return;
 const defaultCache=process.platform==='win32'?env.LOCALAPPDATA||path.join(home,'AppData','Local'):process.platform==='darwin'?path.join(home,'Library','Caches'):env.XDG_CACHE_HOME||path.join(home,'.cache');
 const sourceRoot=await realpath(root);
 async function physicalPath(file){
  try{return await realpath(file);}catch(e){
   const parent=path.dirname(file);
   if(e.code!=='ENOENT'||parent===file)throw e;
   return path.join(await physicalPath(parent),path.basename(file));
  }
 }
 const base=await physicalPath(path.resolve(paths.base));
 const directory=await physicalPath(path.join(base,session));
 const providerCwd=explicit?path.join(directory,'provider'):sourceRoot;
 const registryBase=path.resolve(providerCwd,env.PWTEST_DAEMON_SESSION_DIR||path.join(defaultCache,'ms-playwright','daemon'));
 const record={schema:1,session,sourceRoot,directory,providerCwd,registryBase};
 const localFile=path.join(directory,'session-origin.json');
 const indexFile=managed?path.join(userStateDirectory({env,home}).path,'.managed-origins',createHash('sha256').update(await realpath(stable)).digest('hex'),session+'.json'):null;
 if(indexFile)await verifyOrigin(indexFile,record);
 if(explicit&&!await verifyOrigin(localFile,record)){
  const entries=await readdir(directory).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
  const evidence=entries.some(name=>name!=='session-origin.json'&&!/^session-origin\.json\.[a-f0-9-]{36}\.tmp$/.test(name));
  if(evidence&&!await verifyOrigin(localFile,record))throw originError('SESSION_ORIGIN_UNAVAILABLE','This external state contains legacy evidence without an origin marker. Inspect it read-only or reconcile through its original release.');
 }
 if(indexFile)await verifyOrigin(indexFile,record,{reserve:true});
 if(explicit)await verifyOrigin(localFile,record,{reserve:true});
}
