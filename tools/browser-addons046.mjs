import {scriptValue} from './script-data.mjs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {lstat,realpath,opendir,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createOperation,updateOperation} from './operation-journal.mjs';
import {analyzeAddonInterference046,addonInterference046Schema} from './addon-interference046.mjs';
const req=createRequire(new URL('../runtime/package.json',import.meta.url)),Ajv=req('ajv'),ajv=new Ajv({strict:false});
const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const id={type:'string',pattern:'^[a-p]{32}$'},str={type:'string',minLength:1,maxLength:4096};
export const addon046Schemas={
 addonInterference:obj({traceHandle:{type:'object'},acknowledgeCost:{const:true},after:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:1000},inventory:addonInterference046Schema.properties.inventory,maxItems:addonInterference046Schema.properties.maxItems,maxBytes:addonInterference046Schema.properties.maxBytes},['traceHandle','acknowledgeCost']),
 addonInventory:obj({addonId:id,full:{type:'boolean'},maxItems:{type:'integer',minimum:1,maximum:200},maxBytes:{type:'integer',minimum:4096,maximum:262144}}),
 addonOperation:obj({addonId:id,operation:{enum:['enable','disable','uninstall']},expectedVersion:{type:'string',minLength:1,maxLength:128},acknowledgeImpact:{const:true},id:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'}},['addonId','operation','expectedVersion','acknowledgeImpact','id'])
};
export const addonOfflineSchemas={analyzeAddonInterference:addonInterference046Schema,inspectAddonManifest:obj({directory:str},['directory']),scanAddonDirectory:obj({directory:str,maxItems:{type:'integer',minimum:1,maximum:200},maxBytes:{type:'integer',minimum:4096,maximum:1048576}},['directory'])};
const validators=Object.fromEntries(Object.entries({...addon046Schemas,...addonOfflineSchemas}).map(([k,s])=>[k,ajv.compile(s)]));
function valid(n,o){if(!validators[n](o))throw Object.assign(Error('Invalid '+n+' options'),{code:'INVALID_REQUEST',dispatch:'not-attempted'});}
// Executes in the existing extension's own welcome context. No privilege request.
export async function addonRuntime046(p){
 const selfId=chrome.runtime.id,manifest=chrome.runtime.getManifest();
 const grants=await chrome.permissions.getAll();const managementGranted=grants.permissions?.includes('management')===true;
 const callable=n=>typeof chrome.management?.[n]==='function';
 const cleanURL=s=>{try{const u=new URL(s);if(!['https:','http:','chrome-extension:'].includes(u.protocol))return null;u.username='';u.password='';u.search='';u.hash='';return u.href.slice(0,2048);}catch{return null;}};
 const compact=e=>({id:e.id,name:String(e.name||'').slice(0,256),version:String(e.version||'').slice(0,128),enabled:typeof e.enabled==='boolean'?e.enabled:null,installType:e.installType??null,mayDisable:e.mayDisable??null,disabledReason:e.disabledReason??null,optionsUrl:cleanURL(e.optionsUrl),permissionsCount:Array.isArray(e.permissions)?e.permissions.length:null,hostPermissionsCount:Array.isArray(e.hostPermissions)?e.hostPermissions.length:null,...(p.full?{permissions:Array.isArray(e.permissions)?e.permissions.slice(0,128):[],hostPermissions:Array.isArray(e.hostPermissions)?e.hostPermissions.slice(0,128):[],permissionsTruncated:Array.isArray(e.permissions)&&e.permissions.length>128,hostPermissionsTruncated:Array.isArray(e.hostPermissions)&&e.hostPermissions.length>128}:{})});
 const capabilities={managementGranted,inventory:managementGranted&&callable('getAll'),changeEnabled:managementGranted&&callable('setEnabled'),uninstall:managementGranted&&callable('uninstall'),install:'no-general-management-install-API',otherExtensionStorage:'not-exposed-by-management',scope:'current profile; runtime permissions enforced by browser'};
 if(p.action==='inventory'){
  let items=[],scope='bridge-self-only';
  if(managementGranted&&callable('getAll')){items=p.addonId?[await chrome.management.get(p.addonId)]:await chrome.management.getAll();scope=p.addonId?'selected-addon':'current-profile';}
  else if(!p.addonId||p.addonId===selfId){try{items=[await chrome.management.getSelf()];}catch{items=[{id:selfId,name:manifest.name,version:manifest.version,permissions:grants.permissions,hostPermissions:grants.origins}];}}
  let diagnostic={state:'not-requested'};if(p.full&&p.addonId){try{const all=await chrome.debugger.getTargets();const matching=all.filter(t=>typeof t.url==='string'&&t.url.startsWith('chrome-extension://'+p.addonId+'/'));diagnostic={state:'observed',targets:matching.slice(0,64).map(t=>({type:t.type,attached:t.attached})),truncated:matching.length>64,meaning:'No target is not proof of failure; MV3 workers can sleep. A target is not proof the extension works.'};}catch{diagnostic={state:'unavailable'};}}
  const selected=[];let used=0;for(const item of items){const row=compact(item),bytes=new TextEncoder().encode(JSON.stringify(row)).length;if(selected.length>=p.maxItems||used+bytes>p.maxBytes-2048)break;selected.push(row);used+=bytes;}
  const result={kind:'addon-inventory',scope,capabilities,diagnostic,items:selected,coverage:{available:items.length,returned:selected.length,truncated:selected.length<items.length,meaning:'Enabled/installed state is not proof that an add-on works. Native inventory acquires all entries before bounded output.'},bridge:{id:selfId,version:manifest.version,incognitoAllowed:await chrome.extension.isAllowedIncognitoAccess(),fileSchemeAllowed:await chrome.extension.isAllowedFileSchemeAccess()},limitation:scope==='bridge-self-only'?'No management permission; other add-ons are unknown, not absent. Use explicit local manifest inventory or normal browser extension manager.':null};
   const size=()=>new TextEncoder().encode(JSON.stringify(result)).length;
   while(result.items.length&&size()>p.maxBytes){result.items.pop();result.coverage.returned=result.items.length;result.coverage.truncated=true;}
   if(size()>p.maxBytes)throw Error('Add-on inventory metadata exceeds maxBytes');
   return result;
 }
 if(p.addonId===selfId)throw Error('Refusing to disable/uninstall this control bridge through itself');
 if(!managementGranted||!callable('get'))throw Error('Management permission/API unavailable; no change attempted');
 const before=await chrome.management.get(p.addonId);if(before.version!==p.expectedVersion)throw Error('Add-on version changed; no change attempted');if(before.mayDisable===false)throw Error('Add-on is managed; no change attempted');
 if(p.operation==='uninstall'){await chrome.management.uninstall(p.addonId,{showConfirmDialog:true});const remaining=await chrome.management.getAll();return {state:remaining.some(x=>x.id===p.addonId)?'unconfirmed':'removed',addonId:p.addonId};}
 await chrome.management.setEnabled(p.addonId,p.operation==='enable');const after=await chrome.management.get(p.addonId);return {state:after.enabled===(p.operation==='enable')?'confirmed':'unconfirmed',addonId:p.addonId,enabled:after.enabled};
}
async function run(c,tabId,p){return c.run(await c.targetCode(tabId,`return welcome.evaluate(${addonRuntime046.toString()},${scriptValue(p)});`));}
export const addon046Methods={
 async addonInterference(tabId,o){valid('addonInterference',o);if(o.traceHandle.tabId!==tabId)throw Object.assign(Error('Same-target network trace required'),{code:'ADDON_TRACE_TARGET_MISMATCH',dispatch:'not-attempted'});const trace=await this.readNetworkTrace(o.traceHandle,{after:o.after??0,limit:o.limit??128,acknowledgeCost:o.acknowledgeCost});return analyzeAddonInterference046({trace,...(o.inventory?{inventory:o.inventory}:{}),...(o.maxItems!==undefined?{maxItems:o.maxItems}:{}),...(o.maxBytes!==undefined?{maxBytes:o.maxBytes}:{})});},
 async addonInventory(tabId,o={}){valid('addonInventory',o);return run(this,tabId,{action:'inventory',maxItems:100,maxBytes:65536,full:false,...o});},
 async addonOperation(tabId,o){valid('addonOperation',o);const before=await this.addonInventory(tabId,{addonId:o.addonId});const item=before.items.find(x=>x.id===o.addonId);if(!before.capabilities.managementGranted||!item)throw Object.assign(Error('Management access unavailable for selected add-on'),{code:'ADDON_MANAGEMENT_UNAVAILABLE',dispatch:'not-attempted'});if(before.bridge.id===o.addonId||item.version!==o.expectedVersion||item.mayDisable===false)throw Object.assign(Error('Bridge, managed add-on or version mismatch; no change attempted'),{code:'ADDON_TARGET_MISMATCH',dispatch:'not-attempted'});
 const dir=path.join(this.dir,'operations'),connection=await this.info();let op=await createOperation(dir,{id:o.id,identity:{session:this.session,browser:'chrome-extension',tab:String(tabId),document:connection.connectionDocument},summary:'Add-on '+o.operation+' '+o.addonId});op=await updateOperation(dir,op.id,{expectedRevision:op.revision,state:'dispatched'});
 try{const result=await run(this,tabId,{action:'change',...o});const state=['confirmed','removed'].includes(result.state)?'confirmed':'unknown';await updateOperation(dir,op.id,{expectedRevision:op.revision,state});return {...result,operationId:op.id,effectUnknown:state==='unknown'};}catch(e){await updateOperation(dir,op.id,{expectedRevision:op.revision,state:'unknown'}).catch(()=>{});throw Object.assign(Error('Add-on change rejected or outcome unknown; inspect current inventory before retrying. Browser confirmation may be required.'),{code:'ADDON_CHANGE_UNCERTAIN',effectUnknown:true,operationId:op.id});}
 }
};
async function readOwnedManifest(root){
 const file=path.join(root,'manifest.json'),before=await lstat(file);if(before.isSymbolicLink()||!before.isFile()||before.size>1048576)throw Error('Manifest must be a bounded regular file inside selected directory');
 const f=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));try{const start=await f.stat();if(start.dev!==before.dev||start.ino!==before.ino||start.size!==before.size||start.mtimeMs!==before.mtimeMs)throw Error('Manifest changed before reading');const b=Buffer.alloc(start.size+1);let n=0;while(n<b.length){const r=await f.read(b,n,b.length-n,null);if(!r.bytesRead)break;n+=r.bytesRead;}const end=await f.stat(),current=await lstat(file);if(n!==start.size||end.size!==start.size||end.mtimeMs!==start.mtimeMs||end.ctimeMs!==start.ctimeMs||current.isSymbolicLink()||current.dev!==start.dev||current.ino!==start.ino)throw Error('Manifest changed during reading');return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));}finally{await f.close();}
}
export async function inspectAddonManifest(o){valid('inspectAddonManifest',o);const root=await realpath(o.directory),m=await readOwnedManifest(root);if(!m||typeof m!=='object'||Array.isArray(m))throw Error('Invalid manifest object');
 const notes=[],files=[],omitted={};
 const add=x=>{
  if(typeof x!=='string')return;
  if(x.length>4096){omitted.referenceLength=(omitted.referenceLength??0)+1;return;}
  if(files.length>=128){omitted.totalReferences=(omitted.totalReferences??0)+1;return;}
  files.push(x);
 };
 const prefix=(a,n,key)=>{
  if(!Array.isArray(a))return [];
  if(a.length>n)omitted[key]=(omitted[key]??0)+a.length-n;
  return a.slice(0,n);
 };
 add(m.background?.service_worker);add(m.options_page);add(m.options_ui?.page);add(m.action?.default_popup);
 prefix(Object.values(m.icons||{}),32,'icons').forEach(add);
 for(const entry of prefix(m.content_scripts,64,'contentScripts')){
  prefix(entry?.js,64,'scriptReferences').forEach(add);
  prefix(entry?.css,64,'styleReferences').forEach(add);
 }
 const permissions=prefix(m.permissions,128,'permissions').filter(x=>typeof x==='string'),
  hosts=prefix(m.host_permissions,128,'hostPermissions').filter(x=>typeof x==='string');
 if(m.manifest_version!==3)notes.push('Not Manifest V3; target browser compatibility must be checked');if(hosts.includes('<all_urls>')||hosts.includes('*://*/*'))notes.push('Broad host access declared; review necessity, not a finding of malicious behavior');for(const k of ['debugger','management','nativeMessaging','cookies','proxy'])if(permissions.includes(k))notes.push('Sensitive declared capability: '+k);
 const referenced=[];for(const f of [...new Set(files)]){const dest=path.resolve(root,f),rel=path.relative(root,dest);if(path.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+path.sep)){referenced.push({path:f,state:'outside-root'});continue;}try{const real=await realpath(dest),r=path.relative(root,real);if(path.isAbsolute(r)||r==='..'||r.startsWith('..'+path.sep)){referenced.push({path:f,state:'outside-root'});continue;}referenced.push({path:f,state:(await lstat(real)).isFile()?'present':'not-file'});}catch{referenced.push({path:f,state:'missing-or-unreadable'});}}
 return {kind:'addon-manifest-inspection',name:typeof m.name==='string'?m.name.slice(0,256):null,version:typeof m.version==='string'?m.version.slice(0,128):null,manifestVersion:m.manifest_version??null,permissions,hostPermissions:hosts,referenced,notes,coverage:{maxReferences:128,referenceLimitReached:Object.keys(omitted).some(k=>!['permissions','hostPermissions'].includes(k)),omitted,executedCode:false,runtime:'not-checked',meaning:'Selected manifest fields/files only; no complete schema/code/security audit, no active-installed-state or newest-version proof.'}};
}
export async function scanAddonDirectory(o){
 valid('scanAddonDirectory',o);
 const root=await realpath(o.directory),maxItems=o.maxItems??100,maxBytes=o.maxBytes??262144;
 const maxDirectoryEntries=Math.max(256,maxItems*12);
 const result={kind:'addon-local-files',items:[],errors:[],coverage:{truncated:false,activeVersion:'unknown',enabled:'unknown',visitedVersions:0,directoryEntries:0,maxDirectoryEntries,reason:null,meaning:'Files present only; includes old versions. No profile Preferences, cookies or add-on storage read.'}};
 const coverage=result.coverage;
 const stop=reason=>{coverage.truncated=true;coverage.reason=reason;};
 const nextEntry=()=>{
  if(coverage.directoryEntries>=maxDirectoryEntries){stop('directory-entry-budget');return false;}
  coverage.directoryEntries++;return true;
 };
 const add=(bucket,row)=>{
  result[bucket].push(row);
  if(Buffer.byteLength(JSON.stringify(result))<=maxBytes-128)return true;
  result[bucket].pop();stop('byte-budget');return false;
 };
 inventory:for await(const entry of await opendir(root)){
  if(!nextEntry())break;
  if(!entry.isDirectory()||!(/^[a-p]{32}$/).test(entry.name))continue;
  const directory=path.join(root,entry.name);
  let versions;try{versions=await opendir(directory);}catch{if(!add('errors',{id:entry.name,state:'version-directory-unreadable'}))break;continue;}
  for await(const version of versions){
   if(!nextEntry())break inventory;
   if(!version.isDirectory())continue;
   if(coverage.visitedVersions>=maxItems){stop('version-budget');break inventory;}
   coverage.visitedVersions++;
   let row;
   try{
    const selected=await realpath(path.join(directory,version.name)),relative=path.relative(root,selected);
    if(!relative||path.isAbsolute(relative)||relative==='..'||relative.startsWith('..'+path.sep))throw Error('Version outside selected root');
    const report=await inspectAddonManifest({directory:selected});
    row={id:entry.name,directoryVersion:version.name,name:report.name,version:report.version,manifestVersion:report.manifestVersion,notes:report.notes,referenceProblems:report.referenced.filter(x=>x.state!=='present'),coverage:report.coverage};
   }catch{if(!add('errors',{id:entry.name,state:'unreadable-or-no-manifest'}))break inventory;continue;}
   if(!add('items',row))break inventory;
  }
 }
 return result;
}
export const addonOfflineDispatch={inspectAddonManifest,scanAddonDirectory,analyzeAddonInterference:analyzeAddonInterference046};
