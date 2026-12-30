// One shared description of the actual MCP lifecycle wrapper fields.
// Browser/implementation rights remain authoritative; this is not a new grant.
export const browserActions085=Object.freeze(Object.fromEntries(Object.entries({
 attach:{required:[],optional:['interactiveConsent','timeoutMs']},
 open:{required:['url'],optional:['waitUntil','progressive','readiness','dispatchBudgetMs','navigationTimeoutMs','background']},
 tabs:{required:[],optional:[]},sessionStatus:{required:[],optional:[]},claim:{required:['tabId'],optional:[]},
 dev:{required:['request'],optional:['tabId']},
 closeOwned:{required:['tabId'],optional:['verifyAbsent','closeDialog','controlTabIndex']},release:{required:['tabId'],optional:['preserveOwned']},detach:{required:[],optional:[]}
}).map(([k,v])=>[k,Object.freeze({required:Object.freeze(['session','action',...v.required]),allowed:Object.freeze(['session','action',...v.required,...v.optional])})])));
const libraryActions = new Map([['discover','tabs'], ['developerFeature','dev']]);
export function browserActionForMethod(name) {
 if (libraryActions.has(name)) return libraryActions.get(name);
 return Object.hasOwn(browserActions085,name) ? name : null;
}
export function libraryMethodForAction(action) {
 for (const [name,value] of libraryActions) if (value === action) return name;
 return action;
}
export const attachMcpSchemaId085='mcp.browser.attach';
// Conditional object restrictions keep tools/list usable by object-schema clients,
// while excluding fields that the runtime action deliberately does not accept.
export const browserActionSchema085={allOf:[
 ...Object.entries(browserActions085).map(([action,c])=>({
  if:{required:['action'],properties:{action:{const:action}}},
  then:{required:c.required,properties:Object.fromEntries([...c.allowed,'delivery','conventions'].map(k=>[k,{}])),additionalProperties:false}
 })),
 {if:{required:['action'],properties:{action:{const:'open'}}},then:{
  if:{required:['progressive'],properties:{progressive:{const:true}}},
  then:{not:{anyOf:[{required:['waitUntil']},{required:['navigationTimeoutMs']},{required:['background']}]}},
  else:{not:{anyOf:[{required:['readiness']},{required:['dispatchBudgetMs']}]}}
 }}
]};
const wrapperProperties={
 session:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'},
 action:{enum:Object.keys(browserActions085)},tabId:{type:'integer',minimum:0},url:{type:'string'},
 waitUntil:{enum:['commit','domcontentloaded','load']},progressive:{type:'boolean'},readiness:{type:'object'},
 background:{type:'boolean',description:'Request background creation for ordinary open. Provider support varies. Verify focus separately if it matters.'},
 dispatchBudgetMs:{type:'integer',minimum:1,maximum:180000},
 navigationTimeoutMs:{type:'integer',minimum:1,maximum:300000},
 verifyAbsent:{type:'boolean'},preserveOwned:{const:true,description:'Explicitly relinquish an owned tab without closing it, for example to preserve unsaved work. Detach the session to end extension access.'},interactiveConsent:{type:'boolean'},
 closeDialog:{type:'object',required:['ref','decision'],additionalProperties:false,properties:{
  ref:{type:'string',pattern:'^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$'},
  decision:{enum:['keep','discard'],description:'Keep cancels leaving. Discard confirms leaving and may lose unsaved changes.'}},
  description:'Use the exact beforeunload reference from this original owned Page and pending close.'},
 controlTabIndex:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER,description:'Explicitly select a different known Playwright CLI control tab by its current CLI index. May change foreground focus. The close target remains the original owned tabId.'},
 timeoutMs:{type:'integer',minimum:1000,maximum:180000},request:{type:'object'}
};
export function browserMcpInputSchema085(){
 return structuredClone({type:'object',required:['session','action'],properties:wrapperProperties,
  additionalProperties:false,...browserActionSchema085});
}
export function browserMcpActionInputSchema085(action){
 const contract=browserActions085[action];
 return structuredClone({
  type:'object',required:contract.required,
  properties:{...Object.fromEntries(contract.allowed.map(k=>[k,wrapperProperties[k]])),action:{const:action}},
  additionalProperties:false,...(action==='open'?{allOf:[browserActionSchema085.allOf.at(-1)]}:{})
 });
}
export function browserMcpInvocation085(action,{method,kind,inputSchema,schemaArgument}={}){
 const contract=browserActions085[action];
 const requiredWrapperFields=[...contract.required];
 if(action==='dev'&&kind!==undefined&&kind!=='global')requiredWrapperFields.splice(2,0,'tabId');
 const optionalWrapperFields=contract.allowed.filter(k=>!requiredWrapperFields.includes(k));
 const exampleArguments={session:'session-id',action};
 if(action==='attach')exampleArguments.timeoutMs=45000;
 if(action==='open')Object.assign(exampleArguments,{url:'https://example.test/',navigationTimeoutMs:30000});
 if(['claim','closeOwned','release'].includes(action)||action==='dev'&&kind!=='global')exampleArguments.tabId=1;
 const optionsExample=method==='readProductOffer'?{selector:'article',fields:[{kind:'current-price',selector:'.price'}]}:
  method==='inspectResearchSurface'?{selector:'main',regions:{records:'.entry',loading:'.loading',empty:'.empty'},subject:'h1'}:
  method==='observeCollection'?{selector:'#results',rows:'a',kind:'links',context:true,limit:10}:
  method==='map053State'?{fields:{layer:{selector:'#selected-layer',read:'text'}}}:
  !method||method==='readPage'?{selector:'main',collectControls:false,urlMode:'path'}:null;
 if(action==='dev')exampleArguments.request={method:method??'readPage',options:optionsExample??{}};
 const needsHandle=action==='dev'&&kind==='handle';
 const handleSource=['continueContent','closeContentObservation'].includes(method)?'continuation.handle from the latest observation': 'handle from the method that created or continued this operation';
 if(needsHandle)exampleArguments.request.handle={tabId:exampleArguments.tabId};
 return {
  tool:'devaiaye_browser',action,...(method?{requestMethod:method}:{}),
  ...(!method?{schemaId:action==='attach'?attachMcpSchemaId085:'browser.'+action}:{}),
  requiredWrapperFields,optionalWrapperFields,exampleArguments,
  ...(action==='dev'?{
   exampleKind:optionsExample&&!needsHandle?'example-with-target-placeholders':'request-template',
   ...(inputSchema&&schemaArgument==='options'&&inputSchema.required?.length?{requiredOptions:[...inputSchema.required]}:{})
  }:{}),
  ...(needsHandle?{requiredRequestFields:['method','handle'],exampleBindings:{
   'request.handle':'Replace the entire placeholder with the exact '+handleSource+' in this same session. Use its tabId as the wrapper tabId.'
  }}:{}),
  meaning:action==='dev'
   ? 'Place options inside request.options, beside request.method. '+
    (inputSchema&&schemaArgument==='options'?'Fill required options from inputSchema. ':inputSchema&&schemaArgument==='handle'?'Apply inputSchema to request.handle only. See the guide for options. ':'Check the method guide for the inputs before calling. ')+
    (needsHandle?'Bind the original request.handle and the matching tabId.':kind==='global'?'Use the attached session without tabId.':'Include the claimed tabId.')
   : 'Supply these fields directly in the MCP arguments object. Use an authorized session and real target values.'
 };
}
export function validateBrowserAction085(a){
 const contract=Object.hasOwn(browserActions085,a.action)?browserActions085[a.action]:null;if(!contract||Object.keys(a).some(k=>!contract.allowed.includes(k))||contract.required.some(k=>a[k]===undefined)||(a.action==='open'&&(a.progressive===true?(a.waitUntil!==undefined||a.navigationTimeoutMs!==undefined||a.background!==undefined):(a.readiness!==undefined||a.dispatchBudgetMs!==undefined))))throw Object.assign(Error('Missing or unrelated fields for this browser action; consult its action contract'),{code:'INVALID_MCP_INPUT',dispatch:'not-attempted',effectUnknown:false});
}
