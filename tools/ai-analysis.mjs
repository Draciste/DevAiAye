import {qualifyCoverage,qualifyOutcome,evaluateFreshness,compareRepresentations,traceProvenance} from './ai-evidence.mjs';
import {diagnoseProgress,recommendProbe,qualifyCapabilities,interpretField} from './ai-diagnostics.mjs';
import {createTaskCapsule,inspectTaskCapsule} from './ai-recovery.mjs';
export const aiAnalyses=Object.freeze({coverage:qualifyCoverage,outcome:qualifyOutcome,freshness:evaluateFreshness,representations:compareRepresentations,provenance:traceProvenance,progress:diagnoseProgress,probe:recommendProbe,capabilities:qualifyCapabilities,field:interpretField,capsule:createTaskCapsule,recovery:inspectTaskCapsule});
export function analyzeEvidence(method,input){if(!Object.hasOwn(aiAnalyses,method))throw Error('Unknown AI analysis');return aiAnalyses[method](input);}
