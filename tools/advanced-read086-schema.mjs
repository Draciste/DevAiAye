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
