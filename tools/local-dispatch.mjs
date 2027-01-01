import {readGuide} from './guide-resources.mjs';
import {disposableScenarios084Dispatch} from './disposable-scenarios084.mjs';
import {runEvidence084Dispatch} from './run-evidence084.mjs';
import {peer074OfflineDispatch} from './peer074.mjs';
import {opencli073OfflineDispatch} from './opencli073.mjs';
import {googleChrome071OfflineDispatch} from './googlechrome071.mjs';
import {fieldEvidence069Dispatch} from './field-evidence069.mjs';
import {hostileSignals067OfflineDispatch} from './hostile-signals067.mjs';
import {inspectData066} from './data-boundary066.mjs';
import {types} from 'node:util';
import {offlineContracts082} from './offline-contracts082.mjs';
import {createRequire} from 'node:module';
import {schemaFailure082} from './schema-feedback082.mjs';
import {writeArtifact} from './local-artifacts.mjs';
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const ajv082=new Ajv({strict:false,validateFormats:false}),validators082=new Map();
import {inspectValueContext066} from './value-context066.mjs';
import {representationAdvice065OfflineDispatch} from './representation-advice065.mjs';
import {lighthouse064Dispatch} from './lighthouse/provider.mjs';
import {expansion062OfflineDispatch} from './evidence-expansion062.mjs';
import {expansionWorkflow062OfflineDispatch} from './workflow-expansion062.mjs';
import {expansionMedia062OfflineDispatch} from './media-expansion062.mjs';
import {adoption061OfflineDispatch} from './browser-adoption061.mjs';
import {workflow061OfflineDispatch} from './workflow-adoption061.mjs';
import {diagnosticProvider061Dispatch} from './diagnostic-provider061.mjs';
import {artifact059Dispatch} from './artifact-inspect059.mjs';
import {assessment059Dispatch} from './evidence059.mjs';
import {artifact057Dispatch} from './artifact-analysis057.mjs';
import {mining057OfflineDispatch} from './datamining057.mjs';
import {selectEventWindow} from './event-window.mjs';
import {workflowLocal056Dispatch} from './workflow-local056.mjs';
import {parityArtifactDispatch} from './parity-artifacts.mjs';
import {addonOfflineDispatch} from './browser-addons046.mjs';
import {batchOfflineDispatch} from './browser-batch047.mjs';
import {inspectAssetManifestFile} from './media-collection.mjs';
import {inspectMediaArtifact} from './media-artifacts.mjs';
function inspectPortableMedia(request){
 if(!['ffmpeg.wasm','mediabunny'].includes(request.provider))throw Error('Choose a portable media reader.');
 return inspectMediaArtifact({...request});
}
const localImplementations066={inspectPortableMedia,selectEventWindow,readGuide,writeArtifact,inspectAssetManifestFile,...peer074OfflineDispatch,...opencli073OfflineDispatch,...googleChrome071OfflineDispatch,...fieldEvidence069Dispatch,...hostileSignals067OfflineDispatch,inspectValueContext066,...expansion062OfflineDispatch,...expansionWorkflow062OfflineDispatch,...expansionMedia062OfflineDispatch,...adoption061OfflineDispatch,...workflow061OfflineDispatch,...diagnosticProvider061Dispatch,...lighthouse064Dispatch,...representationAdvice065OfflineDispatch,...artifact059Dispatch,...assessment059Dispatch,...artifact057Dispatch,...mining057OfflineDispatch,...workflowLocal056Dispatch,...parityArtifactDispatch,...addonOfflineDispatch,...disposableScenarios084Dispatch,...runEvidence084Dispatch,...batchOfflineDispatch};

// Preserve synchronous versus Promise return contracts while guarding both surfaces.
export const localArtifactDispatch=Object.fromEntries(Object.entries(localImplementations066).map(([name,fn])=>[name,function(...args){
 try{inspectData066(args,{phase:'input',...(['exchangeSnapshot074','reconstructSnapshot074'].includes(name)?{maxDepth:70}:{})});}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 const validate=value=>{try{inspectData066(value??null,{maxBytes:100663296,maxNodes:1000000,phase:'output'});}catch(e){e.dispatch='attempted-result-unusable';e.effectUnknown=true;throw e;}return value;};
 const schema=offlineContracts082[name]?.inputSchema;
 if(schema){let validator=validators082.get(name);if(!validator){validator=ajv082.compile(schema);validators082.set(name,validator);}if(!validator(args[0]))throw schemaFailure082(validator.errors,{method:name});}
 const value=fn(...args);return types.isPromise(value)?value.then(validate):validate(value);
}]));
