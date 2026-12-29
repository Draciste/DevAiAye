import {opendir,stat,lstat,realpath,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import os from 'node:os';
import {createRequire} from 'node:module';
import path from 'node:path';
import {assertLocalDirectoryRoute} from './read061-diagnostic.mjs';
import {inspectFileIdentity,fileIdentityAdvice} from './update/diagnostics.mjs';
import {readBoundedJSON} from './bounded-json.mjs';
import {acquireSessionFlight,inspectSessionFlight,reconcileSessionFlight} from './session-flight.mjs';

const fault=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted'});
const sha=(s,algorithm='sha1')=>createHash(algorithm).update(s).digest('hex');
const safeSession=session=>typeof session==='string'&&/^[A-Za-z0-9_-]{1,96}$/.test(session);
async function present(file){try{await stat(file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
// The same registry implementation ships in several older and newer CLI builds.
// Bind the session lookup algorithm to its implementation, not a calendar version.
// This is a compatibility check, not package integrity or proof of browser access.
const registryV1='4976cd5b2b3a25572cc1a4b5f055a756dacd4cc1b19d48987ee3253428e759b8';
// A regenerated bundle may include a new license banner or spacing. Compare
// syntax as a fallback without loading any code from the inspected registry.
function matchesRegistry(source){
 if(sha(source,'sha256')===registryV1)return true;
 try{
  const parser=createRequire(import.meta.url)('../runtime/node_modules/acorn');
  const ast=parser.parse(source,{ecmaVersion:2024});
  const syntax=JSON.stringify(ast,(key,value)=>key==='start'||key==='end'?undefined:value);
  return sha(syntax,'sha256')==='bf73655e0d4a4a1e348f25894a9ec84796fede698fa641d036d36ea2960df437';
 }catch{return false;}
}
async function registryContract(root){
 const modules=await realpath(path.join(root,'runtime','node_modules'));
 const cli=path.join(modules,'@playwright','cli');
 const entry=path.join(cli,'playwright-cli.js');
 const unsupported=reason=>fault('ATTACH_REGISTRY_UNSUPPORTED','Playwright CLI registry '+reason+'. Run doctor and check the installed CLI/core pair before retrying.');
 const file=async name=>{
  if(await realpath(name)!==name||!(await lstat(name)).isFile())throw unsupported('path is redirected');
  return name;
 };
 const req=createRequire(await file(entry));
 const identity=await inspectFileIdentity(entry,'playwright-cli-registry');
 if(identity.state!=='consistent')throw Object.assign(fault('ATTACH_FILE_IDENTITY',fileIdentityAdvice(identity)),{fileIdentity:identity});
 const pkg=await file(req.resolve('playwright-core/package.json'));
 const packageRoot=path.dirname(pkg);
 if(![path.join(cli,'node_modules','playwright-core'),path.join(modules,'playwright-core')].includes(packageRoot))
  throw unsupported('resolved outside the runtime');
 const metadata=async p=>{
  try{return await readBoundedJSON(p,{maxBytes:262144});}
  catch(e){
   if(e.code==='LOCAL_JSON_CHANGED'){
    const identity=e.fileIdentity??await inspectFileIdentity(p,'playwright-metadata');
    throw Object.assign(fault('ATTACH_FILE_IDENTITY','Local metadata changed. '+fileIdentityAdvice(identity)),
     {fileIdentity:identity,causeCode:e.code,...(e.closeCode&&{closeCode:e.closeCode})});
   }
   throw e;
  }
 };
 const manifest=await metadata(await file(path.join(cli,'package.json'))),meta=await metadata(pkg);
 if(manifest.name!=='@playwright/cli'||meta.name!=='playwright-core'||typeof meta.version!=='string'||
    !/^1\.\d{1,8}\.\d{1,8}(?:-[a-zA-Z0-9.-]{1,80})?$/.test(meta.version)||
    manifest.dependencies?.['playwright-core']!==meta.version)
  throw unsupported('dependency mismatch');
 const program=await file(req.resolve('playwright-core/lib/tools/cli-client/program'));
 const registry=await file(createRequire(program).resolve('./registry'));
 const expected=path.join(packageRoot,'lib','tools','cli-client');
 if(program!==path.join(expected,'program.js')||registry!==path.join(expected,'registry.js'))
  throw unsupported('layout changed');
 const handle=await open(registry,'r');let primary;
 try{
  const size=(await handle.stat()).size;
  if(!size||size>262144)throw unsupported('size changed unexpectedly');
  const bytes=Buffer.alloc(size+1);let used=0;
  while(used<bytes.length){
   const {bytesRead}=await handle.read(bytes,used,bytes.length-used,null);
   if(!bytesRead)break;
   used+=bytesRead;
  }
  if(used!==size||!matchesRegistry(bytes.subarray(0,size).toString('utf8').replace(/\r\n/g,'\n')))
   throw unsupported('implementation changed for core '+meta.version);
 }catch(e){primary=e;throw e;}finally{
  try{await handle.close();}catch(e){if(!primary)throw e;primary.closeCode=e?.code??'UNKNOWN';}
 }
 return {packageRoot,core:meta.version,cli:manifest.version,layout:packageRoot.startsWith(cli+path.sep)?'nested':'hoisted'};
}
export async function inspectRegistryCompatibility(root){
 try{
  const {core,cli,layout}=await registryContract(root);
  return {state:'compatible',evidence:{core,cli,layout,protocol:1,basis:'CLI resolution and registry implementation only. No browser call.'}};
 }catch(e){
  if(e.code==='ATTACH_FILE_IDENTITY')return {state:'unavailable',evidence:{code:e.code,reason:e.message,
   fileIdentity:e.fileIdentity,...(e.causeCode&&{cause:e.causeCode}),...(e.closeCode&&{closeCode:e.closeCode})}};
  const cause=['ENOENT','EACCES','EPERM','ELOOP','ENOTDIR','MODULE_NOT_FOUND','ERR_PACKAGE_PATH_NOT_EXPORTED',
   'DATA_INVALID','LOCAL_JSON_CHANGED','LOCAL_INPUT_REJECTED'].includes(e.code)?e.code:null;
  return {state:e.code==='ATTACH_REGISTRY_UNSUPPORTED'?'unsupported':'unavailable',evidence:{
   ...(cause&&{cause}),...(e.closeCode&&{closeCode:e.closeCode}),code:e.code==='ATTACH_REGISTRY_UNSUPPORTED'?e.code:'ATTACH_REGISTRY_UNKNOWN',
   reason:e.code==='ATTACH_REGISTRY_UNSUPPORTED'?e.message:'CLI registry components could not be resolved. Check the installed runtime.'}};
 }
}
// A POSIX child observes the physical working directory (e.g. /private/var
// on macOS), even when spawn receives a symlink. Explicit provider folders
// may still be missing at preflight. Resolve their deepest existing ancestor.
// Windows preserves the spelling passed to the child across junctions.
async function providerDirectory(cwd,platform){
 let dir=path.resolve(cwd);
 if(platform==='win32')return dir;
 const suffix=[];
 for(;;){
  try{return path.join(await realpath(dir),...suffix);}
  catch(e){
   if(e.code!=='ENOENT'||dir===path.dirname(dir))throw e;
   try{await lstat(dir);throw fault('ATTACH_REGISTRY_UNKNOWN','Provider working directory is unresolved');}
   catch(missing){if(missing.code!=='ENOENT')throw missing;}
   suffix.unshift(path.basename(dir));dir=path.dirname(dir);
  }
 }
}
// The actual child uses cwd and environment passed to nativeCommand.
export async function upstreamRegistryScope({root,cwd=root,env=process.env,home=os.homedir(),platform=process.platform}={}){
 if(!path.isAbsolute(root??'')||!path.isAbsolute(cwd??''))throw Error('Absolute root and cwd required');
 // A plain options.env does not have the case folding of Windows process.env.
 // Match the sorted first key forwarded by Node to the child.
 if(platform==='win32'){
  const effective=Object.create(null);
  for(const key of Object.keys(env).sort()){
   const name=key.toUpperCase();
   if(env[key]!==undefined&&!Object.hasOwn(effective,name))effective[name]=env[key];
  }
  env=effective;
 }
 const childCwd=await providerDirectory(cwd,platform);
 let dir=childCwd,workspaceDir;
 for(let i=0;i<10;i++){if(await present(path.join(dir,'.playwright'))){workspaceDir=dir;break;}const parent=path.dirname(dir);if(parent===dir)break;dir=parent;}
 const {packageRoot}=await registryContract(root);
 const workspaceHash=sha(workspaceDir||await realpath(packageRoot)).slice(0,16),workspaceKey=workspaceDir||workspaceHash;
 let base;if(env.PWTEST_DAEMON_SESSION_DIR)base=path.resolve(childCwd,env.PWTEST_DAEMON_SESSION_DIR);
 else if(platform==='win32')base=path.join(env.LOCALAPPDATA||path.join(home,'AppData','Local'),'ms-playwright','daemon');
 else if(platform==='darwin')base=path.join(home,'Library','Caches','ms-playwright','daemon');
 else if(platform==='linux')base=path.join(env.XDG_CACHE_HOME||path.join(home,'.cache'),'ms-playwright','daemon');
 else throw fault('ATTACH_REGISTRY_UNSUPPORTED','Unsupported platform for CLI registry inspection');
 return {base:path.resolve(childCwd,base),workspaceKey,workspaceHash};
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
   if(key===workspaceKey&&name!==session&&name.toLowerCase()===session.toLowerCase()){
    // Compare actual files, not OS names. Never claim an alias as our registration.
    try{
     const alias=await lstat(path.join(folder,session+'.session'),{bigint:true});
     const original=await lstat(path.join(folder,file),{bigint:true});
     if(alias.dev===original.dev&&alias.ino===original.ino){
      if(registration)throw fault('ATTACH_REGISTRATION_AMBIGUOUS','Registration spelling changed');
      return {state:'collision'};
     }
    }catch(error){if(error.code==='ATTACH_REGISTRATION_AMBIGUOUS')throw error;if(error.code!=='ENOENT')throw fault('ATTACH_REGISTRY_UNKNOWN','Cannot resolve session alias');}
   }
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
 const lockDir=path.join(scope.base,'.devaiaye-attach-flights',sha(scope.workspaceKey,'sha256')+'-'+session);
 try{await assertLocalDirectoryRoute(lockDir);}
 catch{throw fault('ATTACH_REGISTRY_UNKNOWN','Resolve redirected or unreadable registry directories before attaching');}
 // Pre-0.5.51 clients use an exact-spelling hash. Preserve that lock as
 // well so an upgrade cannot silently ignore an in-progress older attach.
 const prior=path.join(scope.base,'.devaiaye-attach-flights',sha(JSON.stringify([scope.workspaceKey,session]),'sha256'));
 await assertLocalDirectoryRoute(prior);
 return {lockDir,prior,scope:{...scope,session}};
}
export async function inspectAttachFlight(options){
 const {lockDir,prior}=await flightScope(options);
 return await inspectSessionFlight(lockDir,'attach')??inspectSessionFlight(prior,'attach');
}
export async function reconcileAttachFlight(options,{token}={}){
 const {lockDir,prior}=await flightScope(options);
 const current=await inspectSessionFlight(lockDir,'attach');
 return reconcileSessionFlight(current?.token===token?lockDir:prior,{kind:'attach',token});
}
export async function withAttachRegistryFlight(options,act){
 if(typeof act!=='function')throw Error('Registry callback required');
 const {lockDir,prior,scope}=await flightScope(options);
 let flight;try{flight=await acquireSessionFlight(lockDir,'attach');}catch(e){if(e.code==='SESSION_BUSY')throw e;throw fault('ATTACH_REGISTRY_UNKNOWN','Cannot establish cooperative attach lock');}
 try{
  const compatibility=await acquireSessionFlight(prior,'attach');
  try{return await act(scope);}finally{await compatibility.release();}
 }finally{await flight.release();}
}
export async function withAttachCollisionGuard(options,attach){
 if(typeof attach!=='function')throw Error('Attach callback required');
 return withAttachRegistryFlight(options,async scope=>{
  const result=await inspectAttachCollision(scope);
  if(result.state!=='absent')throw fault('ATTACH_SESSION_COLLISION','Upstream CLI session name is already registered');
  return attach(scope);
 });
}
