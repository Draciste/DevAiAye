// Existing library operations exposed through the same typed developer route.
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
const selector={type:'string',minLength:1,maxLength:512};
const object=(properties,required=[])=>({type:'object',additionalProperties:false,properties,required});
const fieldSpec=object({kind:{enum:['text','value','attr','href','datetime'],default:'text'},selector,attribute:{type:'string',pattern:'^[A-Za-z_:][A-Za-z0-9_.:-]{0,127}$'}});
fieldSpec.allOf=[{if:{required:['kind'],properties:{kind:{const:'attr'}}},then:{required:['attribute']}}];
const subtree=object({frameId:{type:'string',minLength:1,maxLength:512},selector,rowSelector:selector,fields:{type:'object',minProperties:1,maxProperties:24,propertyNames:{pattern:'^[A-Za-z][A-Za-z0-9_]{0,63}$'},additionalProperties:fieldSpec},stableKey:{type:'string',minLength:1,maxLength:64},includeOpenShadow:{type:'boolean'},includeClosedShadow:{type:'boolean'},includeFormFields:{type:'boolean'},includeContext:{type:'boolean'},includeAssociatedLabels:{type:'boolean'},maxFieldChars:int(1,200000),maxNodes:int(1,100000),maxChars:int(1,200000),maxBytes:int(4096,262144),maxRows:int(1,500),maxMs:int(1,5000),maxShadowDepth:int(0,32)});
export const advancedRead086Schemas={
 extractSubtree:subtree,controlCandidates:{...subtree,properties:{...subtree.properties,
  detail:{enum:['source','evidence'],description:'Evidence gives bounded labels with provenance, nearby row/panel context, icon traces, sampled availability, and point-in-time selectors.'},
  controlSelector:{...selector,description:'Optional native CSS filter within the evidence candidate set. Requires detail:evidence.'},
  includeVisualCandidates:{type:'boolean',description:'Include CSS pointer and icon hints as possible controls or visual surfaces. Requires detail:evidence.'},
  visibleOnly:{type:'boolean',description:'Keep layout-visible evidence candidates, including ones outside the current viewport. Requires detail:evidence.'},
  viewportRegion:object({x:{type:'number',minimum:0,maximum:32768},y:{type:'number',minimum:0,maximum:32768},
   width:{type:'number',minimum:1,maximum:32768},height:{type:'number',minimum:1,maximum:32768}},['x','y','width','height']),
  selectorPath:{type:'array',minItems:1,maxItems:33,items:selector,description:'Re-read one evidence selectorPath in the explicit frame and open shadow scopes. Up to 2048 characters total. Supply without selector.'}},
  allOf:[{if:{anyOf:['controlSelector','selectorPath','includeVisualCandidates','visibleOnly','viewportRegion'].map(key=>({required:[key]}))},then:{required:['detail'],properties:{detail:{const:'evidence'}}}},{not:{required:['selector','selectorPath']}}]},
 inspectFrames:object({maxFrames:int(1,128),maxDepth:int(0,32),probe:{type:'boolean'},includeOwners:{type:'boolean'},maxOwners:int(1,500),maxOwnerNodes:int(1,100000),includeOwnerGeometry:{type:'boolean'}}),
 captureVisual:object({output:{type:'string',minLength:1},clip:object({x:{type:'number',minimum:0},y:{type:'number',minimum:0},width:{type:'number',exclusiveMinimum:0,maximum:4096},height:{type:'number',exclusiveMinimum:0,maximum:4096}},['x','y','width','height']),maxBytes:{...int(1,33554432),description:'Upper bound for publishing PNG bytes. Browser allocation and transport limits are separate.'}},['output'])
};

const str={type:'string',minLength:1};
const write={id:{type:'string'},acknowledge:{const:true},expectedDocument:str};
const selection={anyOf:[{type:'null'},object({start:{type:'integer'},end:{type:'integer'},direction:{type:['string','null']},anchorOffset:{type:'integer'},focusOffset:{type:'integer'},anchorText:{type:['string','null']},focusText:{type:['string','null']}})]};
export const inputDiscovery087Schemas={
 editorText:{...object({selector:{type:'string',minLength:1,maxLength:2048},mode:{enum:['read','fill','type','insertText']},...write,text:{type:'string',maxLength:100000},expectedBefore:{type:'string'},expectedAfter:{type:'string'},expectedSelection:selection},['selector']),allOf:[{if:{required:['mode'],properties:{mode:{enum:['fill','type','insertText']}}},then:{required:['acknowledge','expectedDocument','text','expectedBefore','expectedAfter']}}]},
 uploadFiles:{...object({selector:{type:'string',minLength:1,maxLength:2048},...write,files:{type:'array',minItems:1,maxItems:20,items:str},directory:str,directoryTimeoutMs:int(100,15000),maxBytes:int(1,16777216)},['selector','acknowledge','expectedDocument']),oneOf:[{required:['files'],not:{required:['directory']}},{required:['directory'],not:{required:['files']}}]},
 downloadMediaAsset:{...object({url:str,output:{...str,description:'Absolute fresh output path; exact platform path validation is performed by runtime.'},transport:{enum:['browser','node']},acknowledgeRequest:{const:true},acknowledgeBrowserTrust:{type:'boolean',description:'Opt into browser-managed destination and page-reported media bytes. Use node for validated direct addresses.'},allowedOrigins:{type:'array',items:str},headers:{type:'object',additionalProperties:{type:'string'}},maxBytes:int(1,68719476736),timeoutMs:int(100,3600000),resume:{type:'boolean'},expected:object({sha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$'},bytes:int(0,68719476736),mimeType:{type:'string',minLength:1,maxLength:256}}),range:object({start:int(0,Number.MAX_SAFE_INTEGER),end:int(0,Number.MAX_SAFE_INTEGER)},['start','end']),chunkBytes:int(16384,1048576),maxChunkBytes:int(16384,1048576),adaptiveChunks:{type:'boolean'}},['url','output','acknowledgeRequest']),allOf:[{if:{required:['range']},then:{properties:{resume:{const:false}}}}]},
 mediaInfo:object({selector:{type:'string',minLength:1,maxLength:512},includeCues:{type:'boolean'},acknowledgeContent:{type:'boolean'},maxTracks:int(1,100),maxCues:int(1,500),maxCueTextChars:int(1,65536),maxTrackLabelChars:int(1,4096)},['selector'])
};
inputDiscovery087Schemas.mediaInfo.allOf=[{if:{required:['includeCues'],properties:{includeCues:{const:true}}},then:{required:['acknowledgeContent'],properties:{acknowledgeContent:{const:true}}}}];
