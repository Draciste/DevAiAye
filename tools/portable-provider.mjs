import {access} from 'node:fs/promises';
import path from 'node:path';
import {createTestState,startClosedWorldHAR} from './browser-test-state.mjs';

export const portableProviderDescription=Object.freeze({id:'playwright-disposable-test',scope:'explicit disposable local test context',engines:['chromium','firefox','webkit'],ports:['newPage','close','testState'],unavailable:['existing Chrome extension attachment','real Safari','authentication import/export'],qualification:'Implementation only; installed engine and actual launch must be checked. WebKit is not Safari.'});
// Expose the installed library's revision hint, never a user profile path.
export function expectedBuild(pw,engine){
 try{return /(?:^|[\\/])((?:chromium(?:[_-]headless[_-]shell)?|firefox|webkit)-\d+)(?:[\\/]|$)/i.exec(pw[engine].executablePath())?.[1];}
 catch{return undefined;}
}
export async function inspectPortableProvider({load=()=>import('../runtime/node_modules/playwright/index.mjs'),exists=access}={}){
 let pw;try{pw=await load();}catch{return {...portableProviderDescription,runtime:'unavailable',enginesStatus:{}};}
 const enginesStatus={};for(const name of portableProviderDescription.engines){try{const p=pw[name].executablePath();await exists(p);enginesStatus[name]={state:'executable-present',launch:'not-tested'};}catch{enginesStatus[name]={state:'unavailable',launch:'not-tested'};}}
 for(const name of portableProviderDescription.engines){
  const revision=expectedBuild(pw,name);
  if(revision)enginesStatus[name].defaultBuild=revision;
 }
 return {...portableProviderDescription,runtime:'imported',enginesStatus};
}
export async function launchPortableProvider({engine='chromium',disposable=false,headless=true,executablePath,load=()=>import('../runtime/node_modules/playwright/index.mjs')}={}){
 if(disposable!==true)throw Error('Explicit disposable:true is required');if(!portableProviderDescription.engines.includes(engine)||typeof headless!=='boolean')throw Error('Invalid engine or headless option');
 if(executablePath!==undefined&&(!path.isAbsolute(executablePath)||engine!=='chromium'))throw Error('Absolute Chromium executable path required');
 let pw;try{pw=await load();}catch{throw Object.assign(Error('Installed Playwright runtime unavailable'),{code:'RUNTIME_UNAVAILABLE'});}
 let browser;try{browser=await pw[engine].launch({headless,...(executablePath?{executablePath}:{})});}catch{throw Object.assign(Error('Browser launch unavailable for '+engine+(executablePath?' (explicit executable)':(' (Playwright default '+(expectedBuild(pw,engine)??'revision unknown')+')'))+'. Check this installation’s runtime, matching engine and system libraries. A different cached revision is insufficient.'),{code:'ENGINE_UNAVAILABLE'});}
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
