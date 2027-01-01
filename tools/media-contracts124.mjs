const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
const nonempty={type:'string',minLength:1,pattern:'\\S'};
const format={enum:['hls','dash','gltf'],description:'Omit to detect the format from the manifest content.'};
const textList={type:'array',items:{type:'string'}};
const idList={type:'array',minItems:1,items:{type:'string',minLength:1}};
const headerMap={type:'object',additionalProperties:{type:'string'}};

// The local reader never accepts an executable, URL, output path or raw codec command.
export const inspectPortableMediaSchema={
 type:'object',additionalProperties:false,required:['file','provider'],
 properties:{
  file:{...nonempty,description:'Absolute path to a local regular file, up to 64 MiB.'},
  provider:{enum:['ffmpeg.wasm','mediabunny']},
  crossCheck:{type:'boolean',description:'Ask the other reader about this exact input. Compare common fields.'},
  decode:{type:'boolean',description:'An explicit decode requires acknowledgeCost:true. Use ffmpeg.wasm for general A/V.'},
  acknowledgeCost:{type:'boolean'},
  streamIndices:{type:'array',minItems:1,items:int(0,2147483647),uniqueItems:true},
  maxInputBytes:int(1,67108864),maxOutputBytes:int(1024,4194304),timeoutMs:int(100,120000)
 }
};

export const inspectAssetManifestSchema124={
 type:'object',additionalProperties:false,
 required:['file','url'],
 properties:{
  file:{...nonempty,description:'Absolute path to a local HLS, DASH, glTF or GLB manifest. Reads metadata only.'},
  url:{...nonempty,description:'Original manifest URL used as the base for relative declarations. No request is sent.'},
  format,maxBytes:{...int(1,2097152),default:2097152},maxEntries:{...int(1,100000),default:10000},
  maxTimelineRepeats:{...int(1,100000),default:10000},
  allowInvalidDashSegmentListTiming:{type:'boolean'},
  isolateInvalidDashRepresentations:{type:'boolean'},
  includeSensitiveURLs:{type:'boolean',default:false},acknowledgeSensitive:{type:'boolean'}
 },
 allOf:[{if:{required:['includeSensitiveURLs'],properties:{includeSensitiveURLs:{const:true}}},then:{required:['acknowledgeSensitive'],properties:{acknowledgeSensitive:{const:true}}}}]
};

const selection={
 type:'object',additionalProperties:false,required:['mode'],
 properties:{
  mode:{enum:['all','selected']},
  languages:{...textList,description:'Language filters for declared dependencies. Omit to keep the eligible language inventory.'},
  variantIds:{...idList,description:'Variant IDs observed in the root HLS master or unambiguous DASH representation IDs.'},
  representationKeys:{...idList,description:'Static DASH occurrence keys returned by manifest inspection.'},
  manifestSha256:{type:'string',pattern:'^[a-fA-F0-9]{64}$',description:'Digest of the inspected static DASH root manifest when using representationKeys.'}
 },
 oneOf:[
  {properties:{mode:{const:'all'}},not:{anyOf:['variantIds','representationKeys','manifestSha256'].map(field=>({required:[field]}))}},
  {properties:{mode:{const:'selected'}},required:['variantIds'],not:{anyOf:[{required:['representationKeys']},{required:['manifestSha256']}]}},
  {properties:{mode:{const:'selected'}},required:['representationKeys','manifestSha256'],not:{required:['variantIds']}}
 ]
};
export const collectMediaAssetsSchema124={
 type:'object',additionalProperties:false,required:['url','directory','acknowledgeCost'],
 description:'Acquire selected, declared manifest dependencies to a fresh local directory with explicit budgets. Makes new requests within the selected transport and origin policy.',
 properties:{
  url:{...nonempty,description:'HTTP(S) URL of the root manifest.'},
  directory:{...nonempty,description:'Absolute path to a fresh collection directory.'},
  format,selection,acknowledgeCost:{const:true},acknowledgeBrowserTrust:{type:'boolean'},transport:{enum:['browser','node'],default:'browser'},
  includeOutsidePeriod:{type:'boolean',default:false,description:'For DASH archive work, include declared dependencies known to lie entirely outside their Period. Timing gaps remain explicit.'},
  maxFiles:{...int(1,100000),default:500},maxManifestEntries:{...int(1,100000),default:10000},maxBytes:{...int(1,68719476736),default:536870912},
  maxDepth:{...int(1,20),default:6},timeoutMs:{...int(100,3600000),default:30000},liveCaptureMs:{...int(0,600000),default:0},pollMs:{...int(100,30000),default:1000},
  allowedOrigins:{...textList,description:'Explicit allowed HTTP(S) origins. Defaults to root manifest origin.'},
  headers:headerMap,originHeaders:{type:'object',additionalProperties:headerMap},shareHeaders:{type:'boolean',default:false}
 }
};
