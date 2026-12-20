import {offlineContracts082} from './offline-contracts082.mjs';
import {attachSchema077} from './connection077.mjs';
import {developerRegistry} from './developer-features.mjs';
import {attachMcpSchemaId085,browserActions085,browserActionForMethod,browserMcpActionInputSchema085,browserMcpInvocation085} from './browser-entry-contract085.mjs';
import {resultDeliveryPolicySchema} from './result-delivery049.mjs';
import {conventionsSchema078} from './conventions078.mjs';
const lifecycleGuides={
 attach:'docs/CONNECTION077.md', open:'docs/NAVIGATION072.md', tabs:'docs/EXTENSION092.md',sessionStatus:'docs/CUA_INSPIRED084.md',
 claim:'docs/EXTENSION092.md', dev:'CATALOG.md', closeOwned:'docs/LIFECYCLE083.md', release:'docs/EXTENSION092.md',
 detach:'docs/CONNECTION077.md'
};
const mcpLifecycle=Object.fromEntries(Object.keys(browserActions085).map(action=>{
 const inputSchema=browserMcpActionInputSchema085(action);
 Object.assign(inputSchema.properties,{delivery:resultDeliveryPolicySchema,conventions:conventionsSchema078});
 return [action,{kind:'lifecycle',entry:action,inputSchema,schemaArgument:'arguments',guide:lifecycleGuides[action]}];
}));
const browserLimits='Declared input contract for discovery. The method implementation validates actual inputs, rights, target identity and cross-field constraints; schema availability alone is not browser qualification.';
export const parityQuerySchema={
 type:'object',additionalProperties:false,
 properties:{
  method:{type:'string',minLength:1,pattern:'\\S',description:'Exact typed name or qualified ID. Takes precedence if full is also set.'},
  full:{type:'boolean',description:'List typed contracts when method is omitted.'}
 }
};
const queryError=(code,message)=>Object.assign(Error(message),{code,dispatch:'not-attempted',effectUnknown:false});
const schemaIntentHints=new Map([
 ['findcontrols',['controlCandidates','semanticControls']],['getcontrols',['controlCandidates','semanticControls']],
 ['performaction',['actOn','semanticAction']],['click',['actOn','semanticAction']],['fill',['actOn','fillForm']],
 ['getprice',['readProductOffer']],['screenshot',['captureParityVisual']],['getpagetext',['readPage']],
 ['openpage',['open']],['openowned',['open']],
 ['snapshot',['observeRetained082','captureParityVisual']]
]);
function nameDistance(left,right){
 let prior=Array.from({length:right.length+1},(_,i)=>i);
 for(let i=0;i<left.length;i++){
  const row=[i+1];
  for(let j=0;j<right.length;j++)
   row.push(Math.min(prior[j+1]+1,row[j]+1,prior[j]+Number(left[i]!==right[j])));
  prior=row;
 }
 return prior.at(-1);
}
function unknownSchema(method,browser,local){
 const split=/^(mcp\.browser\.|browser\.|local\.)?([\w-]{3,80})$/.exec(method);
 const candidates=[];
 if(split){
  const [,prefix,query]=split,lower=query.toLowerCase();
  for(const [namespace,names] of [['browser.',Object.keys(browser)],['local.',Object.keys(local)],['mcp.browser.',['attach']]]){
   for(const name of names){
    if(prefix&&prefix!==namespace&&query!==name&&!(prefix==='mcp.browser.'&&namespace==='browser.'))continue;
    const intent=namespace==='browser.'&&schemaIntentHints.get(lower)?.includes(name);
    const distance=intent?-1:nameDistance(lower,name.toLowerCase());
    if(distance<=Math.min(3,Math.max(1,Math.floor(query.length/4))))candidates.push({id:namespace+name,distance,samePrefix:prefix===namespace});
   }
  }
 }
 const suggestedSchemaIds=candidates.sort((a,b)=>a.distance-b.distance||Number(b.samePrefix)-Number(a.samePrefix)).slice(0,3).map(candidate=>candidate.id);
 const next=suggestedSchemaIds.length?'Try '+suggestedSchemaIds.join(', ')+'.':'Use the catalogue to search for the operation or request the list of typed contracts.';
 return Object.assign(queryError('PARITY_SCHEMA_UNKNOWN','No typed schema for the requested method. '+next),{suggestedSchemaIds});
}
export function describeParityContract(method){
 const browser={...mcpLifecycle,attach:{kind:'lifecycle',entry:'attach',inputSchema:attachSchema077,schemaArgument:'options',guide:'docs/CONNECTION077.md'},...Object.fromEntries(Object.entries(developerRegistry).filter(([,v])=>v.inputSchema).map(([k,v])=>[k,{kind:v.kind,inputSchema:v.inputSchema,schemaArgument:v.schemaArgument,entry:'dev',guide:v.guide,...(v.guideAnchor?{guideId:v.guideId,guideAnchor:v.guideAnchor}:{})}]))};
 const local=Object.fromEntries(Object.entries(offlineContracts082).map(([k,v])=>[k,{...v,schemaArgument:'request'}]));
 if(method!==undefined){
  if(typeof method!=='string'||!method.trim())throw queryError('INVALID_SCHEMA_QUERY','Exact nonblank method name or qualified schema ID required');
  if(method===attachMcpSchemaId085)return structuredClone({method:'attach',id:method,...mcpLifecycle.attach,mcp:browserMcpInvocation085('attach'),limits:browserLimits});
  let name=method,namespace;
  if(method.startsWith('browser.')||method.startsWith('local.')){const dot=method.indexOf('.');namespace=method.slice(0,dot);name=method.slice(dot+1);}
  const own=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
  const browserName=own(browser,name)?name:browserActionForMethod(name)??name;
  const browserContract=namespace==='local'?undefined:own(browser,browserName);
  const localContract=namespace==='browser'?undefined:own(local,name);
  const found=browserContract&&localContract?null:browserContract??localContract;
  if(browserContract&&localContract)throw queryError('PARITY_SCHEMA_AMBIGUOUS','No unique typed parity contract for method; use an exact browser./local. ID');
  if(!found)throw unknownSchema(method,browser,local);
  const scope=browserContract?'browser':'local';
  if(browserContract)name=browserName;
  const mcp=scope==='browser'?browserMcpInvocation085(found.entry,found.kind==='lifecycle'?{}:{
   method:name,kind:found.kind,inputSchema:found.inputSchema,schemaArgument:found.schemaArgument
  }):null;
  return structuredClone({method:name,id:scope+'.'+name,...found,...(mcp?{mcp}:{}),limits:scope==='local'?'Schema shape is enforced at offline dispatch. Formats are annotations; file, bounds and cross-field checks remain authoritative.':browserLimits});
 }
 const methods=[...Object.entries(browser).map(([method,v])=>({method,id:'browser.'+method,kind:v.kind,entry:v.entry})),...Object.entries(local).map(([method,v])=>({method,id:'local.'+method,kind:v.kind,entry:v.entry,...(v.activity?{activity:v.activity}:{})}))];
 return {kind:'lazy-method-contracts',methods,mcpWrapperContracts:[{id:attachMcpSchemaId085,action:'attach',schemaArgument:'arguments'}],detail:'schema METHOD_OR_QUALIFIED_ID',limits:'Schemas on demand; no browser attachment or execution.'};
}
