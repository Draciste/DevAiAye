import {projectPredicateEvidence,projectPostconditionReason} from './error-redaction.mjs';
import { randomUUID } from 'node:crypto';
import { link, mkdir, open, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { atomicReplace } from './atomic-replace.mjs';
import { readBoundedJSON } from './bounded-json.mjs';
import { dataProperty066, parseJSON066 } from './data-boundary066.mjs';
import { acquireSessionFlight } from './session-flight.mjs';

const journalBudget = { maxBytes: 16384, maxNodes: 100, maxDepth: 4 };
const transitions = { prepared: ['dispatched', 'failed'], dispatched: ['confirmed', 'unknown', 'failed', 'command-completed'],
  unknown: ['confirmed', 'failed'], confirmed: [], failed: [], 'command-completed': [] };
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
// A completed command can report a failed, missing or inconclusive application check.
export function applicationObservation(result){
  const read=value=>{
    if(value==='text-transition-observed')return 'observed';
    if(value==='text-transition-not-observed')return 'not-observed';
    if(['observed','not-checked','not-observed','transition-baseline-unknown','unverified'].includes(value))return value;
    return 'unverified';
  };
  const fields=['applicationVerification','applicationPostcondition'].filter(key=>Object.hasOwn(result,key))
    .map(key=>read(result[key]));
  if(fields.length===0)return 'not-checked';
  if(fields.every(value=>value===fields[0]))return fields[0];
  return fields.includes('not-observed')?'not-observed':'unverified';
}
export function projectOperationVerification(raw){
 const get=key=>dataProperty066(raw,key);
 const operationId=get('operationId'),tabId=get('tabId'),dispatchDocument=get('dispatchDocument'),observedAt=get('observedAt');
 const dispatch=get('dispatch'),applicationVerification=get('applicationVerification'),journalPersistence=get('journalPersistence');
 if(get('state')!=='observed'||get('basis')!=='caller-returned-verified'||!validId(operationId)||!Number.isSafeInteger(tabId)||tabId<0||
  typeof dispatchDocument!=='string'||dispatchDocument.length>512||typeof observedAt!=='string'||observedAt.length>40||
  !['not-attempted','command-completed'].includes(dispatch)||!['observed','not-checked','not-observed','transition-baseline-unknown','unverified'].includes(applicationVerification)||
  !['confirmed','unconfirmed'].includes(journalPersistence))return;
 const state=get('observedJournalState'),revision=get('observedJournalRevision');
 return {state:'observed',basis:'caller-returned-verified',operationId,tabId,dispatchDocument,observedAt,dispatch,applicationVerification,journalPersistence,
  observedJournalState:typeof state==='string'&&Object.hasOwn(transitions,state)?state:null,observedJournalRevision:Number.isSafeInteger(revision)&&revision>=0?revision:null};
}
function filename(dir, id) { if (!validId(id)) throw new TypeError('Invalid operation id'); return join(dir, `${id}.json`); }
function identity(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('identity is required');
  const result = {};
  for (const key of ['session', 'browser', 'tab', 'document']) {
    if (typeof value[key] !== 'string' || !value[key] || value[key].length > 512) throw new TypeError(`identity.${key} is required`);
    result[key] = value[key];
  }
  for(const key of ['routeHash','claimGeneration']){
    if(value[key]===undefined)continue;
    if(typeof value[key]!=='string'||!(key==='routeHash'?/^[a-f0-9]{64}$/.test(value[key]):validId(value[key])))throw new TypeError(`Invalid identity.${key}`);
    result[key]=value[key];
  }
  return result;
}
export function validateOperationSummary(summary) {
  if (typeof summary !== 'string' || !summary.trim() || summary.length > 1024) throw new TypeError('A short caller summary is required');
  return summary;
}
export function validateOperationRecord(value, id) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1 || !validId(value.id) || (id !== undefined && value.id !== id) || !Object.hasOwn(transitions, value.state) || !Number.isSafeInteger(value.revision) || value.revision < 0 || typeof value.updatedAt !== 'string' || value.updatedAt.length > 64 || !Number.isFinite(Date.parse(value.updatedAt))) throw new TypeError('Invalid operation record');
  if (value.state === 'command-completed') validateApplicationCheck(value);
  identity(value.identity);validateOperationSummary(value.summary);return value;
}
function validateApplicationCheck({applicationVerification,postconditionCheck}){
  const {mode,reason,baselineSatisfied}=postconditionCheck??{};
  if (!['not-observed','transition-baseline-unknown'].includes(applicationVerification)
      || !['state','transition'].includes(mode) || typeof reason!=='string' || !/^[a-z-]{1,48}$/.test(reason)
      || !(baselineSatisfied===null || typeof baselineSatisfied==='boolean'))throw new TypeError('Invalid application verification receipt');
}
function serializeOperation(operation, id) {
  const text = JSON.stringify(operation) + '\n';
  validateOperationRecord(parseJSON066(text, journalBudget), id);
  return text;
}
// Summaries and identity are caller-supplied identifiers, not a place for credentials, page data or error objects.
export async function createOperation(dir, { id = randomUUID(), identity: target, summary } = {}) {
  const path = filename(dir, id);
  validateOperationSummary(summary);
  const operation = { version: 1, id, identity: identity(target), summary, state: 'prepared', revision: 0, updatedAt: new Date().toISOString() };
  const data = serializeOperation(operation, id);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const tmp = `${path}.${randomUUID()}.tmp`;
  const file = await open(tmp, 'wx', 0o600);
  try {
    try { await file.writeFile(data); } finally { await file.close(); }
    // A hard link publishes the completed file atomically and fails if the id exists.
    try { await link(tmp, path); } catch (error) {
      if (error.code === 'EEXIST') error.operationIdConflict = true;
      throw error;
    }
  } finally { await unlink(tmp).catch(() => {}); }
  return operation;
}
export async function readOperation(dir, id) {
  return validateOperationRecord(await readBoundedJSON(filename(dir, id), journalBudget), id);
}
// Record dispatched before invoking an effect. A crash after this point requires reconciliation,
// not replay. A surviving lock indicates uncertain interrupted update and is never stolen.
export async function updateOperation(dir, id, { expectedRevision, state, applicationVerification, postconditionCheck } = {}, { replaceFile = atomicReplace } = {}) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new TypeError('expectedRevision is required');
  const path = filename(dir, id);
  const lock = await acquireSessionFlight(dir, 'operation', id);
  let tmp;
  try {
    const current = await readOperation(dir, id);
    if (current.revision !== expectedRevision) throw new Error('Revision conflict');
    if (!transitions[current.state]?.includes(state)) throw new Error('Invalid state transition');
    const next = { ...current, state, revision: current.revision + 1, updatedAt: new Date().toISOString() };
    if(state==='command-completed'){
      validateApplicationCheck({applicationVerification,postconditionCheck});
      const {mode,reason,baselineSatisfied}=postconditionCheck;
      Object.assign(next,{applicationVerification,postconditionCheck:{mode,reason:projectPostconditionReason(reason,'undetermined'),baselineSatisfied,...projectPredicateEvidence(postconditionCheck)}});
    }
    const data = serializeOperation(next, id);
    tmp = `${path}.${randomUUID()}.tmp`;
    const out = await open(tmp, 'wx', 0o600);
    try { await out.writeFile(data); } finally { await out.close(); }
    await replaceFile(tmp, path);
    tmp = undefined;
    return next;
  } finally {
    if (tmp) await unlink(tmp).catch(() => {});
    await lock.release();
  }
}

