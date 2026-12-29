import {loadDirectPlaywright} from './direct-playwright.mjs';
import path from 'node:path';
import {Worker} from 'node:worker_threads';
import {randomUUID} from 'node:crypto';

const scenarios = Object.freeze(['kanban','canvas','booking']);
const engines = Object.freeze(['chromium','firefox','webkit']);
const modes = Object.freeze(['normal','deceptive']);
const cleanupMs = 3000;
const iso = () => new Date().toISOString();

function budget(promise, ms, label) {
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Object.assign(new Error(label),{code:'LOCAL_DEADLINE'})),ms);
 })]).finally(()=>clearTimeout(timer));
}

export function listDisposableScenarios084() {
 return {kind:'disposable-scenario-catalogue084',scenarios:[...scenarios],engines:[...engines],modes:[...modes],
  limits:'Fixed offline fixtures. Engine binary, environment and actual launch must be qualified separately.'};
}

function options084(options) {
 if(!options || typeof options!=='object'||Array.isArray(options)||
    Object.keys(options).some(key=>!['scenario','engine','disposable','mode','timeoutMs','executablePath'].includes(key))) {
  throw new TypeError('Invalid disposable scenario options.');
 }
 const {scenario,engine='chromium',disposable,mode='normal',timeoutMs=20000,executablePath}=options;
 if(disposable!==true||!scenarios.includes(scenario)||!engines.includes(engine)||!modes.includes(mode)||
    !Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>60000||
    (executablePath!==undefined&&(typeof executablePath!=='string'||!path.isAbsolute(executablePath)||engine!=='chromium'))) {
  throw new TypeError('Select a fixed fixture, engine and explicit disposable:true.');
 }
 return {scenario,engine,mode,timeoutMs,executablePath};
}

import {launchBuild} from './portable-provider.mjs';
export async function startDisposableScenario084(options, dependencies={}) {
 const selected=options084(options);
 const load=dependencies.load??(loadDirectPlaywright);
 const WorkerType=dependencies.WorkerType??Worker;
 const playwright=await load();
 let server;
 try{server=await playwright[selected.engine].launchServer({headless:true,host:'127.0.0.1',
  timeout:selected.timeoutMs,...(selected.executablePath?{executablePath:selected.executablePath}:{})});
 }catch(error){
  if(!/executable doesn't exist|executable not found|executable doesn’t exist/i.test(error?.message??''))throw error;
  const build=selected.executablePath?'explicit executable':launchBuild(playwright,selected.engine,true)??'unknown revision';
  throw Object.assign(Error('Missing '+selected.engine+' executable ('+build+'). Check the browser cache and install the matching engine from this installation’s runtime. Other revisions are not interchangeable.'),
   {code:'ENGINE_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
 }
 const id=randomUUID(),startedAt=iso();
 let worker, timer, result, closing;
 let resolveDone;
 const done=new Promise(resolve=>{resolveDone=resolve;});
 const stop=(reason='requested', evidence)=>{
  if(closing)return closing;
  closing=(async()=>{
   clearTimeout(timer);
   const cleanup={worker:'not-started',browser:'unconfirmed'};
   if(worker) {
    try{await budget(worker.terminate(),cleanupMs,'Worker stop timed out');cleanup.worker='stopped';}
    catch{cleanup.worker='unconfirmed';}
   }
   try {
    await budget(reason==='finished'?server.close():server.kill(),cleanupMs,'Browser exit timed out');
    cleanup.browser='closed';
   } catch{
    if(reason==='finished')try{await budget(server.kill(),cleanupMs,'Browser kill timed out');cleanup.browser='closed-after-force';}catch{}
   }
   const clean=cleanup.worker!=='unconfirmed'&&cleanup.browser!=='unconfirmed';
   result={kind:'disposable-scenario084',id,scenario:selected.scenario,engine:selected.engine,mode:selected.mode,
    startedAt,finishedAt:iso(),execution:reason,cleanup,
    outcome:evidence?.outcome??'unknown',...(evidence?.checks?{checks:evidence.checks}:{}),
    ...(evidence?.code?{code:evidence.code}:{}),state:clean?(reason==='finished'?'finished':reason==='failed'?'failed':'stopped'):'cleanup-unconfirmed',
    scope:'Owned browser and worker; synthetic local fixture. Observed application outcome is separate from process cleanup.'};
   resolveDone(result);
   return result;
  })();
  return closing;
 };
 try {
  worker=new WorkerType(new URL('./disposable-scenario-worker084.mjs',import.meta.url),{
   workerData:{endpoint:server.wsEndpoint(),engine:selected.engine,scenario:selected.scenario,mode:selected.mode},
   execArgv:[],
   env:Object.fromEntries(Object.entries(process.env).filter(([key])=>
    /^(SYSTEMROOT|WINDIR|PATH|HOME|USERPROFILE|TMP|TEMP|TMPDIR|LOCALAPPDATA|LANG|LC_.*)$/i.test(key)))
  });
  worker.once('message', outcome=>{void stop(outcome?.code?'failed':'finished',outcome);});
  worker.once('error', ()=>{void stop('failed',{code:'WORKER_FAILED'});});
  worker.once('exit', ()=>{void stop('failed',{code:'WORKER_EXITED'});});
  timer=setTimeout(()=>{void stop('deadline');},selected.timeoutMs);
 } catch {
  await stop('failed',{code:'WORKER_START_FAILED'});
 }
 return {id,wait:()=>done,status:()=>result??{id,state:closing?'stopping':'running'},stop:()=>stop()};
}

export async function runDisposableScenario084(options) {
 const task=await startDisposableScenario084(options);
 return task.wait();
}

export const disposableScenarios084Schemas={
 listDisposableScenarios084:{type:'object',additionalProperties:false,properties:{}},
 runDisposableScenario084:{type:'object',additionalProperties:false,required:['scenario','disposable'],properties:{
  scenario:{enum:scenarios},engine:{enum:engines},disposable:{const:true},mode:{enum:modes},
  timeoutMs:{type:'integer',minimum:100,maximum:60000}
 }}
};
export const disposableScenarios084Dispatch={listDisposableScenarios084,runDisposableScenario084};
