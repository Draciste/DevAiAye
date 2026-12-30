import {browserMcpInputSchema085,validateBrowserAction085} from './browser-entry-contract085.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
import {createConventions078,conventionsSchema078} from './conventions078.mjs';
import {createBoundedStdioOutput067} from './stdio-output067.mjs';
import {captureFeedback076,appendMCPFeedback076} from './feedback076.mjs';
import {OUTPUT_CONVENTIONS066} from './value-context066.mjs';
import {inspectData066,dataProperty066} from './data-boundary066.mjs';
import {createStdioGuard066} from './stdio-guard066.mjs';
import {developerRegistry,originalHandleRecovery,validateDeveloperRequest} from './developer-features.mjs';
import {describeCatalogue,catalogueInputSchema} from './function-catalogue.mjs';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {serverSdk} from './mcp-runtime.mjs';
import {BrowserAccess,DEVAIAYE_VERSION,withBrowserAdmission} from './browser-access.mjs';
import {mcpErrorResult} from './mcp-result.mjs';
import {createResultDelivery,resultDeliveryPolicySchema,validateResultDeliveryPolicy} from './result-delivery049.mjs';
import {resultToolSchema} from './result-query050.mjs';
import {describeParityContract,parityQuerySchema} from './parity-contract.mjs';
import {sharedShutdown077} from './connection077.mjs';
import {observationUsage082} from './observation082.mjs';
import {localArtifactDispatch as parityArtifactDispatch} from './local-dispatch.mjs';
import {closeAllTraceViewers} from './local-trace-viewer.mjs';
import {cachedStatus,monitor,startup} from './update/notice.mjs';
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const sdk=await serverSdk();
const {Server,StdioServerTransport,JSONRPCMessageSchema}=sdk;
const clients=new Map();
// A session transition and its operations share a gate, but unrelated sessions
// continue independently. Never remove a later client on an earlier completion.
const sessionCalls=new Map();
const captureReceipts=new WeakMap();
const operationReceipts=new WeakMap();
let stopping=false;
function enterSession({session,action,request,tabId,interactiveConsent}){
 if(stopping)throw Object.assign(Error('Server is stopping'),{code:'SESSION_STOPPING',dispatch:'not-attempted',effectUnknown:false});
 const blocker=sessionCalls.get(session);
 if(blocker)throw Object.assign(Error('Session has an operation in flight; wait for that operation before explicitly retrying'),{
  code:'SESSION_BUSY',dispatch:'not-attempted',effectUnknown:false,blockingOperation:blocker
 });
 const operation={action,id:randomUUID(),startedAt:new Date().toISOString()};
 if(action==='attach')operation.admission=interactiveConsent===true?'interactive-requested':'automatic-requested';
 if(action==='dev'&&typeof request?.method==='string'&&Object.hasOwn(developerRegistry,request.method))operation.method=request.method;
 if(Number.isSafeInteger(tabId)&&tabId>=0)operation.tabId=tabId;
 sessionCalls.set(session,operation);
 return ()=>{if(sessionCalls.get(session)===operation)sessionCalls.delete(session);};
}
const sessionProviders=new WeakMap();
function sessionStatus(session){
 const current=clients.get(session),operation=sessionCalls.get(session);
 const attempt=current?.attachAttempt077;
 return {kind:'mcp-session-status',state:operation?'busy':current?'idle':'unattached',
  scope:'This MCP process and named session',provider:sessionProviders.get(current)??'unverified',operation:operation?{...operation}:null,
  concurrency:'One ordinary operation per named session. Other sessions may share the same browser and profile.',
  ...(!current&&!operation?{recovery:'No session is recorded in this process. This does not establish that a previous process closed its browser tabs. Check the original session receipts and owned-target inventory.'}:{}),
  attachment:attempt?{phase:attempt.phase??'unknown',state:attempt.state,consentPrompt:'unverified'}:null,
  lastOperation:current?operationReceipts.get(current)??null:null,
  lastCapture:current?captureReceipts.get(current)??null:null};
}
function failedCapture(client,method,tabId,startedAt,error){
 const outcome=mcpErrorResult(error);
 captureReceipts.set(client,{method,tabId,startedAt,finishedAt:new Date().toISOString(),state:'failed',
  code:outcome.code,dispatch:outcome.dispatch,effectUnknown:outcome.effectUnknown,diagnostic:outcome.diagnostic});
}
async function browserCapture(client,tabId,request,signal){
 const {method}=request,startedAt=new Date().toISOString();
 try{
  const result=await client.developerFeature(tabId,request,{signal});
  captureReceipts.set(client,{method,tabId,startedAt,finishedAt:new Date().toISOString(),
   state:'completed',output:result.output,bytes:result.bytes,sha256:result.sha256});
  return result;
 }catch(error){
  failedCapture(client,method,tabId,startedAt,error);
  throw error;
 }
}
const delivery=createResultDelivery();
const conventions=createConventions078();
let updateNotice=null;
let stopUpdateMonitor=()=>{},monitoring;
function startMonitor(deliver,initial){
 monitoring??=monitor(deliver,initial).then(stop=>{
  stopUpdateMonitor=stop;
  if(stopping)stop();
 }).catch(()=>{});
 return monitoring;
}
function makeServer({era='legacy'}={}){
 const server=new Server({name:'devaiaye',version:DEVAIAYE_VERSION},{capabilities:era==='legacy'?{tools:{},logging:{}}:{tools:{}}});
 let allowUpdateLog=true;
 if(era==='legacy')server.setRequestHandler(sdk.level,async({params})=>{
  allowUpdateLog=['debug','info','notice'].includes(params.level);
  if(allowUpdateLog)await stopUpdateMonitor.refresh?.();
  return {};
 });
 server.oninitialized=async()=>{
  if(era==='legacy')await startMonitor(note=>allowUpdateLog&&!stopping?
    server.sendLoggingMessage({level:'notice',logger:'updates',data:note}):false,updateNotice);
 };
 // Modern stdio can serve a call without initialize or discover. Only start
 // delivery after a regular modern request. Discovery alone may fall back.
 const active=()=>{
  if(era==='modern'&&!stopping)void startMonitor(note=>{
   if(!allowUpdateLog||stopping)return false;
   return new Promise((resolve,reject)=>process.stderr.write(
    JSON.stringify({notice:note,product:'DevAiAye'})+'\n',error=>error?reject(error):resolve(true)));
  });
 };
 server.setRequestHandler(sdk.list,async()=>{active();return {tools};});
 server.setRequestHandler(sdk.call,async({params},ctx)=>{
  active();
  return callTool(params,sdk.generation===2?ctx.mcpReq.signal:ctx.signal,era);
 });
 return server;
}
const tools=[{name:'devaiaye_catalog',description:'Small task-family index by default; bounded search/list, exact route and schema detail on demand. full=true is HIGH OUTPUT. No browser access.',inputSchema:catalogueInputSchema},{name:'devaiaye_schema',description:'Small index or one exact JSON input contract by unique bare name or qualified schema ID, including catalogue invoke.mcp.schemaId; full=true lists typed contracts when method is omitted. No browser action.',inputSchema:structuredClone(parityQuerySchema)},
 {name:'devaiaye_browser',description:'Existing Chrome session: attach, open or close an owned page, release a borrowed claim, run a dev method or detach. Await each ordinary call on the same session, even across tabs. Overlap returns SESSION_BUSY without dispatch. sessionStatus observes the original operation during a call. Separate sessions can overlap and may share profile and focus. Inspect actions with devaiaye_schema. Requires current authorization.',inputSchema:browserMcpInputSchema085()},
 {name:'devaiaye_artifact',description:'Read installed documentation with readGuide, or use local artifacts and explicitly selected browser diagnostics. Consult method schema: Lighthouse and heap capture contact an authorized provider and can affect it; offline analysis does not.',inputSchema:{type:'object',required:['method','request'],properties:{method:{enum:Object.keys(parityArtifactDispatch)},request:{type:'object'}},additionalProperties:false}}];
tools.push({name:'devaiaye_result',description:'Retained output: show process retention usage (mode:stats), read original JSON chunks, inspect shape, select path/fields/filter with bounded paging, export complete JSON to explicit fresh local output, or release. No operation replay/browser call. Process-local 10-minute TTL. Queries parse the retained JSON locally; full original remains available.',inputSchema:resultToolSchema});
tools.push({name:'devaiaye_update_status',description:'Read cached product and dependency versions and notification decisions. No network or browser access.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,openWorldHint:false}});
// Selection concerns delivery of this result only; methods still own acquisition limits.
for(const tool of tools){tool.inputSchema.properties.delivery=resultDeliveryPolicySchema;tool.inputSchema.properties.conventions=conventionsSchema078;}
const Ajv=req('ajv'),ajv=new Ajv({strict:false});const validators=new Map(tools.map(t=>[t.name,ajv.compile(t.inputSchema)]));
let refreshStarted=false;
const activeRequests=new Set();
const regularCapacity=4;
async function callTool(params,signal,era){
 return appendMCPFeedback076(await captureFeedback076(async()=>{
 const argsForLimit=dataProperty066(params,'arguments');
 const toolName=dataProperty066(params,'name');
 // Local status is synchronous after validation and never enters the browser gate.
 const isStatus=toolName==='devaiaye_browser'&&dataProperty066(argsForLimit,'action')==='sessionStatus';
 if(activeRequests.size>=regularCapacity+(isStatus?1:0))return {isError:true,content:[{type:'text',text:JSON.stringify({code:'REQUEST_CAPACITY',dispatch:'not-attempted',effectUnknown:false,error:'Four regular tool calls are already active; await completion before an explicit retry.'})}]};
 const {promise,resolve}=Promise.withResolvers();
 if(stopping||signal.aborted)return {isError:true,content:[{type:'text',text:JSON.stringify({code:'REQUEST_NOT_ADMITTED',dispatch:'not-attempted',effectUnknown:false})}]};
 activeRequests.add(promise);
 try{
  const methodForLimit=dataProperty066(argsForLimit,'method');
  const revisionRequest=toolName==='devaiaye_artifact'&&['exchangeSnapshot074','reconstructSnapshot074'].includes(methodForLimit);
  try{inspectData066(params,{phase:'input',...(revisionRequest?{maxDepth:70}:{})});}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
  const rawArgs=params.arguments??{},validate=validators.get(params.name);if(!validate||!validate(rawArgs)){
   const error=schemaFailure082(validate?.errors,{method:params.name,code:'INVALID_MCP_INPUT'});
   if(params.name==='devaiaye_catalog'&&rawArgs.id!==undefined&&rawArgs.full===true){
    error.diagnostic.field='full';
    error.diagnostic.next='Request detail using id alone. For a full listing omit id, offset and limit.';
    error.message+=' Field full cannot be true with id. '+error.diagnostic.next;
   }
   if(params.name==='devaiaye_browser'&&rawArgs.action==='close'){
    error.diagnostic.next='Check the original claim. Use closeOwned for an owned tab or release for a borrowed claim.';
    error.message+=' '+error.diagnostic.next;
   }
   if(params.name==='devaiaye_browser'&&rawArgs.action==='dev'&&typeof rawArgs.request?.method==='string'&&
      Object.keys(rawArgs.request).some(key=>!['method','options','handle'].includes(key))){
    error.diagnostic.next='Place browser method arguments inside request.options, alongside request.method. Inspect the exact method schema.';
    error.message+=' '+error.diagnostic.next;
   }
   throw error;
  }
  let result;
  const {delivery:deliveryPolicy,conventions:conventionsOptions,...a}=rawArgs;
  const conventionMode=conventions.accept(conventionsOptions);
  if(params.name==='devaiaye_browser'){
   validateBrowserAction085(a);
   if(a.action==='dev'){
    const startedAt=new Date().toISOString();
    try{validateDeveloperRequest(a.request,a.tabId);}catch(error){
     error.dispatch='not-attempted';error.effectUnknown=false;
     // Keep the latest attempt visible on its actual claim. A malformed
     // parallel call must not replace the receipt for an in-flight capture.
     const current=clients.get(a.session);
     if(['captureVisual','captureParityVisual'].includes(a.request?.method)&&!sessionCalls.has(a.session)&&
        current?.attachAttempt077?.state==='ready'&&current.leases.has(a.tabId)){
      failedCapture(current,a.request.method,a.tabId,startedAt,error);
     }
     throw error;
    }
   }
  }
  if(a.verifyAbsent!==undefined&&a.action!=='closeOwned')throw Object.assign(Error('verifyAbsent applies only to closeOwned'),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false});
  if((a.interactiveConsent!==undefined||a.timeoutMs!==undefined)&&a.action!=='attach')throw Object.assign(Error('interactiveConsent/timeoutMs apply only to attach'),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false});
  if((a.progressive!==undefined||a.readiness!==undefined||a.dispatchBudgetMs!==undefined||a.navigationTimeoutMs!==undefined)&&a.action!=='open')throw Object.assign(Error('Navigation/readiness options apply only to open'),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false});
  if(a.action==='open'&&((a.progressive===true&&(a.waitUntil!==undefined||a.navigationTimeoutMs!==undefined))||(a.progressive!==true&&(a.readiness!==undefined||a.dispatchBudgetMs!==undefined))))throw Object.assign(Error('Progressive native navigation uses readiness/dispatch budget; legacy open uses waitUntil/navigationTimeoutMs'),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false});
  try{validateResultDeliveryPolicy(deliveryPolicy);}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
  // Listing capabilities and reading cached update status have no network side effect.
  if(!refreshStarted&&['devaiaye_browser','devaiaye_artifact'].includes(params.name)){
    refreshStarted=true;
    void startup({protocol:true}).catch(()=>{refreshStarted=false;});
  }
  if(params.name==='devaiaye_result'&&a.mode==='stats'){
   const response=delivery.usage(),observations={entries:0,serializationBytes:0};
   for(const c of clients.values()){
    const usage=observationUsage082(c);
    observations.entries+=usage.entries;
    observations.serializationBytes+=usage.serializationBytes;
   }
   result={kind:'retained-output-usage',scope:'this MCP process',trustBoundary:'one trusted local operator; session names are coordination labels',sessions:clients.size,response,observations,
    serializationBytes:response.serializationBytes+observations.serializationBytes,meaning:'Unexpired retained JSON bytes across this server only. Process memory and other servers are separate.'};
  }
  else if(params.name==='devaiaye_result')result=await delivery.request(a);
  else if(params.name==='devaiaye_update_status'){
   result=await cachedStatus(undefined,undefined,DEVAIAYE_VERSION);
   result.serverRuntime={sdkGeneration:sdk.generation,packages:sdk.loaded,protocolFamily:era,node:process.versions.node,
    version:DEVAIAYE_VERSION,platform:process.platform,arch:process.arch,
    reconnectRequired:result.clientObservation?.reconnectRequired??null};
  }
  else if(params.name==='devaiaye_catalog')result=describeCatalogue(a);
  else if(params.name==='devaiaye_schema')result=a.method!==undefined||a.full?describeParityContract(a.method):{...describeCatalogue(),typedContracts:'Use devaiaye_schema with method for one typed contract; untyped methods are discoverable through devaiaye_catalog.'};
  else if(params.name==='devaiaye_artifact')result=await parityArtifactDispatch[a.method](a.request);
  else if(a.action==='sessionStatus')result=sessionStatus(a.session);
  else await withBrowserAdmission(signal,async()=>{
   const leave=enterSession(a);
   const operation=sessionCalls.get(a.session);
   const noticeCancellation=()=>{operation.clientCancellationObserved=true;};
   signal.addEventListener('abort',noticeCancellation,{once:true});
   if(signal.aborted)noticeCancellation();
   try{
   let client=clients.get(a.session);
   if(a.action==='attach'){
    if(clients.size>=32)throw Object.assign(Error('Session capacity reached; detach an unused owned session explicitly'),{code:'SESSION_CAPACITY',dispatch:'not-attempted',effectUnknown:false});
    if(client)throw Error('Session already attached');
    client=new BrowserAccess(a.session);
    clients.set(a.session,client);
    try{result=await client.attach({interactiveConsent:a.interactiveConsent??false,timeoutMs:a.timeoutMs??45000});
     if(['playwright-extension-pages','legacy-connection-page'].includes(result?.provider))sessionProviders.set(client,result.provider);
    }
    catch(e){
     if(e.dispatch==='not-attempted'&&clients.get(a.session)===client)clients.delete(a.session);
     throw e;
    }
   }
   else if(a.action==='detach'&&!client)result=await new BrowserAccess(a.session).detach({historicalOnly:true});
   else{if(!client)throw Object.assign(Error('Attach this session explicitly first using action attach.'),{code:'SESSION_NOT_ATTACHED',dispatch:'not-attempted',effectUnknown:false});
    if(a.action!=='detach'&&client.attachAttempt077?.state!=='ready')throw Object.assign(Error('Attachment is incomplete. Reconcile this session before opening or controlling tabs.'),{code:'ATTACH_RECOVERY_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
    if(a.action==='open'){if(typeof a.url!=='string')throw Error('URL required');result=a.progressive===true?await client.openProgressive({url:a.url,readiness:a.readiness??{},...(a.dispatchBudgetMs!==undefined?{dispatchBudgetMs:a.dispatchBudgetMs}:{})}):await client.open(a.url,{waitUntil:a.waitUntil??'load',background:a.background??false,...(a.navigationTimeoutMs!==undefined?{timeoutMs:a.navigationTimeoutMs}:{})});}
    else if(a.action==='tabs')result=await client.discover();
    else if(a.action==='claim'){
     if(!Number.isSafeInteger(a.tabId))throw Error('Tab id required');
     const previous=client.leases.get(a.tabId);
     result=await client.claim(a.tabId);
     try{await client.persistLeases(a.tabId);}catch(error){
      if(client.leases.get(a.tabId)===result){if(previous)client.leases.set(a.tabId,previous);else client.leases.delete(a.tabId);}
      throw error;
     }
    }
    else if(a.action==='detach'){result=await client.detach();if(result?.complete===true&&clients.get(a.session)===client)clients.delete(a.session);}
    else if(a.action==='dev'&&developerRegistry[a.request?.method]?.kind==='global')result=await client.developerFeature(a.tabId,a.request,{signal});
    else {
     if(!Number.isSafeInteger(a.tabId)||(!client.leases.has(a.tabId)&&!(a.action==='dev'&&originalHandleRecovery.has(a.request?.method))))
      throw Object.assign(new Error('No matching tab claim in this MCP session. If a close was previously requested, consult its original receipt.'),
       {code:'TARGET_CLAIM_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
     if(a.action==='closeOwned')result=await client.closeOwned(a.tabId,{verifyAbsent:a.verifyAbsent??false,...(a.closeDialog?{closeDialog:a.closeDialog}:{}),...(a.controlTabIndex!==undefined?{controlTabIndex:a.controlTabIndex}:{})});
     else if(a.action==='release')result=await client.release(a.tabId,{borrowedOnly:a.preserveOwned!==true});
     else if(['captureVisual','captureParityVisual'].includes(a.request?.method))result=await browserCapture(client,a.tabId,a.request,signal);
     else result=await client.developerFeature(a.tabId,a.request,{signal});
    }
   }
   const current=clients.get(a.session);
   if(current)operationReceipts.set(current,{...operation,finishedAt:new Date().toISOString(),state:'returned'});
   }catch(error){
    const current=clients.get(a.session);
    if(current){
     const {code,dispatch,effectUnknown,commandObservation}=mcpErrorResult(error);
     operationReceipts.set(current,{...operation,finishedAt:new Date().toISOString(),state:'failed',code,
      dispatch:dispatch??'unknown',effectUnknown,...(commandObservation?.modal?{modal:commandObservation.modal}:{})});
    }
    throw error;
   }finally{signal.removeEventListener('abort',noticeCancellation);leave();}
  });
  const delivered=delivery.deliver(result,deliveryPolicy,{retainedRequest:params.name==='devaiaye_result'});if(!delivered.isError)delivered.content.push({type:'text',text:JSON.stringify(conventions.block(conventionMode))});return delivered;
 }catch(e){return {isError:true,content:[{type:'text',text:JSON.stringify(mcpErrorResult(e))}]};}finally{activeRequests.delete(promise);resolve();}
 }));
}
const finishCleanup=sharedShutdown077(async()=>{
 stopUpdateMonitor();
 await Promise.allSettled(activeRequests);
 await closeAllTraceViewers().catch(()=>{
  process.stderr.write(JSON.stringify({event:'mcp-trace-viewer-cleanup-unverified'})+'\n');
  process.exitCode??=1;
 });
 let unverified=0;
 for(const c of clients.values()){
  try{
   const result=await c.detach();
   if(result?.complete===false||result?.dispatch==='not-attempted')unverified++;
  }catch{unverified++;}
 }
 clients.clear();
 delivery.clear();
 if(unverified){
  process.stderr.write(JSON.stringify({event:'mcp-cleanup-unverified',sessions:unverified,meaning:'Some session cleanups remain unverified. Inspect the original connections before replay.'})+'\n');
  process.exitCode??=1;
 }
});
function cleanup(){stopping=true;return finishCleanup();}
process.stdin.on('end',()=>{void cleanup();});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{void cleanup().finally(()=>process.exit(process.exitCode??0));});
let protocolClosing=false,serving;
function closeProtocol067(failure,direction){
 if(protocolClosing)return;protocolClosing=true;
 const notice={event:direction==='output'?'mcp-output-rejected':'mcp-input-rejected',...failure,connection:'closing; failed protocol delivery cannot leave pending calls waiting',otherInflightEffects:'unknown; inspect retained receipts before replay'};
 process.stderr.write(JSON.stringify(notice)+'\n');
 if(direction==='input')try{boundedOutput.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Input rejected; closing connection so pending calls cannot wait forever',data:notice}})+'\n');}catch{}
 process.stdin.unpipe(guardedInput);process.stdin.pause();void serving?.close().catch(()=>{});void cleanup();process.exitCode=2;setTimeout(()=>{boundedOutput.dispose();process.exit(2);},1500);
}
const boundedOutput=createBoundedStdioOutput067(process.stdout,{maxPendingBytes:process.env.DEVAIAYE_MCP_OUTPUT_MAX_BYTES===undefined?4194304:Number(process.env.DEVAIAYE_MCP_OUTPUT_MAX_BYTES),maxPendingWrites:process.env.DEVAIAYE_MCP_OUTPUT_MAX_WRITES===undefined?256:Number(process.env.DEVAIAYE_MCP_OUTPUT_MAX_WRITES),onFailure:failure=>closeProtocol067(failure,'output')});
const guardedInput=createStdioGuard066({maxDepth:72,stopOnReject:true,validateMessage:value=>JSONRPCMessageSchema.parse(value),onReject:failure=>closeProtocol067(failure,'input')});
process.stdin.pipe(guardedInput);
// The client can wait indefinitely before initialization. Read the notification
// policy when replying, not when the server process starts.
const transport=new StdioServerTransport(guardedInput,boundedOutput,{maxBufferSize:16777216});
const send=transport.send.bind(transport);
transport.send=async (message,...args)=>{
 if(message.result?.serverInfo?.name==='devaiaye' && message.result.protocolVersion){
  updateNotice=await startup({protocol:true,cachedOnly:true}).catch(()=>null);
  if(updateNotice)message={...message,result:{...message.result,instructions:updateNotice.note}};
 }
 return send(message,...args);
};
if(sdk.generation===2){
 serving=sdk.serveStdio(makeServer,{transport,onerror:()=>{
  if(!protocolClosing)process.stderr.write(JSON.stringify({event:'mcp-transport-error'})+'\n');
 }});
}else{
 serving=makeServer();
 await serving.connect(transport);
}
