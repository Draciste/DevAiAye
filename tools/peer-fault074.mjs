import {createFaultTracker074} from './peer-data074.mjs';
import {inspectData066} from './data-boundary066.mjs';
export const peerFault074Methods={
 taskFaults074(o={}){
  inspectData066(o,{maxBytes:4096,maxNodes:16,maxDepth:2});
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['action','taskId','maxTasks','maxKinds'].includes(k))||!['start','read','stop'].includes(o.action??'read'))throw Error('Invalid fault tracker options');
  const action=o.action??'read';
  if(action==='start'){
   if(typeof o.taskId!=='string'||!o.taskId||o.taskId.length>128)throw Error('Explicit bounded task ID required');
   if(this.peerFault074?.active)throw Error('A task fault tracker is already active in this client');
   this.peerFault074={taskId:o.taskId,active:true,tracker:createFaultTracker074({maxTasks:o.maxTasks??64,maxKinds:o.maxKinds??16}),recordingErrors:0};
  }else if(o.taskId!==undefined||o.maxTasks!==undefined||o.maxKinds!==undefined)throw Error('Start-only fault options');
  const state=this.peerFault074;if(!state)return {kind:'task-faults074',state:'not-started',scope:'No global exception handlers or background polling installed'};
  if(action==='stop')state.active=false;
  return {kind:'task-faults074',state:state.active?'active':'stopped',taskId:state.taskId,recordingErrors:state.recordingErrors,report:state.tracker.report(),limits:'This BrowserAccess instance, explicitly enabled transport-call failures only. Other processes, all page exceptions, internal integrity and task success are not inferred.'};
 }
};
export function recordTransportFault074(client,error){const state=client.peerFault074;if(!state?.active)return;try{state.tracker.record({taskId:state.taskId,kind:'transport-call-failure',error});}catch{state.recordingErrors++;}}
export const peerFault074Schemas={taskFaults074:{type:'object',additionalProperties:false,properties:{action:{enum:['start','read','stop']},taskId:{type:'string',minLength:1,maxLength:128},maxTasks:{type:'integer',minimum:1,maximum:256},maxKinds:{type:'integer',minimum:1,maximum:64}}}};
