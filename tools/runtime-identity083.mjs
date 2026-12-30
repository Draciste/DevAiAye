import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {lstatSync,openSync,fstatSync,readSync,closeSync,realpathSync} from 'node:fs';
import {parseJSON066} from './data-boundary066.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),version=createRequire(import.meta.url)('../RELEASE.json').version;
// Pointer shape and limit mirror the stable launcher. The release is also
// usable standalone, where the stable launcher module may be absent.
function selector(file,managed,portable){
 const maxBytes=1024;
 let fd;
 try{
  if(!lstatSync(file).isFile())throw Error('selector is not a regular file');
  fd=openSync(file,'r');
  const info=fstatSync(fd);
  if(!info.isFile()||info.size>maxBytes)throw Error('size');
  const data=Buffer.alloc(maxBytes+1),n=readSync(fd,data,0,data.length,0);
  if(n!==info.size||n>maxBytes)throw Error('changed');
  let x=parseJSON066(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n)),{maxBytes,maxDepth:4,phase:'input'});
  if(portable){
   if(x?.schema!==1||x.repository!=='Draciste/DevAiAye'||typeof x.rollbackHold!=='boolean'||!(x.previous===null||/^\d+\.\d+\.\d+$/.test(x.previous)))throw Error('managed selector shape');
   x={schema:1,version:x.active,originProtocol:1};
  }
  if(!x||typeof x!=='object'||Array.isArray(x)||x.schema!==1||typeof x.version!=='string'||!/^\d+\.\d+\.\d+$/.test(x.version)||Object.keys(x).some(k=>!['schema','version','originProtocol'].includes(k))||(Object.hasOwn(x,'originProtocol')&&x.originProtocol!==1))throw Error('shape');
  if(managed&&x.originProtocol!==1)throw Error('Managed selector requires origin protocol 1');
  return {state:'observed',version:x.version,...(x.originProtocol===undefined?{}:{originProtocol:x.originProtocol}),matchesRunningVersion:x.version===version,launchReadiness:'selector-only'};
 }catch(e){
  return {state:e.code==='ENOENT'?(managed?'required-selector-missing':'not-managed'):'unavailable',meaning:e.code==='ENOENT'?'No selector exists at the supported installation boundary.':'Selection metadata could not be read as a bounded valid selector; no fallback version was invented.'};
 }finally{if(fd!==undefined)closeSync(fd);}
}
// Compare release stamps, lock bytes and installed version metadata separately.
// An installation can drift while an older process is still serving requests.
function sample(file,maxBytes){
 let fd;
 try{
  const pathName=path.join(root,file);
  if(!lstatSync(pathName).isFile())return null;
  fd=openSync(pathName,'r');
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>maxBytes)return null;
  const bytes=Buffer.alloc(stat.size+1);
  return readSync(fd,bytes,0,bytes.length,0)===stat.size?bytes.subarray(0,stat.size):null;
 }catch{return null;}
 finally{if(fd!==undefined)closeSync(fd);}
}
function dependencies(){
 const revision=sample('RELEASE-REVISION',128)?.toString().trim();
 const lock=sample('runtime/package-lock.json',4194304);
 const digest=value=>createHash('sha256').update(value).digest('hex');
 const observation={revision:/^[a-f0-9]{40}$/.test(revision??'')?revision:null,
  runtimeLockSHA256:lock?digest(lock):null,installedVersionsSHA256:null,
  scope:'Current on-disk release stamp, runtime lock bytes and direct dependency version metadata. No file verification or loaded module attestation.'};
 try{
  const declared=JSON.parse(sample('runtime/package.json',65536).toString()).dependencies;
  const names=Object.keys(declared).sort();
  if(!names.length||names.length>128)return observation;
  const versions=[];
  for(const name of names){
   if(!/^(?:@[a-z0-9_-][a-z0-9_.-]*\/)?[a-z0-9_-][a-z0-9_.-]*$/.test(name))return observation;
   const meta=JSON.parse(sample('runtime/node_modules/'+name+'/package.json',131072).toString());
   if(meta.name!==name||typeof meta.version!=='string'||!meta.version)return observation;
   versions.push([name,meta.version]);
  }
  observation.installedVersionsSHA256=digest(JSON.stringify(versions));
 }catch{/* An absent optional installation is not an identity. */}
 return observation;
}
// Deliberately on demand: no environment/config/credential dump or automatic probing.
export function runtimeIdentity083(){
 const stable=process.env.DEVAIAYE_PREVIOUS_INSTALLATION,managed=typeof stable==='string'&&path.isAbsolute(stable);
 const portable=managed&&root===path.join(stable,'releases',version)&&process.env.DEVAIAYE_MANAGED_RELEASES_ROOT===path.dirname(root);
 const record=portable?'managed.json':'ACTIVE_RELEASE.json';
 const observed=selector(path.join(managed?stable:root,record),managed,portable);
 const reconnectRequired=observed.state==='observed'?!observed.matchesRunningVersion:null;
 return {kind:'runtime-identity083',reconnectRequired,running:{version,sourceRoot:root},build:dependencies(),selection:{...observed,record,checkedAt:new Date().toISOString(),basis:'Current on-disk selector structure only. Starting a process also validates selected sibling files.'},lifetime:'Running version and source root are fixed for this loaded module graph. A changed selector applies to future processes; no hot reload or retained-result migration.',scope:'Local installation identity only; no browser contact, permission check, environment dump or model call.'};
}

// Check only the trusted sibling loader. An installation hint grants no authority
// to import code from another location.
export async function connectionReleaseStatus083(){
 const loaded=version,stable=process.env.DEVAIAYE_PREVIOUS_INSTALLATION;
 if(!stable)return {loaded,selection:'not-managed'};
 const {selection}=runtimeIdentity083();
 if(!path.isAbsolute(stable)||selection.state!=='observed')return {loaded,selection:'unverified'};
 if(selection.record==='managed.json'){
  try{
   const releases=path.join(stable,'releases'),target=path.join(releases,selection.version);
   if(realpathSync(target)!==target)throw Error('unexpected release path');
   const {json}=await import('./update/core.mjs');
   const receipt=await json(path.join(stable,'maintenance','qualified',selection.version+'.json'));
   const metadata=await json(path.join(target,'RELEASE.json'));
   if(receipt.version!==selection.version||metadata.version!==selection.version||metadata.sessionOriginsVersion!==1)throw Error('unqualified');
   return {loaded,selected:selection.version,selection:selection.matchesRunningVersion?'current':'restart-required',...(!selection.matchesRunningVersion?{next:'Finish this session in its creating release. Start a new client to use the selected version.'}:{})};
  }catch{return {loaded,selected:selection.version,selection:'unverified'};}
 }
 const loader=new URL('../../../playwright-existing-chrome/bin/release-loader.mjs',import.meta.url);
 const expected=fileURLToPath(new URL('..',loader));
 if(path.resolve(stable)!==path.resolve(expected))return {loaded,selected:selection.version,selection:'selector-only'};
 try{
  const {selectedRoot}=await import(loader.href);
  const selected=path.basename(await selectedRoot(expected));
  if(selected!==selection.version)return {loaded,selection:'unverified'};
  if(selected===loaded)return {loaded,selected,selection:'current'};
  return {loaded,selected,selection:'restart-required',next:'Reconcile and detach this session, then reconnect through a fresh stable DevAiAye process.'};
 }catch{return {loaded,selected:selection.version,selection:'unverified'};}
}
