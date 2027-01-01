import {readGuideSchema} from './guide-resources.mjs';
import {disposableScenarios084Schemas} from './disposable-scenarios084.mjs';
import {runEvidence084Schemas} from './run-evidence084.mjs';
import {artifact082Schemas} from './schema-feedback082.mjs';
import {peer074OfflineSchemas} from './peer074.mjs';
import {opencli073OfflineSchemas} from './opencli073.mjs';
import {googleChrome071OfflineSchemas} from './googlechrome071.mjs';
import {fieldEvidence069Schemas} from './field-evidence069.mjs';
import {hostileSignals067OfflineSchemas} from './hostile-signals067.mjs';
import {VALUE_CONTEXT_066_SCHEMA} from './value-context066.mjs';
import {representationAdvice065OfflineSchemas} from './representation-advice065.mjs';
import {lighthouse064Schemas} from './lighthouse/provider.mjs';
import {expansion062OfflineSchemas} from './evidence-expansion062.mjs';
import {expansionWorkflow062OfflineSchemas} from './workflow-expansion062.mjs';
import {expansionMedia062OfflineSchemas} from './media-expansion062.mjs';
import {adoption061OfflineSchemas} from './browser-adoption061.mjs';
import {workflow061OfflineSchemas} from './workflow-adoption061.mjs';
import {diagnosticProvider061Schemas} from './diagnostic-provider061.mjs';
import {artifact059Schemas} from './artifact-inspect059.mjs';
import {assessment059Schemas} from './evidence059.mjs';
import {artifact057Schemas} from './artifact-analysis057.mjs';
import {mining057OfflineSchemas} from './datamining057.mjs';
import {eventWindowSchema} from './event-window.mjs';
import {workflowLocal056Schemas} from './workflow-local056.mjs';
import {addonOfflineSchemas} from './browser-addons046.mjs';
import {batchOfflineSchemas} from './browser-batch047.mjs';
import {parityArtifactSchemas,parityArtifactDescriptions} from './parity-artifacts.mjs';
import {inspectAssetManifestSchema124,inspectPortableMediaSchema} from './media-contracts124.mjs';
const lighthouseActivity=Object.freeze({browserContact:'local-authorized',network:'page-navigation-possible',subprocess:'yes',localWrite:'explicit-output'});
const workflowEvidenceDescriptions={
 inspectPortableMedia:'Read a local media file using ffmpeg.wasm or Mediabunny in a scoped subprocess. Optional second reader and cost-acknowledged decode. No browser, URL or native executable override.',
 readGuide:'Read the exact installed guide or section, optionally from a matching resource ZIP. Full documents are available on request.',
 listDisposableScenarios084:'List fixed offline fixtures and selectable engine families without launching them.',
 runDisposableScenario084:'Launch an owned browser and worker, test a fixed fixture against independent state, and report cleanup.',
 readWorkflowRun084:'Read or wait for a bounded revision of an existing batch checkpoint without replaying it.',
 exportWorkflowReplay084:'Export a versioned checkpoint timeline and explicitly selected evidence files to a fresh local bundle.'
};
const active={
 inspectPortableMedia:{browserContact:'none',network:'none',subprocess:'yes',localWrite:'none'},
 readGuide:{browserContact:'none',network:'none',subprocess:'no',localWrite:'none'},
 listDisposableScenarios084:{browserContact:'none',network:'none',subprocess:'no',localWrite:'none'},
 readWorkflowRun084:{browserContact:'none',network:'none',subprocess:'no',localWrite:'none'},
 runDisposableScenario084:{browserContact:'may-launch-local',network:'isolated-loopback-transport',subprocess:'yes',localWrite:'temporary-profile'},
 exportWorkflowReplay084:{browserContact:'none',network:'none',subprocess:'no',localWrite:'explicit-output'},
 captureProviderHeap:{browserContact:'local-authorized',network:'provider-transport',subprocess:'possible',localWrite:'explicit-output'},
 runLighthouseAudit:lighthouseActivity,
 runLighthouseFlow:lighthouseActivity,
 collectLighthouseArtifacts:lighthouseActivity,
 openLocalTraceViewer:{browserContact:'none',network:'bounded-loopback-listener',subprocess:'no',localWrite:'none'},
 closeLocalTraceViewer:{browserContact:'none',network:'closes-owned-loopback-listener',subprocess:'no',localWrite:'none'}
};
// 'offline' is the legacy dispatch class. Consult activity for execution effects.
export const offlineContracts082=Object.freeze(Object.fromEntries(Object.entries({selectEventWindow:eventWindowSchema,readGuide:readGuideSchema,...artifact082Schemas,...peer074OfflineSchemas,...opencli073OfflineSchemas,...googleChrome071OfflineSchemas,...fieldEvidence069Schemas,...expansion062OfflineSchemas,...expansionWorkflow062OfflineSchemas,...expansionMedia062OfflineSchemas,...adoption061OfflineSchemas,...workflow061OfflineSchemas,...diagnosticProvider061Schemas,...lighthouse064Schemas,...hostileSignals067OfflineSchemas,...representationAdvice065OfflineSchemas,inspectValueContext066:VALUE_CONTEXT_066_SCHEMA,inspectAssetManifestFile:inspectAssetManifestSchema124,inspectPortableMedia:inspectPortableMediaSchema,...artifact059Schemas,...assessment059Schemas,...artifact057Schemas,...mining057OfflineSchemas,...workflowLocal056Schemas,...parityArtifactSchemas,...addonOfflineSchemas,...disposableScenarios084Schemas,...runEvidence084Schemas,...batchOfflineSchemas}).map(([k,v])=>[k,{kind:'offline',...(Object.hasOwn(active,k)?{kindMeaning:'Legacy dispatch class. Consult activity for browser, process and listener effects.'}:{}),entry:'parity',inputSchema:v,...(k==='readGuide'?{guide:'CATALOG.md'}:{}),description:k==='selectEventWindow'?'Separate starts from overlaps in a half-open elapsed time window. Record missing ends and conflicting IDs. Local input only.':workflowEvidenceDescriptions[k]??parityArtifactDescriptions[k],...(Object.hasOwn(active,k)?{activity:active[k]}:{})}])));
