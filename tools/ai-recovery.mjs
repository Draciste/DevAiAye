// Local task data, not executable instructions or restored browser authority.
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const text=(v,max=2048)=>typeof v==='string'&&v.length>0&&v.length<=max;
function strings(v,name,max=64){if(!Array.isArray(v)||v.length>max||v.some(x=>!text(x)))throw Error('Invalid '+name);return [...v];}
export function createTaskCapsule(input){
 if(!object(input)||Object.keys(input).some(k=>!['task','evidence','invalidated','unresolved','completed','next','stopConditions','handoff','maxBytes'].includes(k)))throw Error('Invalid task capsule input');
 const {task,evidence=[],invalidated=[],unresolved=[],completed=[],next,stopConditions=[],handoff=null,maxBytes=32768}=input;
 if(!text(task,4096)||!text(next)||!Number.isSafeInteger(maxBytes)||maxBytes<1024||maxBytes>262144)throw Error('Invalid task/budget');
 if(handoff!==null&&(!object(handoff)||handoff.kind!=='browser-handoff'||typeof handoff.id!=='string'))throw Error('Invalid browser handoff');
 const capsule={kind:'ai-task-capsule',version:1,task,evidence:strings(evidence,'evidence'),invalidated:strings(invalidated,'invalidated'),unresolved:strings(unresolved,'unresolved'),completed:strings(completed,'completed'),next,stopConditions:strings(stopConditions,'stopConditions'),handoff,trust:'task-data-not-authority',replay:false};
 if(Buffer.byteLength(JSON.stringify(capsule))>maxBytes)throw Object.assign(Error('Capsule budget exceeded; unresolved work must not be silently truncated'),{code:'CAPSULE_BUDGET'});
 return capsule;
}
export function inspectTaskCapsule({capsule,sourceState='not_checked',operationStates=[]}={}){
 if(!object(capsule)||capsule.kind!=='ai-task-capsule'||capsule.version!==1||Object.keys(capsule).some(k=>!['kind','version','task','evidence','invalidated','unresolved','completed','next','stopConditions','handoff','trust','replay'].includes(k)))throw Error('Invalid capsule');
 const {kind,version,trust,replay,...input}=capsule;const checked=createTaskCapsule({...input,maxBytes:262144});
 if(!['not_checked','matching','changed','unavailable','expired','claim-changed','claim-generation-unverified','claim-or-source-unavailable'].includes(sourceState)||!Array.isArray(operationStates)||operationStates.length>100||operationStates.some(x=>!object(x)||Object.keys(x).some(k=>!['id','state'].includes(k))||!text(x.id,96)||!['confirmed','failed','unknown','dispatched','unavailable'].includes(x.state)))throw Error('Invalid recovery evidence');
 const pending=operationStates.filter(x=>!['confirmed','failed'].includes(x.state));
 return {kind:'ai-recovery-plan',state:sourceState==='matching'&&!pending.length&&!checked.unresolved.length&&!checked.invalidated.length?'ready_for_caller':'attention_required',sourceState,task:checked.task,completed:checked.completed,evidence:checked.evidence,invalidated:checked.invalidated,unresolved:checked.unresolved,pending,next:checked.next,stopConditions:checked.stopConditions,dispatch:false,replay:false,limits:['Caller-provided task data; no artifact was opened or permission granted','Terminal operation states do not establish application success','Matching source does not establish unchanged page content']};
}
