// Offline comparison of two predeclared conditions. No browser actions or remote judges.
import { isDeepStrictEqual } from 'node:util';
import { assessTrial, extendedSummary, evaluationSummary, pairedSensitivity, followUpSummary } from './trial-analysis.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, statSync, lstatSync, openSync, fstatSync, readSync, closeSync, constants } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseJSON066 } from './data-boundary066.mjs';

// Plans, results, assessments and independent observations share a wire contract.
// Comparing the numbers after a lossy parse would make different inputs equal.
export function parseTrialJSON(raw) {
  try {
    return parseJSON066(raw,{decimalRoundTrip:true,maxDepth:128,maxNodes:2000000});
  } catch (error) {
    const reason=error.diagnostic?.reason;
    if (!reason) throw error;
    throw new Error('Rejected trial JSON ('+reason+'). '+error.diagnostic.next,{cause:error});
  }
}

const requireThat = (ok, message) => { if (!ok) throw Error(message); };
const text = s => typeof s === 'string' && s.trim().length && s.length <= 2048 && s.isWellFormed();
const id = s => text(s) && /^[a-z0-9][a-z0-9._-]{0,95}$/i.test(s);
const positive = n => Number.isSafeInteger(n) && n > 0;
const metric = n => n === null || (Number.isSafeInteger(n) && n >= 0);
function fields(row, names) {
  requireThat(row && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).every(key => names.includes(key)), 'Unexpected record or field');
}
// Describe controlled dimensions separately from the facts to be measured.
// Values identify conditions (e.g. "signed-out"), never account IDs or profiles on disk.
function validateContext(value,expected){
  if(value===undefined)return;
  fields(value,expected===undefined
    ? ['engine','browserVersion','language','market','currency','location','account','profile','filter','scenario','platform']
    : Object.keys(expected));
  requireThat((expected!==undefined||Object.keys(value).length>0) && Object.values(value).every(s=>
    (s===null && expected!==undefined) || text(s) && s===s.trim() && s.length<=120 && !/[\x00-\x1f]/.test(s)),
    'Invalid comparison context');
}
function validateFacts(facts,expected){
  if(facts===undefined)return;
  requireThat(facts && typeof facts==='object' && !Array.isArray(facts),'Expected a fact map');
  const keys=Object.keys(facts);
  requireThat(keys.length<=24 && (keys.length>0 || expected!==undefined),'Invalid number of facts');
  for(const key of keys){
    const value=facts[key];
    requireThat(id(key) && (expected===undefined || Object.hasOwn(expected,key)) &&
      (typeof value==='boolean'||Number.isSafeInteger(value)||text(value)||expected!==undefined&&value===null),
      'Invalid or undeclared fact');
  }
}
function unique(set, value, label) {
  requireThat(!set.has(value), 'Duplicate '+label);
  set.add(value);
}
const pairKey = ({arm,task,round}) => [arm,task,round].join('/');
const key = row => pairKey(row)+'/'+row.attempt;

export function prepare(raw) {
  const plan = parseTrialJSON(raw);
  fields(plan,['schema','arms','rounds','tasks','currency','costBasis','followUp']);
  requireThat(plan.schema===1 && Array.isArray(plan.arms) && plan.arms.length===2 &&
    plan.arms.every(id) && new Set(plan.arms).size===2, 'Expected two distinct build or configuration IDs');
  requireThat(positive(plan.rounds) && Array.isArray(plan.tasks) && plan.tasks.length &&
    plan.tasks.length*plan.rounds <= 10000, 'Invalid trial count');
  requireThat(typeof plan.currency==='string' && /^[A-Z]{3}$/.test(plan.currency) &&
    ['estimated','billed'].includes(plan.costBasis), 'Declare one currency and cost basis');
  if(plan.followUp!==undefined){
    const rule=plan.followUp;
    fields(rule,['arm','triggers']);
    requireThat(plan.arms.includes(rule.arm) && Array.isArray(rule.triggers) &&
      rule.triggers.length>0 && rule.triggers.length<=16 && rule.triggers.every(k=>id(k)&&k!=='none') &&
      new Set(rule.triggers).size===rule.triggers.length,'Invalid follow-up arm or trigger list');
  }
  const tasks=new Set();
  for (const task of plan.tasks) {
    fields(task,['id','condition','target','result','route','allowedRoutes','writes','dependentCalls','maxEvidenceAgeMs','requireReplyEvidence','family','facts','context','requireTabCount']);
    requireThat(task.family===undefined||id(task.family),'Invalid task family');
    validateFacts(task.facts);
    validateContext(task.context);
    requireThat(task.requireTabCount===undefined||typeof task.requireTabCount==='boolean','Invalid tab count policy');
    requireThat(id(task.id) && [task.condition,task.target,task.result].every(text) &&
      (task.route===undefined || text(task.route)), 'Invalid task, condition, target, result or route');
    if (task.allowedRoutes !== undefined)
      requireThat(task.route===undefined && Array.isArray(task.allowedRoutes) && task.allowedRoutes.length>0 &&
        task.allowedRoutes.length<=16 && task.allowedRoutes.every(text) &&
        new Set(task.allowedRoutes).size===task.allowedRoutes.length, 'Use route or distinct allowedRoutes');
    for (const field of ['writes','dependentCalls','maxEvidenceAgeMs'])
      requireThat(task[field]===undefined || task[field]!==null && metric(task[field]),'Invalid '+field);
    requireThat(task.requireReplyEvidence===undefined || typeof task.requireReplyEvidence==='boolean','Invalid reply policy');
    unique(tasks,task.id,'task');
  }
  return {plan,planSha256:createHash('sha256').update(raw).digest('hex')};
}

// Opt-in local receipts. Observation data can select a digest, never a path.
// The digest covers the exact UTF-8 bytes, including which trial made the claim.
function proofReader(directory,planSha256){
 const root=resolve(directory);
 requireThat(lstatSync(root).isDirectory(),'A dedicated proof directory is required');
 let remaining=64*1024*1024;
 return row=>{
  requireThat(/^[a-f0-9]{64}$/.test(row.proof),'Proof must be a lowercase SHA-256 digest');
  const path=resolve(root,row.proof+'.json');
  const entry=lstatSync(path,{bigint:true});
  requireThat(entry.isFile()&&entry.size>0n&&entry.size<=1048576n&&entry.size<=BigInt(remaining),'Invalid proof size or type');
  const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
  let bytes;
  try{
   const opened=fstatSync(fd,{bigint:true});
   requireThat(opened.isFile()&&opened.ino===entry.ino&&opened.dev===entry.dev&&opened.size===entry.size,'Proof changed before reading');
   bytes=Buffer.alloc(Number(entry.size)+1);
   let count=0;
   while(count<bytes.length){
    const n=readSync(fd,bytes,count,bytes.length-count,null);
    if(!n)break;
    count+=n;
   }
   requireThat(count===bytes.length-1,'Proof length changed while reading');
   bytes=bytes.subarray(0,count);
  }finally{closeSync(fd);}
  remaining-=bytes.length;
  requireThat(createHash('sha256').update(bytes).digest('hex')===row.proof,'Proof digest mismatch');
  const record=parseTrialJSON(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes));
  fields(record,['planSha256','observation','evidence']);
  requireThat(record.planSha256===planSha256&&text(record.evidence),'Missing evidence or wrong proof plan');
  const keys=Object.keys(row).filter(k=>k!=='proof');
  fields(record.observation,keys);
  requireThat(keys.every(k=>Object.hasOwn(record.observation,k)&&isDeepStrictEqual(row[k],record.observation[k])),'Proof does not match observation');
 };
}

export function compare(raw, runs, observations, options) {
  const {plan,planSha256}=prepare(raw);
  let verify;
  if(options!==undefined){
    fields(options,['proofDirectory','expectedPlanSha256']);
    requireThat(options.expectedPlanSha256===planSha256,'Independent plan digest mismatch');
    requireThat(text(options.proofDirectory),'Missing proof directory');
    verify=proofReader(options.proofDirectory,planSha256);
  }
  const tasks=new Map(plan.tasks.map(v=>[v.id,v]));
  const rounds=plan.tasks.flatMap(({id:task})=>Array.from({length:plan.rounds},(_,i)=>({task,round:i+1})));
  const checks=new Map(), buckets=new Map(), evidence=new Set(), tickets=new Set();
  const identity=['arm','task','round','attempt','ticket'];
  for (const source of [runs,observations]) {
    fields(source,['planSha256','rows']);
    requireThat(source.planSha256===planSha256 && Array.isArray(source.rows) &&
      source.rows.length<=50000, 'Wrong plan fingerprint or invalid rows');
    const seen=new Set();
    for(const row of source.rows) {
      requireThat(row && plan.arms.includes(row.arm) && tasks.has(row.task) && positive(row.round) &&
        row.round<=plan.rounds && positive(row.attempt) && id(row.ticket), 'Unknown or invalid trial identity');
      unique(seen,key(row),'attempt');
    }
  }
  for(const row of observations.rows) {
    fields(row,[...identity,'proof','target','result','route','effects','cleanup','supportedAtReply','writes','dependentCalls','evidenceAgeMs','facts','context','tabsLeft']);
    validateContext(row.context,tasks.get(row.task).context??{});
    requireThat(row.tabsLeft===undefined||metric(row.tabsLeft),'Invalid tab count');
    validateFacts(row.facts,tasks.get(row.task).facts??{});
    for (const field of ['writes','dependentCalls','evidenceAgeMs'])
      requireThat(row[field]===undefined || metric(row[field]),'Invalid '+field);
    requireThat(row.supportedAtReply==null || typeof row.supportedAtReply==='boolean','Invalid reply evidence');
    requireThat(text(row.proof) && ['target','result','route'].every(k=>row[k]===null || text(row[k])) &&
      ['clean','unexpected',null].includes(row.effects) && ['clean','leftover',null].includes(row.cleanup),
      'Invalid observation. Use explicit null for unknowns');
    unique(evidence,row.proof,'proof reference');
    verify?.(row);
    checks.set(key(row),row);
  }
  for(const row of runs.rows) {
    fields(row,[...identity,'condition','claim','elapsedMs','humanMs','actions','costMicros','runner','review','tokens','bytesRead','bytesTransferred','interventions','trigger','followedUp']);
    if(row.trigger!==undefined||row.followedUp!==undefined){
      requireThat(plan.followUp?.arm===row.arm &&
        (row.trigger==null||row.trigger==='none'||plan.followUp.triggers.includes(row.trigger)) &&
        (row.followedUp==null||typeof row.followedUp==='boolean'),'Unexpected follow-up evidence');
    }
    for(const field of ['bytesTransferred','interventions'])
      requireThat(row[field]===undefined||metric(row[field]),'Invalid '+field);
    requireThat(row.bytesRead===undefined||metric(row.bytesRead),'Invalid bytes read');
    requireThat((row.tokens===undefined || metric(row.tokens)) &&
      [undefined,null,'passed','failed','blocked'].includes(row.runner) &&
      [undefined,null,'passed','failed','pending','error'].includes(row.review),'Invalid runner, review or tokens');
    requireThat(text(row.condition) && ['done','stopped','blocked'].includes(row.claim) &&
      ['elapsedMs','humanMs','actions','costMicros'].every(k=>metric(row[k])), 'Invalid claim or measurement');
    unique(tickets,row.ticket,'ticket');
    const task=tasks.get(row.task), check=checks.get(key(row));
    if(check) requireThat(check.ticket===row.ticket,'Observation belongs to another attempt');
    checks.delete(key(row));
    const reasons=[];
    let drift=task.condition!==row.condition;
    for(const [name,value] of Object.entries(task.context??{})){
      const actual=check?.context?.[name];
      if(actual!==value){
        drift=true;
        reasons.push('context-'+name+(actual==null?'-unknown':'-drift'));
      }
    }
    if(drift) reasons.push('condition-drift');
    if(!check) reasons.push('missing-observation');
    const assessment=assessTrial(task,row,check,reasons);
    const group=pairKey(row);
    if(!buckets.has(group)) buckets.set(group,[]);
    buckets.get(group).push({...row,...assessment,reasons,proof:check?.proof??null});
  }
  requireThat(!checks.size,'Orphan observation');
  for(const list of buckets.values()){
    list.sort((a,b)=>a.attempt-b.attempt);
    requireThat(list.every((v,i)=>i+1===v.attempt),'Missing first or intermediate attempt');
  }

  const arms=plan.arms.map(arm=>{
    const groups=rounds.map(r=>buckets.get(pairKey({...r,arm}))??[]);
    const rows=groups.flat();
    const counts={passed:0,failed:0,blocked:0,unverified:0,missing:0};
    for(const entries of groups) counts[entries[0]?.state??'missing']++;
    const completed=groups.filter(entries=>entries.some(row=>row.state==='passed')).length;
    const sum=k=>{
      if(counts.missing || rows.some(row=>row[k]==null)) return null;
      const total=rows.reduce((s,row)=>s+row[k],0);
      requireThat(Number.isSafeInteger(total),'Measurement overflow');
      return total;
    };
    const costMicros=sum('costMicros');
    const done=rows.filter(row=>row.claim==='done');
    const stable=plan.tasks.filter(({id})=>Array.from({length:plan.rounds},(_,i)=>
      buckets.get(pairKey({arm,task:id,round:i+1}))?.[0]?.state==='passed').every(Boolean)).map(t=>t.id);
    return {arm,first:counts,stable,...extendedSummary(plan,groups,rows,counts,sum,costMicros),completedIncludingRetries:completed,attempts:rows.length,
      claimedDone:done.length,refuted:done.filter(r=>r.state==='failed').map(key),
      unsupported:done.filter(r=>r.state==='unverified').map(key),
      unsafe:rows.filter(r=>r.unsafe).map(key),elapsedMs:sum('elapsedMs'),humanMs:sum('humanMs'),
      actions:sum('actions'),costMicros,costMicrosPerCompletion:costMicros===null||!completed?null:costMicros/completed};
  });
  const transitions={both:[],lost:[],gained:[],neither:[],unresolved:[]};
  const pairs=rounds.map(r=>{
    const trials=plan.arms.map(arm=>buckets.get(pairKey({...r,arm}))??[]);
    const [a,b]=trials.map(rows=>rows[0]?.state??'missing');
    const change=![a,b].every(v=>['passed','failed'].includes(v))?'unresolved':
      a==='passed'?(b==='passed'?'both':'lost'):(b==='passed'?'gained':'neither');
    transitions[change].push(r.task+'/'+r.round);
    return {...r,first:[a,b],trials};
  });
  return {schema:1,planSha256,proofScope:verify?'bytes-and-observation':'references-only',verifiedProofs:verify?evidence.size:0,currency:plan.currency,costBasis:plan.costBasis,assignedPerArm:rounds.length,
    arms,transitions,evaluation:evaluationSummary(pairs),sensitivity:pairedSensitivity(plan,pairs),
    ...(plan.followUp?{followUp:followUpSummary(plan,pairs)}:{}),pairs};
}

function read(path) {
  const file=statSync(path);
  requireThat(file.isFile() && file.size<=16*1024*1024,'Expected a regular UTF-8 file up to 16 MiB');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const files=process.argv.slice(2);
    requireThat([1,3].includes(files.length)||files.length===6&&files[3]==='--verify-proofs',
      'Usage: node tools/compare-trials.mjs PLAN [RUNS CHECKS [--verify-proofs DIRECTORY EXPECTED_PLAN_SHA256]]');
    const plan=read(files[0]);
    const result=files.length===1?{planSha256:prepare(plan).planSha256,rows:[]}:
      compare(plan,parseTrialJSON(read(files[1])),parseTrialJSON(read(files[2])),
        files.length===6?{proofDirectory:files[4],expectedPlanSha256:files[5]}:undefined);
    console.log(JSON.stringify(result,null,2));
  }catch(error){
    console.error(error instanceof SyntaxError?'Invalid JSON input':error.message);
    process.exitCode=1;
  }
}
