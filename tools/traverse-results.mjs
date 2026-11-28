import { link, open, rename, unlink } from 'node:fs/promises';
import {readBoundedJSON} from './bounded-json.mjs';
import {inspectData066,stringifyData066} from './data-boundary066.mjs';
import { randomUUID } from 'node:crypto';

// The adapter is trusted orchestration code; all page-derived values are data.
function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && Object.getPrototypeOf(value) === Object.prototype) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  throw new TypeError('Values must be finite JSON data');
}
function positive(value, name) {
  if (!Number.isSafeInteger(value) || value < 1) throw new TypeError(`${name} must be a positive integer`);
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function traversalRowKey(value, keyField) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.hasOwn(value, keyField) && value[keyField] != null ? canonical(value[keyField]) : null;
}

function validateCheckpoint(state,recipe,identity){
  if (!state || state.version !== 1 || typeof state.recipeIdentity !== 'string' || canonical(state.recipe) !== state.recipeIdentity ||
      !Array.isArray(state.rows) || !Array.isArray(state.seen) || !Number.isSafeInteger(state.pages))
    throw new Error('incompatible or invalid checkpoint');
  if(state.recipeIdentity!==identity)throw Object.assign(Error('incompatible or invalid checkpoint: recipe differs from the saved traversal'),{
    code:'TRAVERSAL_RECIPE_CHANGED',diagnostic:{reason:'checkpoint-recipe-mismatch',checkpointPreserved:true,
      next:'Resume with the original recipe. Resolve any pending advance independently before starting a new checkpoint with a changed recipe.'}
  });
  const binding=Object.hasOwn(state,'sourceBinding') ? state.sourceBinding : {mode:'unbound'}, dataset=state.dataset;
  if(!binding||typeof binding!=='object'||Array.isArray(binding)||
      !['unbound','required'].includes(binding.mode)||
      (binding.mode==='required'&&(binding.identity==null||!Array.isArray(binding.remappings)))||
      (binding.mode==='unbound'&&Object.hasOwn(binding,'identity'))||
      !dataset||typeof dataset!=='object'||Array.isArray(dataset)||
      dataset.representation!=='adapter-derived'||!Object.hasOwn(dataset,'totalClaim'))
    throw new Error('invalid traversal checkpoint source or dataset');
  const keys = new Set();
  for (const row of state.rows) {
    if (!row || typeof row !== 'object' || typeof row.key !== 'string' || keys.has(row.key) ||
        row.key !== traversalRowKey(row.value, recipe.keyField) || !Array.isArray(row.previous) ||
        row.previous.some(value => row.key !== traversalRowKey(value, recipe.keyField)))
      throw new Error('invalid traversal checkpoint rows');
    keys.add(row.key);
  }
  if (state.seen.some(sig => typeof sig !== 'string') || new Set(state.seen).size !== state.seen.length)
    throw new Error('invalid traversal checkpoint signatures');
  if (state.partial !== undefined && typeof state.partial !== 'boolean' ||
      (state.pages > 0 || state.partial || state.rows.length || state.status === 'exhausted') && !state.last ||
      state.status === 'exhausted' && (state.partial || !state.pages || state.pending != null))
    throw new Error('invalid traversal checkpoint state');
  if (state.last && (!Object.hasOwn(state.last,'cursor') || state.last.sourceFingerprint == null ||
      typeof state.last.empty !== 'boolean' || !state.partial && state.seen.at(-1) !== canonical([state.last.cursor,state.last.sourceFingerprint])))
    throw new Error('invalid traversal checkpoint last batch');
}
const validFlags=batch=>batch&&typeof batch==='object'&&!Array.isArray(batch)&&
  ['loading','empty','blocked','exhausted'].every(key=>batch[key]===undefined||typeof batch[key]==='boolean')&&
  (batch.error===undefined||typeof batch.error==='boolean'||typeof batch.error==='string');

/**
 * One sequential task. The checkpoint contains the complete local dataset and
 * update history; return value is deliberately compact. A lock left by a crash
 * is never stolen. Resolve ownership before manually removing it.
 *
 * readBatch(): {items, queryIdentity, cursor, sourceFingerprint, loading?,
 *   empty?, error?, blocked?, exhausted?, totalClaim?, sourceIdentity?}
 * sourceIdentity, when supplied by a bound adapter, must be independent source
 * evidence collected with the batch, never a page-derived field/fingerprint.
 * sourceBinding defaults to {mode:"unbound"} for pure generic adapters.
 * {mode:"required"} uses adapter.readSourceIdentity() finite JSON data. An
 * explicit continuityRemap {from,to,reason} additionally requires a trusted
 * validateRemap callback, no unknown effect, and observed dataset continuity. Applied navigation additionally
 * requires continuityRemap.advanceOperationId equal to the pending operation ID.
 * A required checkpoint cannot be resumed in unbound mode.
 * advance({cursor, operationId, sourceIdentity}) / reconcile({operationId}): {status}, status
 *   is applied, not-applied or unknown. An applied effect still requires an
 * A not-applied receipt must establish final non-application. A timeout stops
 * waiting and signals cancellation where supported; it does not establish it.
 *   observed change of cursor or fingerprint before another batch is accepted.
 */
export async function traverseResults({ recipe, checkpointPath, adapter, budgets, resume = false, sourceBinding = { mode: 'unbound' } }) {
  // Generic adapters may deliberately use the legacy unbound policy. Browser
  // adapters must require an independent identity, never a content fingerprint.
  if (!sourceBinding || !['unbound', 'required'].includes(sourceBinding.mode)) throw new TypeError('Explicit source binding mode must be unbound or required');
  const bound = sourceBinding.mode === 'required';
  if (bound && typeof adapter?.readSourceIdentity !== 'function') throw new TypeError('Bound traversal requires readSourceIdentity');
  const remap = sourceBinding.continuityRemap;
  if (remap && (!bound || typeof remap.reason !== 'string' || !remap.reason.trim() || !Object.hasOwn(remap, 'from') || !Object.hasOwn(remap, 'to') || typeof sourceBinding.validateRemap !== 'function')) throw new TypeError('Continuity remap requires exact from/to identities, reason and validator');
  if (!recipe || typeof recipe !== 'object' || !['revision', 'scope', 'schema', 'queryIdentity', 'keyField'].every(k => Object.hasOwn(recipe, k)) || typeof recipe.keyField !== 'string' || !recipe.keyField) throw new TypeError('recipe requires revision, scope, schema, queryIdentity and keyField');
  inspectData066(recipe);
  const recipeIdentity = canonical(recipe);
  recipe = JSON.parse(recipeIdentity);
  if (typeof checkpointPath !== 'string' || !checkpointPath || !adapter || typeof adapter.readBatch !== 'function' || typeof adapter.advance !== 'function') throw new TypeError('checkpointPath and adapter readBatch/advance required');
  for (const key of ['maxPages', 'maxRecords', 'maxTimeMs', 'waitMs']) positive(budgets?.[key], key);
  const pollMs = budgets.pollMs ?? 100;
  const maxBytes = budgets.maxCheckpointBytes ?? 16 * 1024 * 1024;
  positive(pollMs, 'pollMs'); positive(maxBytes, 'maxCheckpointBytes');
  if(Math.max(budgets.maxTimeMs,budgets.waitMs,pollMs)>2_147_483_647)
    throw new RangeError('Traversal time budget exceeds the supported timer interval');
  const deadline = performance.now() + budgets.maxTimeMs;
  const lockPath = `${checkpointPath}.lock`;
  let lock;
  let state;
  let tmp;
  let lastSaved;
  const serialize = () => stringifyData066(state,{maxBytes,phase:'artifact'});
  async function persist(initial = false) {
    const data = serialize();
    tmp = `${checkpointPath}.${randomUUID()}.tmp`;
    const f = await open(tmp, 'wx', 0o600);
    try { await f.writeFile(data, 'utf8'); await f.sync(); } finally { await f.close(); }
    if (initial) {
      await link(tmp, checkpointPath);
      await unlink(tmp);
    } else {
      await rename(tmp, checkpointPath);
    }
    tmp = undefined;
    lastSaved=summary(state.status);
  }
  const summary = status => ({ status, checkpointPath, pages: state.pages, records: state.rows.length, pendingOperationId: state.pending?.operationId ?? null, ...(status===state.status&&state.diagnostic?{diagnostic:state.diagnostic}:{}), ...(status==='exhausted'&&state.terminalEvidence?{terminalEvidence:state.terminalEvidence}:{}) });
  async function finish(status,diagnostic) { state.status = status; if(diagnostic)state.diagnostic=diagnostic;else delete state.diagnostic;await persist(); return summary(status); }
  async function bounded(fn) {
    const ms = deadline - performance.now();
    if (ms <= 0) return { timedOut: true, notStarted: true };
    let timer;
    const controller=new AbortController();
    try {
      return await Promise.race([
        Promise.resolve().then(()=>fn(controller.signal)).then(value=>({value})),
        new Promise(resolve=>{timer=setTimeout(()=>{resolve({timedOut:true});controller.abort();},ms);})
      ]);
    } finally { clearTimeout(timer); }
  }
  async function currentSource() {
    const result = await bounded(signal => adapter.readSourceIdentity({signal}));
    if (result.timedOut || result.value == null) throw new Error('Source identity unavailable');
    inspectData066(result.value,{maxBytes});
    return JSON.parse(canonical(result.value));
  }
  async function checkSource() {
    if (!Object.hasOwn(state,'sourceBinding')) return 'source-mismatch';
    if (!bound) return state.sourceBinding?.mode === 'required' ? 'source-mismatch' : null;
    if (state.sourceBinding?.mode !== 'required') return 'source-mismatch';
    try { return canonical(await currentSource()) === canonical(state.sourceBinding.identity) ? null : 'source-mismatch'; }
    catch { return 'source-unavailable'; }
  }
  try {
    lock = await open(lockPath, 'wx', 0o600);
    await lock.writeFile(JSON.stringify({ id: randomUUID(), createdAt: new Date().toISOString() }));
    if (resume) {
      state = await readBoundedJSON(checkpointPath,{maxBytes});
      validateCheckpoint(state,recipe,recipeIdentity);
      if (state.pages < 0 || state.pages !== state.seen.length || state.seen.some(value => typeof value !== 'string') ||
          !state.dataset || !['running','limit','exhausted','unknown-effect','no-progress','cycle','stale','blocked','error','duplicate-key'].includes(state.status)) {
        throw new Error('invalid traversal checkpoint evidence');
      }
      if (state.pending != null) {
        const pending = state.pending, last = state.last;
        if (!last || !/^[a-f0-9-]{36}$/.test(pending.operationId ?? '') ||
            !['dispatched','applied'].includes(pending.phase) ||
            !['running','unknown-effect','limit','blocked','error','no-progress','cycle','stale','duplicate-key'].includes(state.status) ||
            pending.before !== canonical([last.cursor, last.sourceFingerprint]) ||
            canonical(pending.cursor) !== canonical(last.cursor)) throw new Error('invalid pending traversal operation');
      }
      lastSaved=summary(state.status);
    } else {
      state = { version: 1, sourceBinding: bound ? { mode: 'required', identity: await currentSource(), remappings: [] } : { mode: 'unbound' }, recipe, recipeIdentity, createdAt: new Date().toISOString(), dataset: { representation: 'adapter-derived', totalClaim: null }, pages: 0, rows: [], seen: [], pending: null, status: 'running' };
      await persist(true);
    }
    let sourceProblem = resume ? await checkSource() : null;
    if (sourceProblem && remap && sourceProblem === 'source-mismatch' && state.sourceBinding?.mode === 'required' && (!state.pending || state.pending.phase === 'applied' && remap.advanceOperationId === state.pending.operationId) && state.last) {
      // A caller must name both exact identities and explain the logical
      // continuity. Independently observe the old query/cursor/content before
      // changing the binding. An acknowledged navigation needs its exact pending
      // operation ID and newly observed progress; unknown effects never transfer.
      try {
        const current = await currentSource();
        if (canonical(remap.from) === canonical(state.sourceBinding.identity) && canonical(remap.to) === canonical(current) && (await bounded(signal=>sourceBinding.validateRemap({from:remap.from,to:current,reason:remap.reason,signal}))).value === true) {
          const observed = await bounded(signal => adapter.readBatch({signal}));
          const batch = observed.value;
          const sig = batch && Object.hasOwn(batch, 'cursor') && Object.hasOwn(batch, 'sourceFingerprint') && batch.sourceFingerprint != null ? canonical([batch.cursor, batch.sourceFingerprint]) : null;
          const continuity = state.pending ? sig !== null && sig !== state.pending.before && !state.seen.includes(sig) &&
            (!adapter.requiresRenderedCursorForAdvance || batch.renderedCursorConfirmed===true) : sig === canonical([state.last.cursor, state.last.sourceFingerprint]);
          if (validFlags(batch) && continuity && (!Object.hasOwn(batch, 'sourceIdentity') || canonical(batch.sourceIdentity) === canonical(current)) && !observed.timedOut && batch && !batch.loading && !batch.error && !batch.blocked && Array.isArray(batch.items) && canonical(batch.queryIdentity) === canonical(recipe.queryIdentity) && canonical(await currentSource()) === canonical(current)) {
            state.sourceBinding.remappings ??= [];
            state.sourceBinding.remappings.push({ from: state.sourceBinding.identity, to: current, reason: remap.reason, ...(state.pending ? { advanceOperationId: state.pending.operationId } : {}), observedAt: new Date().toISOString() });
            state.sourceBinding.identity = current;
            await persist();
            sourceProblem = null;
          }
        }
      } catch { /* No evidence means no remap. Preserve the original binding. */ }
    }
    // A source mismatch does not rewrite the checkpoint, including exhaustion.
    if (sourceProblem) return summary(sourceProblem);
    if (state.status === 'exhausted') return summary('exhausted');
    if (state.pending && state.pending.phase === 'dispatched') {
      const sourceProblem = await checkSource(); if (sourceProblem) return summary(sourceProblem);
      if (typeof adapter.reconcile !== 'function') return await finish('unknown-effect');
      let result;
      try { result = await bounded(signal => adapter.reconcile({ operationId: state.pending.operationId,signal })); } catch { return await finish('unknown-effect'); }
      const afterReconcile = await checkSource(); if (afterReconcile) return summary(afterReconcile);
      if (result.timedOut || !result.value || result.value.status === 'unknown') return await finish('unknown-effect');
      if (result.value.status === 'not-applied') { state.pending = null; return await finish('no-progress'); }
      if (result.value.status !== 'applied') return await finish('unknown-effect');
      state.pending.phase = 'applied';
      await persist();
    }
    let waitingSince = performance.now();
    let firstRead = true;
    for (;;) {
      if (performance.now() >= deadline) return await finish('limit');
      if (state.pages>=budgets.maxPages) return await finish('limit');
      const beforeRead = await checkSource(); if (beforeRead) return summary(beforeRead);
      let read;
      try { read = await bounded(signal => adapter.readBatch({signal})); } catch { return await finish('error'); }
      if (read.timedOut) return await finish('limit');
      let afterRead;
      if (bound && read.value && Object.hasOwn(read.value, 'sourceIdentity')) {
        try { afterRead = canonical(read.value.sourceIdentity) === canonical(state.sourceBinding.identity) ? null : 'source-mismatch'; }
        catch { afterRead = 'source-unavailable'; }
      } else afterRead = await checkSource();
      if (afterRead) return summary(afterRead);
      const batch = read.value;
      if (!validFlags(batch)) return await finish('error');
      if (batch.blocked) return await finish('blocked');
      if (batch.error) return await finish('error',typeof batch.error==='string'?{...batch.diagnostic,reason:batch.diagnostic?.reason??batch.error,kind:batch.error}:undefined);
      if (batch.loading || (!state.pending && batch.renderedCursorConfirmed===false)) {
        if (performance.now() - waitingSince >= budgets.waitMs) return await finish('no-progress',batch.loading?undefined:{reason:'rendered-cursor-unverified'});
        await pause(Math.min(pollMs, Math.max(0, deadline - performance.now()), Math.max(0, budgets.waitMs - (performance.now() - waitingSince))));
        continue;
      }
      if (!Object.hasOwn(batch, 'queryIdentity') || canonical(batch.queryIdentity) !== canonical(recipe.queryIdentity)) return await finish('stale');
      if (!Array.isArray(batch.items) || !Object.hasOwn(batch, 'cursor') || !Object.hasOwn(batch, 'sourceFingerprint') || batch.sourceFingerprint == null) return await finish('error');
      inspectData066([batch.cursor,batch.sourceFingerprint],{maxBytes});
      const sig = canonical([batch.cursor, batch.sourceFingerprint]);
      if(state.pending?.phase==='applied'&&sig===state.pending.before&&batch.exhausted&&batch.renderedCursorConfirmed!==false&&!adapter.requiresRenderedCursorForAdvance){
        state.terminalEvidence={kind:'exhausted-flag',operationId:state.pending.operationId};
        state.pending=null;
        return await finish('exhausted');
      }
      const previousCursor=state.pending&&canonical(batch.cursor)===canonical(state.last.cursor);
      const unprovenAdvance=state.pending&&adapter.requiresRenderedCursorForAdvance&&(
        previousCursor?!adapter.contentsChanged(batch,state.last):batch.renderedCursorConfirmed!==true
      );
      const cursorOnly=state.pending&&adapter.contentsChanged&&(
        batch.renderedCursorConfirmed===false||
        !previousCursor&&!adapter.contentsChanged(batch,state.last)&&batch.renderedCursorConfirmed!==true
      );
      if (state.pending && (sig === state.pending.before || cursorOnly || unprovenAdvance)) {
        if (performance.now() - waitingSince >= budgets.waitMs) return await finish('no-progress',
          unprovenAdvance?{reason:previousCursor?'record-window-unverified':'rendered-cursor-unverified'}:
          cursorOnly?{reason:batch.renderedCursorConfirmed===false?'rendered-cursor-unverified':'cursor-only-unverified'}:undefined);
        await pause(Math.min(pollMs, Math.max(0, deadline - performance.now()), Math.max(0, budgets.waitMs - (performance.now() - waitingSince))));
        continue;
      }
      if (state.pending && state.seen.includes(sig)) return await finish('cycle');
      const lastSig = state.last ? canonical([state.last.cursor, state.last.sourceFingerprint]) : null;
      if (firstRead && resume && !state.pending && state.last && sig !== lastSig) return await finish('stale');
      const reread = firstRead && resume && !state.pending && !state.partial && sig === lastSig;
      firstRead = false;
      if (!state.pending && state.seen.includes(sig) && !state.partial && !reread) return await finish('cycle');
      const prepared = [],batchKeys=new Set();
      try{inspectData066(batch.items,{maxBytes});}catch(e){if(e.code==='DATA_LIMIT_EXCEEDED')return {...lastSaved,status:'limit',reason:'batch-budget',checkpointStatus:lastSaved.status};return await finish('error');}
      try {
        for (const item of batch.items) {
          const key = traversalRowKey(item, recipe.keyField);
          if (key === null) return await finish('error');
          if(batchKeys.has(key)){state.conflict={kind:'duplicate-snapshot-key',key};return await finish('duplicate-key');}batchKeys.add(key);
          prepared.push({ key, value: JSON.parse(canonical(item)) });
        }
      } catch { return await finish('error'); }
      const indexed = new Map(state.rows.map((entry, i) => [entry.key, i]));
      let partial = false;
      for (const { key, value } of prepared) {
        const index = indexed.get(key);
        if (index === undefined) {
          if (state.rows.length >= budgets.maxRecords) { partial = true; continue; }
          indexed.set(key, state.rows.length);
          state.rows.push({ key, value, previous: [] });
        } else if (canonical(state.rows[index].value) !== canonical(value)) {
          state.rows[index].previous.push(state.rows[index].value);
          state.rows[index].value = value;
        }
      }
      state.dataset.totalClaim = batch.totalClaim ?? state.dataset.totalClaim;
      state.pending = null;
      state.partial = partial;
      state.last = { cursor: batch.cursor, sourceFingerprint: batch.sourceFingerprint, empty: Boolean(batch.empty), ...(typeof batch.recordsFingerprint==='string'?{recordsFingerprint:batch.recordsFingerprint}:{}), ...(typeof batch.recordKeysFingerprint==='string'?{recordKeysFingerprint:batch.recordKeysFingerprint}:{}) };
      if (!partial && !reread) { state.seen.push(sig); state.pages++; }
      state.status = 'running';
      delete state.diagnostic;
      await persist(); // durable batch before any subsequent effect
      if (partial) return await finish('limit');
      if (batch.exhausted) return await finish('exhausted');
      if (state.pages >= budgets.maxPages || state.rows.length >= budgets.maxRecords || performance.now() >= deadline) return await finish('limit');
      const beforeAdvance = await checkSource(); if (beforeAdvance) return summary(beforeAdvance);
      state.pending = { operationId: randomUUID(), phase: 'dispatched', before: sig, cursor: batch.cursor };
      await persist(); // crash/timeout cannot cause automatic replay
      let effect;
      try { effect = await bounded(signal => adapter.advance({ signal, cursor: batch.cursor, operationId: state.pending.operationId, sourceIdentity: state.sourceBinding?.identity })); } catch { return await finish('unknown-effect'); }
      if (effect.notStarted) { state.pending = null; return await finish('limit'); }
      if (effect.timedOut || !effect.value || effect.value.status === 'unknown') return await finish('unknown-effect');
      if (effect.value.status === 'not-applied') { state.pending = null; return await finish('no-progress'); }
      if (effect.value.status !== 'applied') return await finish('unknown-effect');
      state.pending.phase = 'applied';
      await persist();
      waitingSince = performance.now();
    }
  } catch(e){
    if(lastSaved&&e.code==='DATA_LIMIT_EXCEEDED')return {...lastSaved,status:'limit',reason:'checkpoint-budget',checkpointStatus:lastSaved.status};
    throw e;
  } finally {
    if (tmp) await unlink(tmp).catch(() => {});
    if (lock) { await lock.close(); await unlink(lockPath); }
  }
}
