import {hasIdentityText} from './utf16-slice.mjs';
// Offline qualifications of caller-supplied observations. No browser attestation.
import {isDeepStrictEqual} from 'node:util';
const note = 'Caller-supplied evidence; no browser attestation, causal proof or server-wide completeness.';
function validate(v) {
  let count = 0;
  function walk(x, depth) {
    if (++count > 10000 || depth > 12) throw Error('Evidence exceeds structural bounds');
    if (x === null || typeof x === 'boolean') return;
    if (typeof x === 'number') { if (!Number.isFinite(x)) throw Error('Invalid number'); return; }
    if (typeof x === 'string') { if (x.length > 4096) throw Error('String exceeds bound'); return; }
    if (Array.isArray(x)) { if (x.length > 256) throw Error('Array exceeds bound'); for (const y of x) walk(y, depth + 1); return; }
    if (typeof x !== 'object' || Object.getPrototypeOf(x) !== Object.prototype) throw Error('Expected plain JSON');
    const keys = Object.keys(x); if (keys.length > 128) throw Error('Object exceeds bound');
    for (const k of keys) { if (k.length > 128) throw Error('Key exceeds bound'); walk(x[k], depth + 1); }
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('Expected input object');
  walk(v, 0);
}
const text = hasIdentityText;
const obj = x => x && typeof x === 'object' && !Array.isArray(x);
const identityOK = x => obj(x) && ['source','document','query'].every(k => text(x[k]));
const intervalOK = x => obj(x) && Number.isFinite(x.start) && Number.isFinite(x.end) && x.start <= x.end;
const same = (a,b) => isDeepStrictEqual(a,b);
const result = (kind,state,reasons,extra={}) => ({kind,state,reasons,...extra,meaning:note});
const bool = (o,k) => { if (o?.[k] !== undefined && typeof o[k] !== 'boolean') throw Error(`${k} must be boolean`); };
const array = (x,name) => { if (!Array.isArray(x)) throw Error(`${name} must be an array`); return x; };
const keys = (o, allowed, name) => { if (o === undefined || o === null) return; if (!obj(o)) throw Error(`${name} must be an object`); for (const k of Object.keys(o)) if (!allowed.includes(k)) throw Error(`Unknown ${name} field: ${k}`); };
const checkIdentity = x => keys(x,['source','document','query'],'identity');
const checkInterval = x => keys(x,['start','end','clockDomain'],'interval');
const origin = value => { if (!text(value)) return null; try { const u=new URL(value); return ['http:','https:'].includes(u.protocol) && !u.username && !u.password && u.origin !== 'null' ? u.origin : null; } catch { return null; } };

export function qualifyCoverage(input) {
  validate(input); const {identity,interval,scope,matches} = input;
  keys(input,['identity','interval','scope','matches'],'input'); checkIdentity(identity); checkInterval(interval); keys(scope,['description','complete','ready','accessible','truncated','gaps'],'scope');
  if (!obj(scope)) throw Error('scope must be an object');
  for (const k of ['complete','ready','accessible','truncated']) bool(scope,k);
  if (!Number.isSafeInteger(matches) || matches < 0) throw Error('matches must be a nonnegative integer');
  const gaps = scope.gaps === undefined ? [] : array(scope.gaps,'gaps');
  if (gaps.some(g => !text(g))) throw Error('gaps must contain nonempty strings');
  const reasons=[];
  if (!identityOK(identity)) reasons.push('missing_source_document_or_query');
  if (!intervalOK(interval)) reasons.push('missing_or_invalid_interval');
  if (!text(scope.description)) reasons.push('missing_scope_description');
  if (scope.ready === false) reasons.push('not_ready');
  if (scope.accessible === false) reasons.push('inaccessible');
  if (scope.truncated === true) reasons.push('truncated');
  if (gaps.length) reasons.push('scope_gaps');
  if (scope.complete !== true) reasons.push('scope_not_confirmed_complete');
  if (scope.ready !== true) reasons.push('readiness_not_confirmed');
  if (scope.accessible !== true) reasons.push('access_not_confirmed');
  if (scope.truncated !== false) reasons.push('truncation_not_excluded');
  const base = identityOK(identity) && intervalOK(interval) && text(scope.description);
  const state = base && matches > 0 ? 'found' : !base ? 'unknown' : scope.ready === false ? 'not_ready' : scope.accessible === false ? 'inaccessible' : scope.truncated === true ? 'truncated' : reasons.length === 0 ? 'not_found_in_scope' : 'unknown';
  return result('coverage',state,reasons,{identity:identity??null,interval:interval??null,scope,matches,gaps,completeCoverage:base && reasons.length===0,nextCheck: state === 'unknown' || state === 'truncated' ? 'Resolve missing coverage evidence or inspect the identified gaps.' : null});
}

export function qualifyOutcome(input) {
  validate(input); const {identity,intent,command,dispatch,ui,readback} = input;
  keys(input,['identity','intent','command','dispatch','ui','readback'],'input'); checkIdentity(identity);
  keys(intent,['record','authContext','expected','time','clockDomain'],'intent'); keys(command,['accepted'],'command'); keys(dispatch,['dispatched'],'dispatch'); keys(ui,['changed'],'ui'); keys(readback,['record','authContext','value','version','time','clockDomain','cached','current'],'readback');
  if (!obj(intent)) throw Error('intent must be an object');
  for (const [name,x] of Object.entries({command,dispatch,ui,readback})) if (x !== undefined && !obj(x)) throw Error(`${name} must be an object`);
  for (const [o,k] of [[command,'accepted'],[dispatch,'dispatched'],[ui,'changed'],[readback,'cached'],[readback,'current']]) bool(o,k);
  const reasons=[]; const id=identityOK(identity);
  if (!id) reasons.push('missing_source_document_or_query');
  const qualified = id && text(intent.record) && text(intent.authContext) && Number.isFinite(intent.time) && text(intent.clockDomain) && Object.hasOwn(intent,'expected') && obj(readback) && text(readback.record) && text(readback.authContext) && text(readback.version) && Number.isFinite(readback.time) && readback.clockDomain === intent.clockDomain && readback.time >= intent.time && Object.hasOwn(readback,'value') && readback.record === intent.record && readback.authContext === intent.authContext && readback.cached === false && readback.current === true;
  if (!qualified) reasons.push('readback_identity_time_or_freshness_unqualified');
  let state='unknown';
  if (qualified) state = same(readback.value,intent.expected) ? 'readback_matches' : 'readback_differs';
  if (ui?.changed === true && state === 'readback_differs') reasons.push('ui_and_readback_disagree');
  if (command?.accepted === false && state === 'readback_matches') reasons.push('command_and_readback_differ');
  return result('outcome',state,reasons,{identity:identity??null,intent,layers:{command:command??null,dispatch:dispatch??null,ui:ui??null,readback:readback??null},nextCheck:state==='unknown'?'Reconcile the original record and authentication context with a suitably fresh readback; do not automatically repeat the write.':null});
}

export function evaluateFreshness(input) {
  validate(input); const {identity,dependencies,observer} = input;
  keys(input,['identity','dependencies','observer'],'input'); checkIdentity(identity); keys(observer,['complete','gaps'],'observer');
  array(dependencies,'dependencies'); if (!obj(observer)) throw Error('observer must be an object'); bool(observer,'complete');
  const gaps=observer.gaps===undefined?[]:array(observer.gaps,'observer.gaps'); if(gaps.some(g=>!text(g))) throw Error('invalid observer gap');
  const changed=[], missing=[];
  const seen=new Set(); for (const d of dependencies) { keys(d,['key','observed','current'],'dependency'); if (!obj(d)||!text(d.key)) throw Error('dependency requires key'); if(seen.has(d.key)) throw Error('Duplicate dependency key'); seen.add(d.key); if (!Object.hasOwn(d,'observed') || !Object.hasOwn(d,'current') || d.observed === null || d.current === null) missing.push(d.key); else if (!same(d.observed,d.current)) changed.push(d.key); }
  const reasons=[]; if(!identityOK(identity)) reasons.push('missing_source_document_or_query'); if (!dependencies.length) reasons.push('no_dependencies'); if(missing.length) reasons.push('missing_dependency_values'); if(observer.complete!==true||gaps.length) reasons.push('observer_gap_or_unknown'); if(changed.length) reasons.push('dependencies_changed');
  const state=!identityOK(identity)?'unknown':changed.length?'invalidated':reasons.length?'unknown':'valid_for_supplied_dependencies';
  return result('freshness',state,reasons,{identity:identity??null,changed,missing,gaps,dependencies,limitation:'Unlisted dependencies and unobserved changes remain unknown; elapsed time alone is not a freshness test.'});
}

export function compareRepresentations(input) {
  validate(input); const {identity,observations}=input; array(observations,'observations');
  keys(input,['identity','observations'],'input'); checkIdentity(identity); if(observations.length>32) throw Error('observations exceed bound 32');
  for(const o of observations) { keys(o,['representation','record','field','value','unit','interval'],'observation'); checkInterval(o?.interval); if(!obj(o)||!text(o.representation)) throw Error('observation requires representation'); }
  const comparisons=[];
  for(let i=0;i<observations.length;i++) for(let j=i+1;j<observations.length;j++) {
    const a=observations[i],b=observations[j], reasons=[];
    if(!identityOK(identity)) reasons.push('missing_source_document_or_query');
    if(!text(a.record)||!text(b.record)||a.record!==b.record) reasons.push('record_identity_missing_or_different');
    if(!text(a.field)||!text(b.field)||a.field!==b.field) reasons.push('field_identity_missing_or_different');
    if(!intervalOK(a.interval)||!intervalOK(b.interval)||!text(a.interval?.clockDomain)||a.interval.clockDomain!==b.interval?.clockDomain||a.interval.end<b.interval.start||b.interval.end<a.interval.start) reasons.push('capture_intervals_or_clock_domain_missing_mismatched_or_nonoverlapping');
    if(!Object.hasOwn(a,'value')||!Object.hasOwn(b,'value')||a.value===null||b.value===null) reasons.push('value_unknown');
    if(!text(a.unit)||!text(b.unit)||a.unit!==b.unit) reasons.push('unit_missing_or_different');
    const state=reasons.length?'incomparable':same(a.value,b.value)?'agreement':'disagreement';
    comparisons.push({left:i,right:j,state,reasons});
  }
  const state=comparisons.some(x=>x.state==='disagreement')?'disagreement':comparisons.length&&comparisons.every(x=>x.state==='agreement')?'agreement':'unknown';
  return result('representations',state,comparisons.length?[]:['insufficient_observations'],{identity:identity??null,observations,comparisons,limitation:'Concurrent capture intervals do not prove the values were simultaneous; no representation is designated authoritative.'});
}

export function traceProvenance(input) {
  validate(input); const {identity,lineage,tool,transfers}=input; array(lineage,'lineage');
  keys(input,['identity','lineage','tool','transfers'],'input'); checkIdentity(identity); keys(tool,['registered','current'],'tool'); keys(tool?.registered,['name','owner','document','schema','lifecycle'],'registered'); keys(tool?.current,['name','owner','document','schema','lifecycle'],'current');
  const reasons=[],changes=[]; if(!identityOK(identity)) reasons.push('missing_source_document_or_query');
  if(!lineage.length) reasons.push('lineage_missing');
  const cleanLineage=lineage.map((s,i)=>{ keys(s,['origin','frame','document','route','transformation'],'lineage entry'); if(!obj(s)) throw Error('lineage entry must be an object'); for(const k of ['frame','document','route','transformation']) if(!text(s[k])) reasons.push(`lineage_${i}_${k}_unknown`); const normalized=origin(s.origin); if(!normalized) reasons.push(`lineage_${i}_origin_unknown`); return {...s,origin:normalized}; });
  if(tool!==undefined) { if(!obj(tool)||!obj(tool.registered)||!obj(tool.current)) throw Error('tool requires registered and current'); for(const k of ['name','owner','document','schema','lifecycle']) { const a=tool.registered[k],b=tool.current[k]; if(a==null||b==null||a===''||b==='') reasons.push(`tool_${k}_unknown`); else if(!same(a,b)) changes.push(k); } }
  const movements=[]; if(transfers!==undefined) for(const t of array(transfers,'transfers')) { keys(t,['from','to'],'transfer'); if(!obj(t)) throw Error('transfer must be an object'); const from=origin(t.from),to=origin(t.to); movements.push({from,to,state:!from||!to?'unknown':from===to?'same_origin':'cross_origin'}); }
  if(movements.some(m=>m.state==='unknown')) reasons.push('transfer_origin_unknown');
  if(changes.length) reasons.push('tool_registration_changed');
  return result('provenance',!identityOK(identity)?'unknown':changes.length?'changed':reasons.length?'unknown':'described',reasons,{identity:identity??null,lineage:cleanLineage,tool:tool??null,changes,movements,limitation:'Origins and tool metadata are caller-supplied claims; genuine origin does not establish trust or user authorization.'});
}
