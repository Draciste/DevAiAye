import path from 'node:path';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {resultField,pathSchema} from './workflow-test-evidence.mjs';
import {validateBatchStoredArtifacts,inspectBatch, isBatchStepId, storedBatchResultArtifact} from './batch-runner047.mjs';
import {exportEvidenceBundle} from './media-expansion062.mjs';
import {workflowObservationReceipt076} from './feedback076.mjs';

const token = {type:'string',pattern:'^[a-f0-9]{64}$'};
const text = {type:'string',minLength:1,maxLength:4096};
const offsetSchema = {type:'integer',minimum:0,maximum:200};
const limits = 'Durable checkpoint view. Intermediate transient events can be absent. Never resumes execution or verifies server state.';
const iso = value => typeof value === 'string' && value.length <= 30 && Number.isFinite(Date.parse(value)) ? value : null;
const bounded = value => typeof value === 'string' && value.length <= 160 ? value : null;
const id = value => typeof value === 'string' && /^[\w-]{1,96}$/.test(value);
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
function objectKeys(value, keys) {
 if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k=>!keys.includes(k))) {
  throw new TypeError('Invalid workflow evidence options.');
 }
}

async function readCheckpoint(directory) {
 for (const backoff of [10,25,50,100]) {
  try { return await inspectBatch(directory); }
  catch (error) { if (error?.code !== 'LOCAL_JSON_CHANGED') throw error; }
  await delay(backoff);
 }
 return inspectBatch(directory);
}

async function snapshot(directory, local) {
 if (typeof directory !== 'string' || directory.length > 4096 || !path.isAbsolute(directory)) throw new TypeError('Absolute checkpoint directory required.');
 const input = await readCheckpoint(directory);
 if(local) local.checkpoint=input;
 if (input.version !== 1 || !id(input.runId) || !hex(input.digest) ||
     !Array.isArray(input.steps) || input.steps.length > 200 || !bounded(input.status) ||
     new Set(input.steps.map(step=>step?.id)).size !== input.steps.length ||
     input.steps.some(step=>!isBatchStepId(step?.id) || !bounded(step.method) || !bounded(step.status))) {
  throw new Error('Invalid workflow checkpoint identity or step projection.');
 }
 const steps = input.steps.map(step=>{
  const artifact = storedBatchResultArtifact(step);
  const {stepDiagnostic}=workflowObservationReceipt076(step);
  return {id:step.id, method:step.method, kind:bounded(step.kind), status:step.status,
   attempt:Number.isSafeInteger(step.attempt) ? step.attempt : null,
   operationId:id(step.operationId) ? step.operationId : null,
   dispatchedAt:iso(step.dispatchedAt), completedAt:iso(step.completedAt),
   delivery:bounded(step.delivery), errorCode:bounded(step.errorCode),
   ...(['offer','readiness'].includes(stepDiagnostic?.phase)?{stepDiagnostic}:{}),
   artifact:artifact ? {name:artifact.artifact, bytes:artifact.bytes, sha256:artifact.sha256} : null};
 });
 const data = {version:1,runId:input.runId,planDigest:input.digest,state:input.status,updatedAt:iso(input.updatedAt),steps};
 return {...data,revision:createHash('sha256').update(JSON.stringify(input)).digest('hex')};
}

export async function readWorkflowRun084(options={}) {
 objectKeys(options,['directory','revision','offset','limit','waitMs']);
 const {directory,revision,offset=0,limit=20,waitMs=0}=options;
 if (revision!==undefined&&!hex(revision) ||
     !Number.isSafeInteger(offset)||offset<0||offset>200 || !Number.isSafeInteger(limit)||limit<1||limit>40 ||
     !Number.isSafeInteger(waitMs)||waitMs<0||waitMs>15000 ||
     (offset && !revision) || (waitMs && (!revision || offset))) throw new TypeError('Invalid workflow observation budget or cursor.');
 let current=await snapshot(directory);
 const deadline=performance.now()+waitMs;
 // A resume or reconciliation can update a paused, partial, or stopped checkpoint.
 while (revision===current.revision&&current.state!=='completed'&&performance.now()<deadline) {
  await delay(Math.min(250,Math.max(0,deadline-performance.now())),undefined,{ref:true});
  current=await snapshot(directory);
 }
 const {steps,...detail}=current;
 const base={kind:'workflow-run-view084',...detail,stepCount:steps.length,limits};
 if (offset && revision!==detail.revision) return {...base,continuity:'snapshot-changed',steps:[],nextOffset:0};
 if (waitMs && revision===detail.revision) return {...base,continuity:'unchanged',waitOutcome:detail.state==='completed'?'completed':'deadline',steps:[],nextOffset:null};
 const page=steps.slice(offset,offset+limit);
 return {...base,continuity:revision===undefined?'initial':revision===detail.revision?'same-revision':'snapshot-changed',
  steps:page,nextOffset:offset+page.length<steps.length?offset+page.length:null};
}

export async function exportWorkflowReplay084(options={}) {
 objectKeys(options,['directory','outputDirectory','artifacts','expectedRevision']);
 const {directory,outputDirectory,artifacts,expectedRevision}=options;
 if(!Array.isArray(artifacts)||artifacts.length<1||artifacts.length>30) throw new TypeError('Select 1–30 explicit artifacts.');
 if(expectedRevision!==undefined&&!hex(expectedRevision)) throw new TypeError('Invalid expected workflow revision.');
 const local={};
 const current=await snapshot(directory,local);
 if(expectedRevision!==undefined&&current.revision!==expectedRevision)
  throw Object.assign(new Error('Workflow checkpoint revision changed. Read the latest view before exporting.'),{code:'WORKFLOW_REVISION_CHANGED',dispatch:'not-attempted',effectUnknown:false});
 const links=artifacts.map(item=>{
  objectKeys(item,['id','path','kind','stepId','resultPath']);
  if (!current.steps.some(step=>step.id===item.stepId)) throw new TypeError('Artifact must name an existing step in this revision.');
  return {stepId:item.stepId,artifactId:item.id,...(item.resultPath!==undefined?{resultPath:item.resultPath,binding:'exact-utf8-result'}:{})};
 });
 const bound=artifacts.filter(x=>x.resultPath!==undefined);
 const expected=new Map();
 if(bound.length){
  const state=local.checkpoint;
  if(state.status!=='completed'||state.steps.some(x=>x.evidenceInvalidated||x.dependencyUnavailable||
      !['completed','effect-confirmed','state-observed'].includes(x.status)))
   throw Error('A completed run is required for a result binding.');
  const values=await validateBatchStoredArtifacts(directory,state,{retain:bound.map(x=>x.stepId)});
  for(const item of bound){
   const value=resultField(values.get(item.stepId),item.resultPath);
   if(typeof value!=='string'||!value.isWellFormed())throw Error('Use an existing text result path.');
   expected.set(item.id,createHash('sha256').update(value,'utf8').digest('hex'));
  }
 }
 const {steps,...run}=current;
 const timeline=steps.flatMap(step=>[
  ...(step.dispatchedAt?[{at:step.dispatchedAt,stepId:step.id,event:'dispatch-recorded'}]:[]),
  ...(step.completedAt?[{at:step.completedAt,stepId:step.id,event:'completion-recorded',state:step.status}]:[])
 ]).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
 return exportEvidenceBundle({directory:outputDirectory,
  artifacts:artifacts.map(({stepId,resultPath,...artifact})=>artifact),
  metadata:{workflowReplay:{version:1,run,steps,timeline,links,association:'caller-selected evidence',limits,
   resultBinding:'Only links labelled exact-utf8-result match a recorded result. Other files are caller selections.'}}},
  {verifyBytes:(id,bytes)=>{
   if(expected.has(id)&&expected.get(id)!==createHash('sha256').update(bytes).digest('hex'))
    throw Object.assign(Error('Selected file differs from the recorded text result'),{code:'WORKFLOW_ARTIFACT_MISMATCH'});
  }});
}

export const runEvidence084Schemas={
 readWorkflowRun084:{type:'object',additionalProperties:false,required:['directory'],properties:{directory:text,revision:token,
  offset:offsetSchema,limit:{type:'integer',minimum:1,maximum:40},waitMs:{type:'integer',minimum:0,maximum:15000}}},
 exportWorkflowReplay084:{type:'object',additionalProperties:false,required:['directory','outputDirectory','artifacts'],
  properties:{directory:text,outputDirectory:text,expectedRevision:token,artifacts:{type:'array',minItems:1,maxItems:30,items:{type:'object',
   additionalProperties:false,required:['id','path','kind','stepId'],properties:{id:text,path:text,kind:text,stepId:text,resultPath:pathSchema}}}}}
};
export const runEvidence084Dispatch={readWorkflowRun084,exportWorkflowReplay084};
