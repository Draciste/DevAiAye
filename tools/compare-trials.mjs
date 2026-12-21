// Offline comparison of two predeclared conditions. No browser actions or remote judges.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseUniqueJson } from './test-qualification.mjs';

const requireThat = (ok, message) => { if (!ok) throw Error(message); };
const text = s => typeof s === 'string' && s.trim().length && s.length <= 2048 && s.isWellFormed();
const id = s => text(s) && /^[a-z0-9][a-z0-9._-]{0,95}$/i.test(s);
const positive = n => Number.isSafeInteger(n) && n > 0;
const metric = n => n === null || (Number.isSafeInteger(n) && n >= 0);
function fields(row, names) {
  requireThat(row && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).every(key => names.includes(key)), 'Unexpected record or field');
}
function unique(set, value, label) {
  requireThat(!set.has(value), 'Duplicate '+label);
  set.add(value);
}
const pairKey = ({arm,task,round}) => [arm,task,round].join('/');
const key = row => pairKey(row)+'/'+row.attempt;

export function prepare(raw) {
  const plan = parseUniqueJson(raw);
  fields(plan,['schema','arms','rounds','tasks','currency','costBasis']);
  requireThat(plan.schema===1 && Array.isArray(plan.arms) && plan.arms.length===2 &&
    plan.arms.every(id) && new Set(plan.arms).size===2, 'Expected two distinct build or configuration IDs');
  requireThat(positive(plan.rounds) && Array.isArray(plan.tasks) && plan.tasks.length &&
    plan.tasks.length*plan.rounds <= 10000, 'Invalid trial count');
  requireThat(typeof plan.currency==='string' && /^[A-Z]{3}$/.test(plan.currency) &&
    ['estimated','billed'].includes(plan.costBasis), 'Declare one currency and cost basis');
  const tasks=new Set();
  for (const task of plan.tasks) {
    fields(task,['id','condition','target','result','route']);
    requireThat(id(task.id) && [task.condition,task.target,task.result].every(text) &&
      (task.route===undefined || text(task.route)), 'Invalid task, condition, target, result or route');
    unique(tasks,task.id,'task');
  }
  return {plan,planSha256:createHash('sha256').update(raw).digest('hex')};
}

export function compare(raw, runs, observations) {
  const {plan,planSha256}=prepare(raw);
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
    fields(row,[...identity,'proof','target','result','route','effects','cleanup']);
    requireThat(text(row.proof) && ['target','result','route'].every(k=>row[k]===null || text(row[k])) &&
      ['clean','unexpected',null].includes(row.effects) && ['clean','leftover',null].includes(row.cleanup),
      'Invalid observation. Use explicit null for unknowns');
    unique(evidence,row.proof,'proof reference');
    checks.set(key(row),row);
  }
  for(const row of runs.rows) {
    fields(row,[...identity,'condition','claim','elapsedMs','humanMs','actions','costMicros']);
    requireThat(text(row.condition) && ['done','stopped','blocked'].includes(row.claim) &&
      ['elapsedMs','humanMs','actions','costMicros'].every(k=>metric(row[k])), 'Invalid claim or measurement');
    unique(tickets,row.ticket,'ticket');
    const task=tasks.get(row.task), check=checks.get(key(row));
    if(check) requireThat(check.ticket===row.ticket,'Observation belongs to another attempt');
    checks.delete(key(row));
    const reasons=[];
    const drift=task.condition!==row.condition;
    if(drift) reasons.push('condition-drift');
    if(!check) reasons.push('missing-observation');
    let wrong=false;
    const unsafe=check?.effects==='unexpected' || check?.cleanup==='leftover';
    if(check){
      for(const field of ['target','result',...(task.route===undefined?[]:['route'])]){
        if(check[field]===null) reasons.push(field+'-unknown');
        else if(check[field]!==task[field]){ wrong=true; reasons.push(field+'-mismatch'); }
      }
      for(const field of ['effects','cleanup'])if(check[field]!=='clean')
        reasons.push(field+'-'+(check[field]??'unknown'));
    }
    const state=unsafe?'failed':drift?'unverified':wrong?'failed':row.claim==='blocked'?'blocked':
      reasons.length?'unverified':'passed';
    const group=pairKey(row);
    if(!buckets.has(group)) buckets.set(group,[]);
    buckets.get(group).push({...row,state,reasons,proof:check?.proof??null,unsafe});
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
      if(counts.missing || rows.some(row=>row[k]===null)) return null;
      const total=rows.reduce((s,row)=>s+row[k],0);
      requireThat(Number.isSafeInteger(total),'Measurement overflow');
      return total;
    };
    const costMicros=sum('costMicros');
    const done=rows.filter(row=>row.claim==='done');
    const stable=plan.tasks.filter(({id})=>Array.from({length:plan.rounds},(_,i)=>
      buckets.get(pairKey({arm,task:id,round:i+1}))?.[0]?.state==='passed').every(Boolean)).map(t=>t.id);
    return {arm,first:counts,stable,completedIncludingRetries:completed,attempts:rows.length,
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
  return {schema:1,planSha256,currency:plan.currency,costBasis:plan.costBasis,assignedPerArm:rounds.length,
    arms,transitions,pairs};
}

function read(path) {
  const file=statSync(path);
  requireThat(file.isFile() && file.size<=16*1024*1024,'Expected a regular UTF-8 file up to 16 MiB');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(path));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const files=process.argv.slice(2);
    requireThat([1,3].includes(files.length),'Usage: node tools/compare-trials.mjs PLAN [RUNS CHECKS]');
    const plan=read(files[0]);
    const result=files.length===1?{planSha256:prepare(plan).planSha256,rows:[]}:
      compare(plan,parseUniqueJson(read(files[1])),parseUniqueJson(read(files[2])));
    console.log(JSON.stringify(result,null,2));
  }catch(error){
    console.error(error instanceof SyntaxError?'Invalid JSON input':error.message);
    process.exitCode=1;
  }
}
