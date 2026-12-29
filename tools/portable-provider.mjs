import {inspectDirectPlaywright,loadDirectPlaywright} from './direct-playwright.mjs';
import {lstat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {createTestState,startClosedWorldHAR} from './browser-test-state.mjs';

export const portableProviderDescription=Object.freeze({id:'playwright-disposable-test',scope:'explicit disposable local test context',engines:['chromium','firefox','webkit'],ports:['newPage','close','testState'],unavailable:['existing Chrome extension attachment','real Safari','authentication import/export'],qualification:'Implementation only; installed engine and actual launch must be checked. WebKit is not Safari.'});
// Expose the installed library's revision hint, never a user profile path.
export function expectedBuild(pw,engine){
 try{
  return pw[engine].executablePath().split(/[\\/]/).reverse().find(x=>
   /^(?:chromium(?:[_-]headless[_-]shell)?|firefox|webkit)(?:_[a-z0-9-]+_special)?-\d+$/i.test(x) &&
   x.toLowerCase().startsWith(engine));
 }catch{return undefined;}
}
export function launchBuild(pw,engine,headless) {
 const revision=expectedBuild(pw,engine);
 // The usual Chromium headless launcher uses a separate shell archive, not
 // the executable returned by chromium.executablePath().
 return engine==='chromium'&&headless ? 'headless shell (see portable status, full build '+(revision??'unknown')+')' : revision;
}
async function regular(p){
 const meta=await lstat(p);
 if(!meta.isFile()||!meta.size||(process.platform!=='win32'&&!(meta.mode&0o111)))throw Error('Unavailable');
}
export async function inspectBrowserHelpers(pw,manifest,exists=regular,platform=process.platform,arch=process.arch) {
 const check=async (name,parts)=>{
  const response={owner:'Playwright browser cache',launch:'not-tested',state:'unverified'};
  const rows=manifest?.browsers?.filter(x=>x.name===name)??[];
  if(!parts||rows.length!==1||!/^\d{1,8}$/.test(rows[0].revision)||
     typeof rows[0].revision!=='string'||rows[0].revisionOverrides)return response;
  const revision=rows[0].revision;
  response.defaultBuild=name.replaceAll('-','_')+'-'+revision;
  let folder=path.dirname(pw.chromium.executablePath());
  const build=expectedBuild(pw,'chromium');
  if(!build||!/^chromium-\d+$/.test(build)||!path.isAbsolute(folder))return response;
  while(path.dirname(folder)!==folder&&path.basename(folder)!==build)folder=path.dirname(folder);
  if(path.basename(folder)!==build)return response;
  try{
   await exists(path.join(path.dirname(folder),response.defaultBuild,...parts));
   response.state='executable-present';
  }catch{response.state='unavailable';}
  return response;
 };
 const targets=new Map([['win32-x64','win64'],['win32-arm64','win64'],
  ['linux-x64','linux64'],['linux-arm64','linux-arm64'],['darwin-x64','mac-x64'],['darwin-arm64','mac-arm64']]);
 const target=targets.get(platform+'-'+arch),windows=platform==='win32';
 return {
  chromiumHeadlessShell:await check('chromium-headless-shell',target&&['chrome-headless-shell-'+target,windows?'chrome-headless-shell.exe':'chrome-headless-shell']),
  ffmpeg:await check('ffmpeg',target&&[windows?'ffmpeg-win64.exe':platform==='linux'?'ffmpeg-linux':'ffmpeg-mac']),
  ...(windows?{winldd:await check('winldd',target&&['PrintDeps.exe'])}:{}),
  basis:'Expected paths from the direct Playwright installation. Presence does not prove a launch or replace the managed media pair.'
 };
}
export async function inspectPortableProvider({load=loadDirectPlaywright,exists=regular}={}){
 let pw;try{pw=await load();}catch{return {...portableProviderDescription,runtime:'unavailable',enginesStatus:{}};}
 const enginesStatus={};for(const name of portableProviderDescription.engines){try{const p=pw[name].executablePath();await exists(p);enginesStatus[name]={state:'executable-present',launch:'not-tested'};}catch{enginesStatus[name]={state:'unavailable',launch:'not-tested'};}}
 for(const name of portableProviderDescription.engines){
  const revision=expectedBuild(pw,name);
  if(revision)enginesStatus[name].defaultBuild=revision;
 }
 let helpers;
 if(load===loadDirectPlaywright)try{
  const {coreDir}=await inspectDirectPlaywright();
  const manifest=path.join(coreDir,'browsers.json');
  const info=await lstat(manifest);
  if(!info.isFile()||info.size>256*1024)throw Error('Browser inventory unavailable');
  helpers=await inspectBrowserHelpers(pw,JSON.parse(await readFile(manifest,'utf8')),exists);
 }catch{helpers={state:'unverified'};}
 return {...portableProviderDescription,runtime:'imported',enginesStatus,...(helpers?{helpers}:{})};
}
export async function launchPortableProvider({engine='chromium',disposable=false,headless=true,executablePath,load=loadDirectPlaywright}={}){
 if(disposable!==true)throw Error('Explicit disposable:true is required');if(!portableProviderDescription.engines.includes(engine)||typeof headless!=='boolean')throw Error('Invalid engine or headless option');
 if(executablePath!==undefined&&(!path.isAbsolute(executablePath)||engine!=='chromium'))throw Error('Absolute Chromium executable path required');
 let pw;try{pw=await load();}catch{throw Object.assign(Error('Installed Playwright runtime unavailable'),{code:'RUNTIME_UNAVAILABLE'});}
 let browser;try{browser=await pw[engine].launch({headless,...(executablePath?{executablePath}:{})});}catch{throw Object.assign(Error('Browser launch unavailable for '+engine+(executablePath?' (explicit executable)':(' (Playwright default '+(launchBuild(pw,engine,headless)??'revision unknown')+')'))+'. Check this installation’s runtime, matching engine and system libraries. A different cached revision is insufficient.'),{code:'ENGINE_UNAVAILABLE'});}
 let state='open',closing;
 const close=()=>{
  if(state==='closed')return Promise.resolve({closed:true});if(closing)return closing;
  state='closing';closing=Promise.resolve().then(()=>browser.close()).then(()=>{state='closed';return {closed:true};},cause=>{state='unknown';throw Object.assign(Error('Portable browser close failed; closure is unknown and may be retried'),{code:'PORTABLE_CLOSE_UNKNOWN',closureState:'unknown',effectUnknown:true,retryAllowed:true,cause});}).finally(()=>{closing=undefined;});return closing;
 };
 let context;try{context=await browser.newContext({serviceWorkers:'block'});}catch(cause){
  try{await close();}catch(cleanupCause){throw Object.assign(Error('Portable context creation failed and browser closure is unknown; retry only this owned browser cleanup'),{code:'PORTABLE_STARTUP_CLOSE_UNKNOWN',closureState:'unknown',effectUnknown:true,retryAllowed:true,cause,cleanupCause,close,recovery:{scope:'the browser created by this launch attempt only',action:'error.close()',newContextAllowed:false}});}
  throw Object.assign(Error('Portable context creation failed; owned browser closure completed'),{code:'PORTABLE_CONTEXT_FAILED',closureState:'closed',effectUnknown:false,retryAllowed:false,cause});
 }
 return {description:portableProviderDescription,engine,async newPage(){if(state!=='open')throw Error('Provider is '+state);const page=await context.newPage();return {page,testState:createTestState(page),startHARReplay:options=>startClosedWorldHAR(page,{...options,disposable:true})};},close};
}




export {startDisposableScenario084,runDisposableScenario084,listDisposableScenarios084} from './disposable-scenarios084.mjs';
