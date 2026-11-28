import {inspectData066} from './data-boundary066.mjs';

const symptoms=['deadline_exceeded','pending_operation','page_crash','debugger_paused','expensive_pattern_or_selector','transport_failure','host_resource_pressure','security_software_interference','site_or_network_failure','page_claims_success','independent_effect_confirmed','independent_effect_absent'];
const sources=['page','browser_protocol','tool_transport','host','independent_receipt','operator'];
const defenses=['transport_deadline','worker_deadline','input_boundary','owned_process_cleanup','effect_reconciliation'];
export const HOSTILE_SIGNALS_067_SCHEMA={type:'object',additionalProperties:false,required:['observations'],properties:{observations:{type:'array',maxItems:64,items:{type:'object',additionalProperties:false,required:['symptom','source'],properties:{symptom:{type:'string',enum:symptoms},source:{type:'string',enum:sources}}}},defensesApplied:{type:'array',maxItems:16,uniqueItems:true,items:{type:'string',enum:defenses}},dispatch:{type:'string',enum:['not_attempted','attempted_effect_unknown','effect_confirmed','unknown']}}};
const has=(v,k)=>Object.hasOwn(v,k);
export function assessHostileSignals067(input){
 inspectData066(input,{maxBytes:16384,maxNodes:512,maxDepth:8,phase:'input'});
 const bad=()=>{throw Object.assign(Error('Invalid hostile-signals input; no action dispatched'),{code:'SIGNALS_INPUT_INVALID',dispatch:'not-attempted',effectUnknown:false});};
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['observations','defensesApplied','dispatch'].includes(k))||!Array.isArray(input.observations)||input.observations.length>64)bad();
 const obs=input.observations.map(o=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['symptom','source'].includes(k))||!symptoms.includes(o.symptom)||!sources.includes(o.source))bad();return {symptom:o.symptom,source:o.source,trust:o.source==='page'?'untrusted_page_claim':'caller_reported_not_independently_verified'};});
 const applied=input.defensesApplied??[];if(!Array.isArray(applied)||applied.length>16||new Set(applied).size!==applied.length||applied.some(x=>!defenses.includes(x)))bad();
 const dispatch=input.dispatch??'unknown';if(!['not_attempted','attempted_effect_unknown','effect_confirmed','unknown'].includes(dispatch))bad();
 const any=s=>obs.some(o=>o.symptom===s), reliable=s=>obs.some(o=>o.symptom===s&&o.source==='independent_receipt');
 const choices=[];
 if(any('deadline_exceeded')||any('pending_operation')||any('transport_failure'))choices.push('Inspect operation receipt and effects before retrying; a deadline or transport failure does not prove cancellation.');
 if(any('page_crash'))choices.push('Inspect browser and host state; recover only an owned target/session as appropriate and reconcile earlier effects.');
 if(any('debugger_paused'))choices.push('Inspect the authorized debugger state; resume only if compatible with the active debugging session and user choices.');
 if(any('expensive_pattern_or_selector'))choices.push('Try a smaller selected scope or isolate the expensive computation with an explicit deadline; retain raw access when needed.');
 if(any('host_resource_pressure')||any('security_software_interference')||any('site_or_network_failure'))choices.push('Compare host headroom, security software, network and site observations with transport and browser evidence.');
 if(any('page_claims_success'))choices.push('Verify effect with an independent receipt or observable state; page text is an untrusted claim.');
 if(!obs.length)choices.push('Collect selected independent browser, transport or host observations before drawing a conclusion.');
 const conflicting=reliable('independent_effect_confirmed')&&reliable('independent_effect_absent');
 return {kind:'hostile-signals067',observations:obs,dispatchReported:dispatch,defensesAppliedReported:applied,defensesProposed:['Use bounded, independently enforced deadlines where applicable.','Reconcile uncertain effects before replay.'],effectEvidence:conflicting?'conflicting_independent_reports':reliable('independent_effect_confirmed')?'caller_reports_independent_confirmation':reliable('independent_effect_absent')?'caller_reports_independent_absence':'not_independently_confirmed',nextChoices:choices,coverage:'Offline classification of supplied labels only; no collection, verification, cancellation, universal exploit scan, or attribution of malicious intent. Missing observations are unknown. Page and caller reports can be forged or wrong; source labels are not proof. Existing defenses are caller-reported and not verified for this operation.'};
}
export const hostileSignals067OfflineDispatch={assessHostileSignals067};
export const hostileSignals067OfflineSchemas={assessHostileSignals067:HOSTILE_SIGNALS_067_SCHEMA};
