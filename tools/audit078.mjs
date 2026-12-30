import {popupObservationSchema} from './action-tabs.mjs';
import {observationSchema} from './browser-collection.mjs';
import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
import {schemaFailure082} from './schema-feedback082.mjs';
export const unsatisfiedBaselineSchema078={type:'boolean',description:'Gate the action on a complete negative baseline. Refusal leaves the action unattempted.'};
const selector={type:'string',minLength:1,maxLength:4096,pattern:'\\S'};
const text={type:'string',minLength:1,maxLength:4096};
const integer=maximum=>({type:'integer',minimum:1,maximum});
const target={type:'object',additionalProperties:false,properties:{selector,role:selector,name:selector,label:selector,text:selector,within:selector,nth:{type:'integer',minimum:0,maximum:10000}},oneOf:['selector','role','label','text'].map(k=>({required:[k]})),allOf:[{if:{required:['name']},then:{required:['role']}}]};
const locator={
 selector:{...selector,description:'Fallback when target is omitted. If both are supplied, target selects the locator.'},
 target:{...target,description:'Takes precedence over the separate selector when both are supplied.'}
};
const attribute={type:'object',additionalProperties:false,required:['name','value'],properties:{name:{type:'string',pattern:'^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,127}$'},value:{type:'string',maxLength:4096}}};
const assertionProperties={selector,text,textMode:{enum:['exact','rendered','equals','rendered-equals'],description:'exact preserves whitespace for substring matching, rendered collapses CSS whitespace for substring matching, equals requires the full selected text. rendered-equals applies full matching after CSS whitespace and case transforms.'},attribute,value:{type:'string',maxLength:4096},valueMode:{enum:['dom-property'],description:'Compare a selected control value without requiring visibility. This cannot verify rendered state or persistence.'},count:{type:'integer',minimum:0,maximum:10000},atLeast:integer(10000)};
const assertionRules=[{if:{required:['valueMode']},then:{required:['value'],not:{required:['text']}}},{if:{required:['textMode']},then:{required:['text']}},{if:{anyOf:[{required:['text']},{required:['attribute']},{required:['value']},{required:['count']},{required:['atLeast']}]},then:{required:['selector']}},{not:{required:['count','atLeast']}},{if:{anyOf:[{required:['count']},{required:['atLeast']}]},then:{not:{anyOf:[{required:['text']},{required:['attribute']},{required:['value']}]}}}];
export const urlMatchSchema078={enum:['exact','origin-path'],description:'Exact URL by default. origin-path checks a full HTTP(S) origin and pathname, intentionally ignoring query and fragment.'};
export const postconditionSchema078={type:'object',additionalProperties:false,minProperties:1,properties:{...assertionProperties,url:{type:'string',minLength:1,maxLength:8192},urlMatch:urlMatchSchema078},allOf:[...assertionRules,{if:{required:['urlMatch']},then:{required:['url']}}]};
const readProperties={exclude:{type:'array',maxItems:50,items:selector},includeFormValues:{type:'boolean'},collectControls:{type:'boolean'},maxNodes:integer(100000),maxChars:integer(100000),maxItems:integer(1000)};
const observeAfter={type:'object',additionalProperties:false,properties:{selector,exclude:{type:'array',maxItems:30,items:text},maxNodes:integer(100000),maxChars:integer(100000),maxItems:integer(1000),collectControls:{type:'boolean'},full:{type:'boolean'},acknowledgeCost:{type:'boolean'}},allOf:[{if:{required:['full'],properties:{full:{const:true}}},then:{required:['acknowledgeCost'],properties:{acknowledgeCost:{const:true}}}}]};
export const audit078Schemas={
 readPage:{type:'object',additionalProperties:false,properties:{...locator,...readProperties,independentBudgets:{type:"boolean"},gridStructure:{type:"boolean"},visibility:{enum:["dom","css-visible"]},frameOwnerHint:{type:"boolean"},visualContentHint:{type:"boolean"},
  readinessHint:{type:'boolean',description:'Include a one-shot, bounded readiness sample from the same document. Does not wait or act.'},
  linkContext:{type:'boolean',description:'With collectControls, sample the image alternative or enclosing heading for up to 16 unnamed links. These hints do not establish an accessible name or item identity.'},
  tableInventory:{type:'boolean',description:'Include table owners and bounded header samples from the selected DOM traversal.'},
  publicResearch:{type:'boolean',description:'Requires an explicit content selector. Excludes ordinary navigation and account headings and omits form values. Inspect remaining results for profile-specific content.'},
  composed:{type:'boolean',description:'Traverse reachable open shadow roots and slots once in composed order. Unpaged reads only, incompatible with grid, widget, related context and text segments. Closed roots cannot be identified.'},
  textBlocks:{type:'boolean',description:'Preserve boundaries between selected DOM blocks and controls with newlines within the text budget.'},
  textSegments:{type:'integer',minimum:0,maximum:128,description:'Report up to this many text-node spans as UTF-16 offsets into returned text. Zero disables it. Spans do not reconstruct prices or word spacing.'},
  compactWhitespace:{type:'boolean',description:'Compact HTML whitespace outside preformatted text. Explicit HTML line breaks are kept when textBlocks is enabled.'},
  requireResolved:{type:'array',minItems:1,maxItems:3,uniqueItems:true,items:{enum:['description','widget','active-option']},description:'Report unresolved requested values as partial in composed reads. Ordinary diagnostic reads can omit this option.'},
  visualInventory:{type:'integer',minimum:0,maximum:24,description:'Opt-in bounded list of visual elements and frame owners with CSS boxes; zero disables it.'},
  visualTypes:{type:'array',minItems:1,uniqueItems:true,items:{enum:['canvas','svg','video','embed','object','iframe','frame']},description:'Restrict visualInventory to the selected element types before applying its item limit.'},
  widgetState:{type:'boolean',description:'Read the selected control and its directly declared aria-controls targets. Values require includeFormValues.'},
  gridPage:{type:'object',additionalProperties:false,required:['rows'],properties:{rows:integer(100),keyAttribute:{type:'string',pattern:'^data-[a-z0-9_-]{1,64}$',description:'Additional stable row key observed by guarded continuation. Repeat with the cursor.'},offset:{type:'integer',minimum:0,maximum:100000},expectedDocument:{type:'string',minLength:1,maxLength:128},guardContinuation:{type:'boolean'},cursor:{type:'object',additionalProperties:false,required:['offset','document','scope','prefix'],properties:{offset:integer(100000),document:{type:'string',minLength:1,maxLength:128},scope:{type:'string',pattern:'^[a-f0-9]{64}:[a-f0-9]+$'},prefix:{type:'string',pattern:'^[a-f0-9]{1,8}$'}}}},allOf:[{if:{required:['offset'],properties:{offset:{minimum:1}}},then:{required:['expectedDocument']}},{if:{required:['cursor']},then:{not:{anyOf:[{required:['offset']},{required:['expectedDocument']}]}}}],description:'Page through rows of one DOM table/grid or options of a listbox. Opt into a bounded root/prefix check with guardContinuation and pass nextCursor back unchanged.'},
  relatedContext:{type:"boolean"},maxContextNodes:integer(10000),maxContextChars:integer(100000),urlMode:{enum:['raw','path'],description:'Path projection drops query, fragments and userinfo from structured URL fields. Page text is unchanged.'}}},
 preflight:{type:'object',additionalProperties:false,properties:{...locator,maxCandidates:integer(100),describe:{type:'boolean'}},anyOf:[{required:['selector']},{required:['target']}]},
 waitForState:{type:'object',additionalProperties:false,properties:{...assertionProperties,expectedURL:{type:'string',minLength:1,maxLength:8192},ready:selector,empty:selector,error:selector,login:selector,challenge:selector,loading:selector,timeoutMs:integer(30000),pollMs:integer(5000)},anyOf:['selector','expectedURL','ready','empty','error','login','challenge','loading'].map(k=>({required:[k]})),allOf:assertionRules},
 actOn:{type:'object',additionalProperties:false,required:['kind','postcondition'],properties:{...locator,id:{type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'},kind:{enum:['click','fill','select','check','scroll']},value:{anyOf:[{type:'string',maxLength:100000},{type:'integer',minimum:0,maximum:100000}]},by:{enum:['valueOrLabel','value','label','index']},keyDelayMs:{...integer(500),description:'Type once into an empty text control. Budget for each code point and verify the suggestion separately.'},
  postcondition:{...postconditionSchema078,properties:{...postconditionSchema078.properties,textMode:{...assertionProperties.textMode,description:'For actOn, exact and the default require full equality like equals. rendered matches a substring. For a full rendered match use rendered-equals. Recheck full text with equals or rendered-equals.'}}},postconditionMode:{enum:['state','transition']},
  requireUnsatisfiedBaseline:unsatisfiedBaselineSchema078,observeResults:observationSchema,observePopups:popupObservationSchema,
  timeoutMs:integer(30000),postconditionTimeoutMs:integer(30000),
  allowTransparentTarget:{type:'boolean',description:'Allow a deliberately transparent control after inspecting the visible proxy. Does not override disabled, hidden or inert controls.'},stabilityMs:{...integer(30000),description:"Sample the postcondition repeatedly for this many milliseconds within the observation deadline, without repeating the action."},observeAfter,focusTarget:{type:'boolean'},acknowledgeFocusChange:{type:'boolean'}},anyOf:[{required:['selector']},{required:['target']}],allOf:[
  {if:{required:['keyDelayMs']},then:{properties:{kind:{const:'fill'},value:{type:'string',minLength:1,maxLength:512,pattern:'^[^\\t\\r\\n]+$'}}}},
  {if:{required:['stabilityMs']},then:{required:['postcondition']}},
  {if:{properties:{kind:{const:'fill'}}},then:{required:['value'],properties:{value:{type:'string'}},not:{required:['by']}}},
  {if:{properties:{kind:{const:'select'}}},then:{required:['value'],allOf:[{if:{required:['by'],properties:{by:{const:'index'}}},then:{properties:{value:{type:'integer',minimum:0,maximum:100000}}},else:{properties:{value:{type:'string',maxLength:100000}}}}]}},
  {if:{properties:{kind:{enum:['click','check','scroll']}}},then:{not:{anyOf:[{required:['value']},{required:['by']}]}}},
  {if:{required:['focusTarget'],properties:{focusTarget:{const:true}}},then:{required:['acknowledgeFocusChange'],properties:{acknowledgeFocusChange:{const:true}}}}
 ]},
 findScrollContainers078:{type:'object',additionalProperties:false,properties:{selector,maxNodes:integer(10000),limit:integer(100),includeAncestors:{type:'boolean'}}},
 closeOwnBrowserJobs:{type:'object',additionalProperties:false,properties:{maxItems:integer(100),cursor:{type:'integer',minimum:0,maximum:1000000}}}
};

// Pure pre-dispatch validation only. Other registered methods retain their own contracts.
const validated=new Set(Object.keys(audit078Schemas));
const requireRuntime=createRequire(new URL('../runtime/package.json',import.meta.url));
let ajv;const compiled=new Map();
export function validateAudit078(name,options,{direct=false}={}){
 if(!validated.has(name))return options;
 try{inspectData066(options,{phase:'input'});}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 if(!ajv){const Ajv=requireRuntime('ajv');ajv=new Ajv({strict:false,allErrors:true});}
 let check=compiled.get(name);if(!check){check=ajv.compile(audit078Schemas[name]);compiled.set(name,check);}
 if(!check(options))throw schemaFailure082(check.errors,{method:name,schema:audit078Schemas[name],code:direct?'INVALID_ARGUMENT':'INVALID_AUDIT078_INPUT'});
 return options;
}
export {scroll078Methods as audit078Methods,scrollContainerRuntime078} from './scroll078.mjs';
