import {opendir,stat,lstat,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import {readBoundedJSON} from './bounded-json.mjs';
import {acquireSessionFlight,inspectSessionFlight,reconcileSessionFlight} from './session-flight.mjs';

const fault=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted'});
const sha=(s,algorithm='sha1')=>createHash(algorithm).update(s).digest('hex');
const safeSession=session=>typeof session==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(session);
async function present(file){try{await lstat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
// Mirrors the pinned CLI registry's workspace and daemon keys; requalify when updating.
// The actual child uses cwd and environment passed to nativeCommand.
export async function upstreamRegistryScope({root,cwd=root,env=process.env,home=os.homedir(),platform=process.platform}={}){
 if(!path.isAbsolute(root??'')||!path.isAbsolute(cwd??''))throw Error('Absolute root and cwd required');
 let dir=path.resolve(cwd),workspaceDir;
 for(let i=0;i<10;i++){if(await present(path.join(dir,'.playwright'))){workspaceDir=dir;break;}const parent=path.dirname(dir);if(parent===dir)break;dir=parent;}
 const packageRoot=path.join(root,'runtime','node_modules','@playwright','cli','node_modules','playwright-core');
 // Unknown CLI layout/version must not be mistaken for an empty registry.
 const meta=await readBoundedJSON(path.join(packageRoot,'package.json'),{maxBytes:262144});
 if(meta?.name!=='playwright-core'||!['1.65.0-alpha-2026-10-30','1.66.0-alpha-1794252756000','1.66.0-alpha-2026-11-18'].includes(meta.version))throw fault('ATTACH_REGISTRY_UNSUPPORTED','Installed CLI registry version is not qualified');
 const workspaceHash=sha(workspaceDir||await realpath(packageRoot)).slice(0,16),workspaceKey=workspaceDir||workspaceHash;
 let base;if(env.PWTEST_DAEMON_SESSION_DIR)base=path.resolve(cwd,env.PWTEST_DAEMON_SESSION_DIR);
 else if(platform==='win32')base=path.join(env.LOCALAPPDATA||path.join(home,'AppData','Local'),'ms-playwright','daemon');
 else if(platform==='darwin')base=path.join(home,'Library','Caches','ms-playwright','daemon');
 else if(platform==='linux')base=path.join(env.XDG_CACHE_HOME||path.join(home,'.cache'),'ms-playwright','daemon');
 else throw fault('ATTACH_REGISTRY_UNSUPPORTED','Unsupported platform for CLI registry inspection');
 return {base,workspaceKey,workspaceHash};
}
// Registry.load inspects every workspace directory and honors config.workspaceDir
// over the directory name. Do the same without outputting configuration or
// using CLI list (which can delete stale session files).
export async function inspectAttachCollision({base,workspaceKey,session,registration=false}={}){
 if(!path.isAbsolute(base??'')||typeof workspaceKey!=='string'||!workspaceKey||typeof session!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(session))throw Error('Invalid registry scope');
 let dirs;try{dirs=await opendir(base);}catch(e){if(e.code==='ENOENT')return {state:'absent'};throw fault('ATTACH_REGISTRY_UNKNOWN','Cannot inspect upstream session registry');}
 let count=0,totalBytes=0,found=null;
 const countEntry=()=>{if(++count>10000)throw fault('ATTACH_REGISTRY_UNKNOWN','Upstream registry exceeds entry inspection bound');};
 for await (const {name:dir} of dirs){countEntry();if(dir==='.devaiaye-attach-flights')continue;const folder=path.join(base,dir);let info;try{info=await stat(folder);}catch{throw fault('ATTACH_REGISTRY_UNKNOWN','Upstream registry changed or is unreadable');}if(!info.isDirectory())continue;
  let files;try{files=await opendir(folder);}catch{throw fault('ATTACH_REGISTRY_UNKNOWN','Upstream registry directory unreadable');}
  for await (const {name:file} of files){countEntry();if(!file.endsWith('.session'))continue;let config,entry;try{
   entry=await lstat(path.join(folder,file));
   totalBytes+=entry.size;
   if(!entry.isFile()||totalBytes>16*1024*1024)throw Error('Unbounded or nonregular registry entry');
   config=await readBoundedJSON(path.join(folder,file),{maxBytes:Math.min(1048576,entry.size)});
  }catch{throw fault('ATTACH_REGISTRY_UNKNOWN','Upstream session metadata unreadable, malformed or over budget');}
   if(!config||typeof config!=='object'||Array.isArray(config)||config.workspaceDir!==undefined&&config.workspaceDir!==null&&typeof config.workspaceDir!=='string'||config.name!==undefined&&config.name!==null&&typeof config.name!=='string')throw fault('ATTACH_REGISTRY_UNKNOWN','Upstream session metadata has an unknown shape');
   const key=config.workspaceDir||dir,name=config.name||file.slice(0,-'.session'.length);
   if(key===workspaceKey&&name===session){
    if(!registration)return {state:'collision'};
    if(!entry.isFile()||config.attached!==true||!Number.isFinite(config.timestamp)||typeof config.socketPath!=='string')throw fault('ATTACH_REGISTRATION_UNAVAILABLE','Cannot identify the installed provider registration');
    const identity=sha(JSON.stringify([workspaceKey,session,folder,file,config.timestamp,config.socketPath,entry.dev,entry.ino,entry.birthtimeMs,entry.mtimeMs,entry.size]),'sha256');
    if(found)throw fault('ATTACH_REGISTRATION_AMBIGUOUS','Multiple registrations claim the same upstream session');
    found={state:'collision',identity};
   }
  }
 }
 return found??{state:'absent'};
}
// Serializes cooperating DevAiAye attaches sharing the upstream namespace even
// with different local state roots. Other Playwright clients do not honor this
// lock; the check/attach race with them cannot be eliminated by this helper.
async function flightScope(options){
 const {session}=options||{};
 if(!safeSession(session))throw Error('Invalid session');
 let scope;try{scope=await upstreamRegistryScope(options);}catch(e){if(e.code?.startsWith('ATTACH_REGISTRY_'))throw e;throw fault('ATTACH_REGISTRY_UNKNOWN','Cannot establish upstream registry scope');}
 const lockDir=path.join(scope.base,'.devaiaye-attach-flights',sha(JSON.stringify([scope.workspaceKey,session]),'sha256'));
 return {lockDir,scope:{...scope,session}};
}
export async function inspectAttachFlight(options){
 const {lockDir}=await flightScope(options);
 return inspectSessionFlight(lockDir,'attach');
}
export async function reconcileAttachFlight(options,{token}={}){
 const {lockDir}=await flightScope(options);
 return reconcileSessionFlight(lockDir,{kind:'attach',token});
}
export async function withAttachRegistryFlight(options,act){
 if(typeof act!=='function')throw Error('Registry callback required');
 const {lockDir,scope}=await flightScope(options);
 let flight;try{flight=await acquireSessionFlight(lockDir,'attach');}catch(e){if(e.code==='SESSION_BUSY')throw e;throw fault('ATTACH_REGISTRY_UNKNOWN','Cannot establish cooperative attach lock');}
 try{return await act(scope);}finally{await flight.release();}
}
export async function withAttachCollisionGuard(options,attach){
 if(typeof attach!=='function')throw Error('Attach callback required');
 return withAttachRegistryFlight(options,async scope=>{
  const result=await inspectAttachCollision(scope);
  if(result.state!=='absent')throw fault('ATTACH_SESSION_COLLISION','Upstream CLI session name is already registered');
  return attach(scope);
 });
}
