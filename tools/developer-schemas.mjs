import {emulationMediaSchema} from './environment-media.mjs';
// Public request.options shapes. Operational preconditions (claims, document,
// active handles, time and byte budgets) remain with the implementation.
const str=(maxLength,minLength=1)=>({type:'string',minLength,...(maxLength?{maxLength}:{})});
const int=(minimum,maximum=Number.MAX_SAFE_INTEGER)=>({type:'integer',minimum,maximum});
const list=(items,maxItems,minItems=0)=>({type:'array',items,minItems,...(maxItems?{maxItems}:{})});
const subset=(values,min=0)=>({...list({enum:values},values.length,min),uniqueItems:true});
const shape=(properties={},required=[],extra={})=>({type:'object',properties,additionalProperties:false,...(required.length?{required}:{}),...extra});
const flag={type:'boolean'}, ack={const:true}, object={type:'object'}, identifier={type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'};
const selector={...str(512),pattern:'\\S'}, locator=str(2048), generation=str(), commonTTL=int(1000,120000);
const name={type:'string',pattern:'^[$A-Z_a-z][$\\w]*$',not:{enum:['__proto__','prototype','constructor']}};
const richPath=list(name,12,1), path=list(name,8,1);
const confirmation=shape({selector:locator,text:str(10000),textMode:{enum:['rendered-equals','dom-contains'],default:'rendered-equals',
 description:'Compare the entire rendered text. Explicit dom-contains accepts hidden descendants and negated substrings and does not prove a rendered effect.'},
 timeoutMs:int(1,30000),stabilityMs:int(0,29999)},['selector','text']);
const change={acknowledge:ack,expectedDocument:generation,id:identifier};
const start=['acknowledge','expectedDocument'];
const css={type:'string',pattern:'^(?:--[\\w-]{1,60}|[a-z-]{1,64})$'};
const handoff={next:str(512),operationIds:list(identifier,30),checkpoints:list(str(1024,0),20)};
const notes=list(str(2048),64), media={selector,intervalMs:int(50,10000),capacity:int(1,2000)};
const richContext={path:richPath,versionPath:richPath,conditionPath:richPath,frameIndex:int(0,99),expectedFrameDocument:str(256),
  maxNodes:int(1,1000000),maxStringChars:int(1,16777216),acknowledgeCost:flag};
const richRead={...richContext,kind:{enum:['map','scene','cytoscape','plotly','model','job','virtual']},selectionPath:richPath,cameraPath:richPath,
  limit:int(1,100000),matrixLimit:int(1,16),fields:{type:'object',maxProperties:30,propertyNames:{pattern:'^[$A-Z_a-z][$\\w]*$'},additionalProperties:richPath},
  maxBytes:int(1,67108864),acknowledgeData:ack,coordinate:{},point:{},rendered:{},source:{},crs:{},filter:{},pick:{},acknowledgePickCall:flag};
const observedVersions={type:'object',propertyNames:{maxLength:128},additionalProperties:{
  anyOf:[{type:'null'},{type:'string',pattern:'^[a-f0-9]{64}$'}]
}};
const real=(minimum,maximum)=>({type:'number',minimum,maximum});
const rate={anyOf:[{const:-1},real(0,1e12)]};
const locale={...str(128),pattern:'\\S'};
const emulation=shape({
  viewport:shape({width:int(1,10000),height:int(1,10000),dpr:real(.1,10),mobile:flag},
    ['width','height','dpr'],{description:'The scaled area must also fit the device pixel budget.'}),
  media:emulationMediaSchema(),userAgent:{...str(2048),pattern:'\\S',not:{pattern:'[\\r\\n]'}},
  touch:flag,cpu:real(1,100),locale,timezone:locale,
  network:shape({offline:flag,latency:real(0,100000),downloadThroughput:rate,uploadThroughput:rate,
    connectionType:{enum:['none','cellular2g','cellular3g','cellular4g','bluetooth','ethernet','wifi','wimax','other']}},
    ['offline','latency','downloadThroughput','uploadThroughput'])
},[],{minProperties:1});
const needs=(field,minimum)=>({required:[field],properties:{[field]:{minimum}}});
const largerProjection={
  if:{anyOf:[needs('maxNodes',5001),needs('maxStringChars',1048577)]},
  then:{required:['output','acknowledgeCost'],properties:{acknowledgeCost:ack}}
};
const readRequired=['kind','path','acknowledgeData'];
const layers=shape({
  sampleMs:{anyOf:[{const:0},int(100,10000)]},storage:flag,gpuRef:str(200),host:flag,hostSampleMs:int(100,10000),hostGPU:flag,
  nvidiaSMI:str(1024),pid:int(1),outputMode:{enum:['summary','raw','artifact']},output:str(),maxBytes:int(1,16777216),acknowledgeCost:flag
},[],{allOf:[
  {if:{required:['outputMode'],properties:{outputMode:{enum:['raw','artifact']}}},then:{required:['acknowledgeCost'],properties:{acknowledgeCost:ack}}},
  {if:{required:['outputMode'],properties:{outputMode:{const:'artifact'}}},then:{required:['output']},else:{not:{required:['output']}}},
  {if:{required:['hostGPU'],properties:{hostGPU:ack}},then:{required:['host'],properties:{host:ack}}},
  {if:{required:['nvidiaSMI']},then:{required:['hostGPU'],properties:{hostGPU:ack}}}
]});
const windowRead=max=>shape({after:int(0),limit:int(1,max)});
const exactHandleOnly=['readTargetReference','closeLogpoint','readBrowserJob','cancelBrowserJob','closeBrowserJob',
  'resumeHandoff','resumeTaskCapsule','closeMediaObserver','closeWebAudioGraph','closeAssetReader','closeRichAppObserver','reconcileDebugStart'];
export function additionalOptions(existing){
  return {
    ...Object.fromEntries(exactHandleOnly.map(key=>[key,shape()])),
    diagnoseAction:shape({selector,frameId:str(),maxAncestors:int(1,32),includeFocus:flag,includeStyles:flag,
      styleNames:list(css,24),diagnosticsHandle:object,diagnosticsLimit:int(1,50)},['selector']),
    extractTargets:shape({selector,frameId:str(),field:{type:'string',pattern:'^(?:text|value|attr:[A-Za-z_:][A-Za-z0-9_.:-]{0,127})$'},
      match:{anyOf:[{type:'null'},str(10000,0)]},normalization:{enum:['none','trim','collapseWhitespace']},maxItems:int(1,100),
      scanLimit:int(1,10000),maxValueChars:int(1,10000),ttlMs:int(1000,3600000),registryCap:int(1,500)},['selector']),
    representationInfo:shape({selector,frameId:str(),scanLimit:int(1,20000)}),
    cssCascade:shape({query:selector,properties:list({type:'string',pattern:'^(?:--[\\w-]+|[a-z-]+)$'},40,1),
      maxRules:int(1,200),headerWatchTtlMs:int(1000,3600000),acknowledgeFull:flag},['query']),
    targetGraph:existing.inspectFrames,
    pickerInfo:shape({selector:locator},['selector']),
    dropFiles:shape({...change,selector:locator,files:list(str(),20,1),maxBytes:int(1,16777216),postcondition:confirmation},
      [...start,'selector','files','postcondition']),
    composeText:shape({...change,selector:locator,acknowledgeFocusRace:ack,phase:{enum:['start','update','commit','cancel']},
      text:str(10000,0),expectedBefore:str(undefined,0),expectedAfter:str(undefined,0),
      expectedSelection:{...existing.editorText.properties.expectedSelection,description:'Exact prior selection, mandatory for a rich editor.'},
      selectionStart:int(0),selectionEnd:int(0)},[...start,'selector','phase','acknowledgeFocusRace','expectedBefore','expectedAfter']),
    webTools:shape(),focusInfo:shape(),
    invokeWebTool:shape({...change,origin:str(),name:str(),schema:object,args:{},inputEncoding:{enum:['object','json']},
      postcondition:confirmation,abortAfterMs:int(1,30000)},[...start,'origin','name','schema','inputEncoding','postcondition']),
    environmentScenario:shape({...change,changes:emulation,acknowledgeReset:ack,replaceHandle:object},[...start,'acknowledgeReset','changes']),
    authDiagnostics:shape({trace:object,traceHandle:object,requestId:str(),storage:flag,raw:flag,acknowledgeRaw:flag},[],{
      not:{required:['trace','traceHandle']},if:{required:['raw'],properties:{raw:ack}},then:{required:['acknowledgeRaw'],properties:{acknowledgeRaw:ack}}}),
    resourceUsage:shape({includeHeap:flag}),
    startCPUProfile:shape({backend:{enum:['tracing','profiler'],default:'tracing'},acknowledgeExclusive:flag,acknowledgeCost:flag,
      acknowledgeBrowserScope:flag,ttlMs:commonTTL},[],{
      if:{required:['backend'],properties:{backend:{const:'profiler'}}},then:{required:['acknowledgeExclusive'],properties:{acknowledgeExclusive:ack}},
      else:{required:['acknowledgeCost','acknowledgeBrowserScope'],properties:{acknowledgeCost:ack,acknowledgeBrowserScope:ack}}}),
    setLogpoint:shape({url:str(4096),lineNumber:int(0,10000000),columnNumber:int(0,10000000),expression:str(2048),ttlMs:commonTTL,
      acknowledgeExpression:ack},['url','lineNumber','expression','acknowledgeExpression']),
    createHandoff:shape({...handoff,reason:{enum:['login','permission','manual','resource','interruption','unknown']},ttlMs:int(1000,604800000)}),
    observeEvidence:shape({selector:locator,query:str(2048),ready:locator,loading:locator,maxItems:int(1,500),maxChars:int(1,100000),
      maxNodes:int(1,100000),pseudo:flag,previous:{type:'object',required:['kind','dependencyVersions'],properties:{kind:{const:'ai-observation'},dependencyVersions:observedVersions}},
      bindings:{type:'object',maxProperties:10,propertyNames:{pattern:'^[a-zA-Z][a-zA-Z0-9_-]{0,31}$'},additionalProperties:locator},
      markerMode:{enum:['visual','attached'],default:'visual'},dependencies:{...list({type:'string',pattern:'^(?:content|viewport|locale|markers|binding:[A-Za-z][A-Za-z0-9_-]{0,31})$'},14),uniqueItems:true}},['selector','query']),
    explainProgress:shape({samplePage:flag,host:flag,events:list(object,90)}),
    qualifyEnvironment:shape({checks:subset(['dom','locale','canvas2d','webgl2','webgpu','media']),receipts:list(object)}),
    createTaskCapsule:shape({...handoff,task:str(4096),evidence:notes,invalidated:notes,unresolved:notes,completed:notes,stopConditions:notes,
      maxBytes:int(1024,262144)},['task','next']),
    sampleMedia:shape({...media,durationMs:int(100,10000)},['selector']),
    startMediaObserver:shape({...media,ttlMs:int(100,120000)},['selector']),
    mediaCapabilities:shape({direction:{enum:['decoding','encoding']},config:object},['direction','config']),
    rtcStats:shape({path,limit:int(1,500)},['path']),
    timelineState:shape({path},['path']),
    timelineChange:shape({path,action:object,expectedVersion:{},expectedAfter:{},summary:str()},['path','action','expectedVersion','expectedAfter','summary']),
    openWebAudioGraph:shape({capacity:int(1,2000),maxBytes:int(1024,4194304),ttlMs:int(100,120000)}),
    webAudioRealtime:shape({contextId:str(256)},['contextId']),
    captureMediaFrames:shape({selector,directory:{...str(),pattern:'\\S'},durationMs:int(100,120000),intervalMs:int(50,60000),maxFrames:int(1,500),
      maxBytes:int(1,268435456),acknowledgeCapture:ack},['selector','directory','acknowledgeCapture']),
    richAppSnapshot:shape({...richRead,output:str()},readRequired,{allOf:[
      {if:{required:['output']},then:{required:['maxBytes']}},
      {if:needs('limit',10001),then:{required:['output','acknowledgeCost'],properties:{kind:{enum:['cytoscape','plotly']},acknowledgeCost:ack}}},
      largerProjection
    ]}),
    waitRichAppState:shape({...richRead,limit:int(1,10000),maxNodes:int(1,5000),maxStringChars:int(1,1048576),ready:{...object,minProperties:1},
      error:{...object,minProperties:1},timeoutMs:int(1,120000),pollMs:int(20,10000),expectedVersion:{}},[...readRequired,'ready','versionPath','expectedVersion','fields']),
    richAppAction:shape({...richContext,frameIndex:{const:0},id:identifier,method:name,args:list({}),expectedVersion:{},expectedBefore:{},expectedAfter:{},
      expectedDocument:generation,acknowledgeAction:ack,output:str()},['path','versionPath','conditionPath','expectedVersion','expectedBefore','expectedAfter','expectedDocument','method','args','acknowledgeAction'],largerProjection),
    layeredDiagnostics:layers,
    deepDiagnosticBundle:shape({acknowledgeCost:ack,sections:subset(['layered','health','resources','targets']),layered:layers,heap:flag,reuseLayeredResources:flag},['acknowledgeCost']),
    openRichAppObserver:shape({path:richPath,versionPath:richPath,events:subset(['error','idle','load','sourcedata','render','afterplot'],1),
      capacity:int(1,5000),ttlMs:int(100,120000),acknowledgeObserver:ack},['path','events','acknowledgeObserver']),
    actOnTargetReference:shape({id:identifier,kind:{enum:['click','trusted-click']},acknowledgeSynthetic:flag,
      acknowledgePointRace:flag,focusTarget:flag,acknowledgeFocusChange:flag,
      postcondition:shape({selector,text:str(4096)},['selector','text']),timeoutMs:int(1,30000)},['postcondition'],{allOf:[
        {if:{required:['kind'],properties:{kind:{const:'trusted-click'}}},then:{required:['acknowledgePointRace'],properties:{acknowledgePointRace:ack}},
          else:{required:['acknowledgeSynthetic'],properties:{acknowledgeSynthetic:ack}}},
        {if:{required:['focusTarget'],properties:{focusTarget:ack}},then:{required:['kind','acknowledgeFocusChange'],properties:{kind:{const:'trusted-click'},acknowledgeFocusChange:ack}}}
      ]}),
    restoreEnvironment:shape({acknowledgeUnknownReset:ack,reconcileTo:shape({document:str(256),connectionDocument:str(256)},['document','connectionDocument'])},[],
      {if:{required:['reconcileTo']},then:{required:['acknowledgeUnknownReset']}}),
    stopCPUProfile:shape({output:str(),maxBytes:int(1,268435456),chunkBytes:int(1,1048576),abandonUnknown:flag,
      finishExportId:{type:'string',pattern:'^[-a-f0-9]{36}$'}},[],{if:{required:['finishExportId']},then:{not:{required:['output']},properties:{abandonUnknown:{const:false}}}}),
    readLogpoint:windowRead(200),verifyBrowserJob:shape({selector:{...locator,pattern:'\\S'},text:str(4096)},['selector','text']),
    readMediaObserver:shape({cursor:int(0),limit:int(1,2000)}),readWebAudioGraph:windowRead(2000),readRichAppObserver:windowRead(5000),
    abandonDebugStart:shape({acknowledgeLoss:ack},['acknowledgeLoss']),
    recoverySummary:shape({maxItems:int(1,100),checkBrowser:flag})
  };
}
