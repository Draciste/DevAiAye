import { createHash } from 'node:crypto';
import { open } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { captureBudget, withArtifact, writeAll } from './browser-exports.mjs';
import { withinCodePoints } from './utf16-slice.mjs';

const requireRuntime = createRequire(new URL('../runtime/package.json', import.meta.url));
const categories = ['violations', 'incomplete', 'passes', 'inapplicable'];
const profiles = ['all', 'best-practice', ...['2.0', '2.1', '2.2'].flatMap(version =>
  ['a', 'aa', 'aaa'].map(level => 'wcag-' + version + '-' + level))];
const outputModes = ['compact', 'full'];
const warnings = [
  'Axe evaluates a snapshot. It does not certify accessibility or establish actual keyboard activation, focus visibility, the accuracy of alternative text, or the contents of canvas and closed shadow roots.',
  'Results may contain private page data. Frame and selector coverage describe the observations made during this audit.',
];

export const axeAccessibilitySchema = {
  type: 'object',
  required: ['acknowledgeCost'],
  additionalProperties: false,
  properties: {
    acknowledgeCost: { const: true, description: 'HIGH COST: runs axe in the selected document and eligible frames. May consume renderer resources and collect private content.' },
    include: { type: 'array', maxItems: 32, items: { type: 'string', minLength: 1, maxLength: 512 }, description: 'CSS selectors in the top document. Omitted or empty selects the entire page.' },
    includeShadowPaths: {type:'array', maxItems:16, items:{type:'array',minItems:2,maxItems:8,items:{type:'string',minLength:1,maxLength:512}}, description:'Each path selects a unique host per open shadow root, then one or more matching nodes in the last root.'},
    requireAllIncludes: { type: 'boolean', description: 'Refuse before scanning if any requested scope is missing.' },
    requireStableContent: {type:'boolean', description:'Require no observed DOM mutation through final source validation in evaluated documents. Best for controlled pages.'},
    output: { type: 'string', minLength: 1 },
    detail: { enum: outputModes, description: 'Compact by default. An artifact defaults to full raw axe detail.' },
    profile: { enum: profiles, description: 'Rule tags to include. WCAG profiles include tags up through the chosen version and conformance level.' },
    maxBytes: { type: 'integer', minimum: 1, maximum: 16777216, description: 'UTF-8 budget for the compact response and optionally the requested artifact, checked after acquisition.' },
    maxFrames: { type: 'integer', minimum: 1, maximum: 128, description: 'Maximum number of documents visited, including the top document. Default 24.' },
    maxCollectionBytes: { type: 'integer', minimum: 1, maximum: 67108864, description: 'Maximum cumulative UTF-8 bytes for collected partial results. Default 32 MiB. This is not a renderer memory limit.' },
  },
};

function refusal(code, message) {
  return { kind: 'axe-accessibility-audit', state: 'unavailable', code, message, warnings };
}

export function accessibilityOptions(options = {}, maxOutput = axeAccessibilitySchema.properties.maxBytes.maximum) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Invalid accessibility audit options');
  const { include = [], includeShadowPaths = [], requireAllIncludes = false, requireStableContent = false, output, detail = output ? 'full' : 'compact',
    profile = 'all', maxBytes = 8388608, maxFrames = 24, maxCollectionBytes = 33554432 } = options;
  const bounded = (value, limit) => Number.isSafeInteger(value) && value >= 1 && value <= limit;
  if (Object.keys(options).some(key => !Object.hasOwn(axeAccessibilitySchema.properties, key)) ||
      !Array.isArray(include) || include.length > 32 ||
      [...include].some(selector => typeof selector !== 'string' || !selector.trim() || !withinCodePoints(selector, 512)) ||
      !Array.isArray(includeShadowPaths) || includeShadowPaths.length>16 ||
      includeShadowPaths.some(path=>!Array.isArray(path)||path.length<2||path.length>8||
        [...path].some(selector=>typeof selector!=='string'||!selector.trim()||!withinCodePoints(selector,512))) ||
      (output !== undefined && (typeof output !== 'string' || !output)) ||
      typeof requireAllIncludes !== 'boolean' || typeof requireStableContent !== 'boolean' || !profiles.includes(profile) || !outputModes.includes(detail) ||
      !bounded(maxBytes, maxOutput) || !bounded(maxFrames, 128) || !bounded(maxCollectionBytes, 67108864)) {
    throw new TypeError('Invalid accessibility audit options');
  }
  const runOptions = detail === 'compact' ? { resultTypes: ['violations', 'incomplete'] } : {};
  if (profile === 'best-practice') {
    runOptions.runOnly = { type: 'tag', values: [profile] };
  } else if (profile !== 'all') {
    const tagSets = { '2.0': ['wcag2'], '2.1': ['wcag2', 'wcag21'], '2.2': ['wcag2', 'wcag21', 'wcag22'] };
    const [, version, level] = profile.split('-');
    const levels = ['a', 'aa', 'aaa'].slice(0, level.length);
    const values = tagSets[version].flatMap(tag => levels.map(suffix => tag + suffix));
    runOptions.runOnly = { type: 'tag', values };
  }
  return { include: include.slice(), includeShadowPaths: includeShadowPaths.map(path=>path.slice()), requireAllIncludes, requireStableContent,
    output, detail, profile, maxBytes, maxFrames, maxCollectionBytes, runOptions };
}

export async function readAxeSource() {
  const maxSourceBytes = 4000000;
  const invalid = { failure: refusal('AXE_SOURCE_INVALID', 'The installed axe browser bundle is invalid or oversized. Check the dependency in doctor and repair setup.') };
  let file;
  try {
    const installed = requireRuntime('axe-core/package.json');
    const path = requireRuntime.resolve('axe-core/axe.min.js');
    file = await open(path, 'r');
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxSourceBytes) return invalid;
    const buffer = Buffer.alloc(stat.size + 1);
    let used = 0;
    while (used < buffer.length) {
      const { bytesRead } = await file.read(buffer, used, buffer.length - used, null);
      if (!bytesRead) break;
      used += bytesRead;
    }
    if (used !== stat.size) return invalid;
    const source = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, used));
    if (!source.startsWith('/*! axe v' + installed.version)) return invalid;
    return { source, version: installed.version };
  } catch {
    return { failure: refusal('AXE_DEPENDENCY_UNAVAILABLE', 'The axe browser bundle could not be loaded. Check axe-core in doctor and repair the locked runtime installation.') };
  } finally { await file?.close().catch(() => {}); }
}

// Runs in the Playwright controller. Browser frames return only their own
// partial results, and the engine object is kept in a document-bound JSHandle.
export async function collectAxeAccessibility(page, source, options) {
  const failure = (code, message, selectors = [], frames = []) => ({ code, message, selectors, frames, partials: [] });
  const identify = () => ({ document: String(performance.timeOrigin), url: location.href });
  const same = (left, right) => left.document === right.document && left.url === right.url;
  const root = page.mainFrame();
  const observed = [];
  const rows = [];
  const partials = [];
  let bytes = 0;
  let visited = 0;
  let omittedRows = 0;
  let selectors = [];
  let topFailure;
  // Keep the temporary global local to one synchronous evaluation. Never
  // overwrite a page-owned value, and never inject into an unrelated page.
  const initialize = `(() => {
    if ('axe' in window) {
      if (Object.hasOwn(window,'axe')) return {collision:true};
      const reflected = window.axe;
      const namedFrame=document.querySelector('iframe[name="axe"],frame[name="axe"]');
      if (!(reflected instanceof Element || reflected instanceof HTMLCollection || namedFrame&&namedFrame.contentWindow===reflected)) return {collision:true};
      Object.defineProperty(window,'axe',{configurable:true,writable:true,value:undefined});
    }
    try {
      const define = undefined, module = undefined;
      ${source}
      return {axe:window.axe,document:String(performance.timeOrigin),url:location.href};
    } finally { delete window.axe; }
  })()`;

  async function visit(frame, path, context, selector) {
    if (rows.length >= 128) {
      omittedRows++;
      partials.push(null);
      return;
    }
    const locator = typeof selector === 'string' ? selector.slice(0, 512) : Array.isArray(selector) ?
      selector.slice(0, 8).map(part => String(part).slice(0, 512)) : null;
    const row = { path, locator, url: frame?.url()?.slice(0, 2048) ?? null, state: 'unavailable' };
    rows.push(row);
    let handle;
    let reason = 'frame-evaluation-unavailable';
    try {
      if (visited >= options.maxFrames || bytes >= options.maxCollectionBytes) {
        reason = visited >= options.maxFrames ? 'frame-budget' : 'collection-byte-budget';
        row.state = 'skipped';
        return;
      }
      if (!frame) {
        reason = 'frame-target-unavailable';
        return;
      }
      visited++;
      const identity = await frame.evaluate(identify);
      handle = await frame.evaluateHandle(initialize);
      observed.push({ frame, identity, handle });
      const collected = await handle.evaluate(async (entry, request) => {
        if (entry.collision) return { reason: 'page-axe-present' };
        const axe = entry.axe;
        if (entry.document !== String(performance.timeOrigin) || entry.url !== location.href) return { reason: 'source-changed' };
        if (!axe || axe.version !== request.version || typeof axe.runPartial !== 'function') return { reason: 'axe-evaluation-unavailable' };
        const selectorStatus = [];
        const selected = new Set();
        const scoped = request.top && (request.include.length || request.includeShadowPaths.length);
        const assigned = Object.getOwnPropertyDescriptor(Element.prototype, 'assignedSlot')?.get;
        const parent = Object.getOwnPropertyDescriptor(Node.prototype, 'parentElement').get;
        const rootOf = element => Node.prototype.getRootNode.call(element);
        const parentOf = element => assigned?.call(element) ?? parent.call(element) ?? rootOf(element).host ?? null;
        const hidden = element => {
          if(getComputedStyle(element).visibility!=='visible')return true;
          for(let current=element;current;current=parentOf(current)){
            const style=getComputedStyle(current);
            if(style.display==='none'||style.contentVisibility==='hidden'||Number(style.opacity)===0)return true;
            if(current!==element&&Element.prototype.matches.call(current,'details')&&!current.open){
              const summary=Array.from(current.children).find(child=>child.localName==='summary');
              if(!summary?.contains(element))return true;
            }
          }
          return false;
        };
        const addScope=(description,nodes)=>{
          const visible=nodes.filter(node=>!hidden(node));
          selectorStatus.push({...description,count:nodes.length,activeCount:visible.length,
            state:visible.length?'matched':nodes.length?'inactive':'missing'});
          for(const node of visible)selected.add(node);
        };
        if (scoped) {
          // Use the engine's flattened tree and selector matcher so open shadow
          // roots and the actual scope of axe agree.
          const tree = axe.utils.getFlattenedTree();
          for (const selector of request.include) {
            try {
              addScope({selector},axe.utils.querySelectorAll(tree[0], selector).map(node=>node.actualNode).filter(Boolean));
            } catch {
              let state='unsupported-by-axe';
              try { document.querySelector(selector); } catch { state='invalid'; }
              selectorStatus.push({ selector, state });
            }
          }
          for(const shadowPath of request.includeShadowPaths){
            try{
              let root=document;
              for(const selector of shadowPath.slice(0,-1)){
                const hosts=root?.querySelectorAll(selector);
                root=hosts?.length===1?hosts[0].shadowRoot:null;
              }
              addScope({shadowPath},Array.from(root?.querySelectorAll(shadowPath.at(-1))??[]));
            }catch{selectorStatus.push({shadowPath,state:'invalid'});}
          }
          const matching = selectorStatus.filter(item => item.state === 'matched');
          if (selectorStatus.some(item => item.state === 'invalid')) return { reason: 'invalid-selector', selectors: selectorStatus };
          if (selectorStatus.some(item => item.state === 'unsupported-by-axe')) return { reason: 'selector-unsupported-by-axe', selectors: selectorStatus };
          if (!matching.length && selectorStatus.some(item=>item.state==='inactive')) return {reason:'scope-inactive',selectors:selectorStatus};
          if (!matching.length || (request.requireAllIncludes && matching.length !== selectorStatus.length)) {
            return { reason: 'scope-incomplete', selectors: selectorStatus };
          }
          request.context = { include: Array.from(selected) };
        }
        const inScope = element=>{
          if(hidden(element))return false;
          if(!scoped)return true;
          for(let current=element;current;current=parentOf(current))if(selected.has(current))return true;
          return false;
        };
        const candidates=[];
        const roots=[document];
        let visitedNodes=0;
        const nodeLimit=12000;
        for(let index=0;index<roots.length&&visitedNodes<nodeLimit;index++){
          const walker=document.createTreeWalker(roots[index],NodeFilter.SHOW_ELEMENT);
          for(let element=walker.nextNode();element&&visitedNodes<nodeLimit;element=walker.nextNode()){
            visitedNodes++;
            if(element.shadowRoot)roots.push(element.shadowRoot);
            if(element.matches('a[href^="#"], iframe, frame, dialog, [role~="grid"], [role~="table"]'))candidates.push(element);
          }
        }
        if(request.requireStableContent){
          if(visitedNodes===nodeLimit)return {reason:'stability-observation-budget',selectors:selectorStatus};
          entry.observer=new MutationObserver(records=>{if(records.length)entry.changed=true;});
          for(const root of roots)entry.observer.observe(root,{subtree:true,childList:true,attributes:true,characterData:true});
        }
        const context = request.context ?? document;
        const frames = axe.utils.getFrameContexts(context, request.runOptions);
        if (frames.length > 128) return { reason: 'frame-inventory-budget', selectors: selectorStatus };
        // A syntactically valid nth-child selector can resolve to a different
        // iframe if the page reorders the elements while axe is running.
        entry.childTargets = frames.map(({ frameSelector }) => axe.utils.shadowSelect(frameSelector));
        const partial = await axe.runPartial(context, request.runOptions);
        // Check before crossing the automation transport boundary. axe itself
        // may have allocated more during analysis.
        const text = JSON.stringify(partial);
        if (new TextEncoder().encode(text).byteLength > request.remaining) {
          return { reason: 'collection-byte-budget', selectors: selectorStatus };
        }
        const manual = [];
        if(visitedNodes===nodeLimit)manual.push({id:'advisory-scan-limited',limit:nodeLimit});
        const fragments = [];
        for (const link of candidates.filter(node=>node.matches('a[href^="#"]'))) {
          if (fragments.length >= 5) break;
          const raw = link.getAttribute('href');
          if (raw.length < 2 || raw.length > 2048 || !inScope(link)) continue;
          let id;
          try {
            const target = new URL(raw, document.baseURI);
            target.hash = '';
            const current = new URL(location.href);
            current.hash = '';
            if (target.href !== current.href || raw.includes(':~:')) continue;
            id = decodeURIComponent(raw.slice(1));
          } catch { continue; }
          const root=rootOf(link);
          const namedAnchor=root.querySelector('a[name="'+CSS.escape(id)+'"]');
          if (id.toLowerCase() !== 'top' && !root.getElementById(id) && !document.getElementById(id) && !namedAnchor) {
            fragments.push({ fragment: raw.slice(0, 160), label: link.textContent.trim().slice(0, 120) });
          }
        }
        if (fragments.length) manual.push({ id: 'unresolved-fragment-target', rule: 'bypass', candidates: fragments });
        if (frames.length && globalThis.CSS?.supports('selector(dialog:modal)') &&
          candidates.some(element=>element.matches('dialog:modal')&&inScope(element))) {
          manual.push({ id: 'active-native-modal', rule: 'frame-focusable-content' });
        }
        const namedFrames = new Map();
        const shared = [];
        const elements = candidates.filter(element=>element.matches('iframe, frame'));
        if (elements.length > 1 && elements.length <= 128) {
          try {
            axe.utils.getFlattenedTree();
            for (const element of elements) {
              if (shared.length >= 5) break;
              if (!inScope(element)) continue;
              const node = axe.utils.getNodeFromTree(element);
              const name = node && axe.commons.text.accessibleTextVirtual(node);
              if (!name) continue;
              const previous = namedFrames.get(name);
              if (previous && (element.hasAttribute('aria-label') || element.hasAttribute('aria-labelledby') ||
                  previous.hasAttribute('aria-label') || previous.hasAttribute('aria-labelledby'))) {
                shared.push({ name: name.slice(0, 120) });
              }
              if (!previous) namedFrames.set(name, element);
            }
          } catch {
            manual.push({ id: 'frame-name-observation-unavailable', rule: 'frame-title-unique' });
          }
        }
        if (shared.length) manual.push({ id: 'shared-frame-name', rule: 'frame-title-unique', candidates: shared });
        if (candidates.some(element => element.matches('[role~="grid"], [role~="table"]') && element.tagName !== 'TABLE' && inScope(element))) {
          manual.push({ id: 'aria-grid-header-review', rule: 'th-has-data-cells' });
        }
        return { selectors: selectorStatus, frames, text, manual };
      }, { context, top: frame === root, include: options.include, includeShadowPaths:options.includeShadowPaths, requireAllIncludes: options.requireAllIncludes,
        requireStableContent:options.requireStableContent,
        runOptions: options.runOptions, version: options.version, remaining: options.maxCollectionBytes - bytes });
      if (frame === root) selectors = collected.selectors ?? [];
      if (collected.reason) {
        reason = collected.reason;
        return;
      }
      const received = Buffer.byteLength(collected.text, 'utf8');
      if (received > options.maxCollectionBytes - bytes) {
        reason = 'collection-byte-budget';
        return;
      }
      bytes += received;
      partials.push(collected.text);
      row.state = 'evaluated';
      row.document = identity.document;
      row.url = identity.url.slice(0, 2048);
      row.manual = collected.manual;
      for (const [index, child] of collected.frames.entries()) {
        if (rows.length >= 128 || visited >= options.maxFrames || bytes >= options.maxCollectionBytes) {
          await visit(null, [...path, index], child.frameContext, child.frameSelector);
          continue;
        }
        let element;
        let childFrame;
        try {
          element = await handle.evaluateHandle((entry, { index, selector }) => {
            const expected = entry.childTargets[index];
            return expected?.isConnected && entry.axe.utils.shadowSelect(selector) === expected ? expected : null;
          }, { index, selector: child.frameSelector });
          childFrame = await element.asElement()?.contentFrame();
        } catch { /* The receipt below records an unresolved child. */ }
        finally { await element?.dispose().catch(() => {}); }
        await visit(childFrame, [...path, index], child.frameContext, child.frameSelector);
      }
    } catch (error) {
      if (/content.security.policy|refused to execute/i.test(String(error?.message))) reason = 'script-policy';
    } finally {
      if (row.state !== 'evaluated') {
        row.reason = reason;
        partials.push(null);
        if (frame === root) topFailure = reason;
      }
    }
  }

  const initialFrames = page.frames();
  try{
  await visit(root, [], null);
  if (topFailure) return failure(topFailure, 'The top document could not be audited.', selectors, rows);
  const finalFrames = page.frames();
  if (initialFrames.length !== finalFrames.length || initialFrames.some(frame => !finalFrames.includes(frame))) {
    return failure('source-changed', 'The page frame set changed during the audit.', selectors);
  }
  for (const { frame, identity, handle } of observed) {
    const current = await frame.evaluate(identify).catch(() => null);
    if (!current || !same(identity, current)) return failure('source-changed', 'A document changed during the audit.', selectors);
    if(options.requireStableContent){
      const stable=await handle.evaluate(entry=>!!entry.observer&&!entry.changed&&!entry.observer.takeRecords().length).catch(()=>false);
      if(!stable)return failure('content-changed-or-unverified','DOM stability could not be established for the audit interval.',selectors,rows);
    }
  }
  return { selectors, frames: rows, partials, collectionBytes: bytes, omittedRows, totalPlaywrightFrames: finalFrames.length };
  }finally{
    await Promise.all(observed.map(async ({handle})=>{
      if(options.requireStableContent)await handle.evaluate(entry=>entry.observer?.disconnect()).catch(()=>{});
      await handle.dispose().catch(()=>{});
    }));
  }
}

async function finishAxe(partials, options) {
  const worker = new Worker(new URL('./axe-audit-worker.mjs', import.meta.url), {
    workerData: { partials, options: options.runOptions, maxAssemblyBytes: Math.max(1048576,options.maxCollectionBytes), version: options.version },
    execArgv: [], resourceLimits: { maxOldGenerationSizeMb: 256 },
  });
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Axe result assembly exceeded its deadline')), 30000);
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', () => reject(new Error('Axe result assembly ended unexpectedly')));
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}

function summarizeRule(rule) {
  return { id: rule.id, impact: rule.impact, help: rule.help, helpUrl: rule.helpUrl,
    tags: rule.tags, nodeCount: rule.nodes.length,
    samples: rule.nodes.slice(0, 4).map(node => ({
      target: node.target.map(value => Array.isArray(value) ? value.slice(0, 8).map(x => String(x).slice(0, 256)) : String(value).slice(0, 256)).slice(0, 8),
      checks: [...node.any, ...node.all, ...node.none].slice(0, 8).map(check => ({ id: check.id, message: check.message?.slice(0, 240) })),
    })) };
}

export async function accessibilityResult(collected, options, identity) {
  const frames = collected.frames.map(({ manual, ...frame }) => frame);
  const coverage = { selectors: collected.selectors, frames, omittedFrames: collected.omittedRows ?? 0,
    observedPlaywrightFrames: collected.totalPlaywrightFrames ?? null, basis: 'observed axe frame contexts and Playwright document identities' };
  if (collected.code) return { ...refusal(collected.code === 'source-changed' ? 'AXE_SOURCE_CHANGED' : 'AXE_AUDIT_UNAVAILABLE',
    collected.message), reason: collected.code, profile: options.profile, identity, coverage,
    next: collected.code === 'source-changed' ? 'Resolve the current document before retrying.' :
      collected.code === 'page-axe-present' ? 'Use a separately authorized test page without a page-owned axe instance.' :
      collected.code === 'scope-incomplete' || collected.code === 'scope-inactive' || collected.code === 'invalid-selector' ? 'Inspect the selector receipts and choose an active scope.' :
        collected.code === 'selector-unsupported-by-axe' ? 'Use a simpler selector with equivalent scope, or an explicit open-shadow path.' :
        collected.code === 'content-changed-or-unverified' ? 'Wait for the selected content to settle or request a snapshot without a stability requirement.' :
          collected.code.includes('budget') ? 'Select a smaller scope or increase the collection byte budget where applicable.' :
            'Check provider script policy and evaluation support or choose a separately authorized Playwright Page.' };
  const partial = coverage.omittedFrames > 0 || coverage.frames.some(frame => frame.state !== 'evaluated') ||
    coverage.selectors.some(selector => selector.state !== 'matched');
  let assembled;
  try {
    assembled = await finishAxe(collected.partials, options);
  } catch {
    return { ...refusal('AXE_ASSEMBLY_UNAVAILABLE', 'Axe result assembly did not complete within its local processing limits.'), identity, coverage };
  }
  const resourceBudget = { ...captureBudget(options.maxBytes, { scope: 'axe-response-and-optional-artifact', measuredBytes: 0 }),
    rawAssemblyBytes:assembled.bytes,
    partialResultBytes: collected.collectionBytes, maxCollectionBytes: options.maxCollectionBytes, maxFrames: options.maxFrames,
    detail: options.detail, limitsRendererMemory: false };
  if (!assembled.result) return { ...refusal(assembled.code, assembled.message), profile: options.profile, identity, coverage, resourceBudget,
    next: 'Use a smaller scope or compact detail, or increase the relevant budget explicitly.' };
  const result = JSON.parse(assembled.result);
  const state = partial || result.incomplete.some(rule => rule.id === 'frame-tested') ? 'partial' : 'completed';
  const reviews = collected.frames.flatMap(frame => (frame.manual ?? []).map(item => ({ frame: frame.path, ...item })));
  const snapshot = {state:options.requireStableContent?'no-observed-dom-mutation':'point-in-time-samples',
    scope:'Evaluated documents and discovered open roots. CSS-only, canvas, and later changes are not established.'};
  const response = { kind: 'axe-accessibility-audit', state, identity, engine: result.testEngine, profile: options.profile,
    scopeMode: options.include.length||options.includeShadowPaths.length ? 'selectors' : 'page', coverage, snapshot, resourceBudget,
    counts: Object.fromEntries(categories.map(key => [key, result[key].length])),
    violations: result.violations.map(summarizeRule), incomplete: result.incomplete.length, passes: result.passes.length,
    inapplicable: result.inapplicable.length, manualChecks: result.incomplete.map(summarizeRule),
    footprint: { standardTags: options.runOptions.runOnly?.values ?? null, inapplicableRuleIds: result.inapplicable.map(rule => rule.id) },
    review: { automatedSignals: reviews.slice(0, 16), omittedSignals: Math.max(0, reviews.length - 16), upstreamAudit: 'https://github.com/dequelabs/axe-core/issues/5603',
      meaning: 'Advisory observations, including tracked axe caveats. They do not change raw axe verdicts or establish keyboard behavior.',
      next: 'Use observeAria as a separate role or name observation. Verify keyboard activation and focus in an authorized test page.' },
    warnings };
  const outputBudget=(message,bytes)=>({ ...refusal('AXE_OUTPUT_BUDGET',message), profile:options.profile,
    identity,coverage,resourceBudget:{...resourceBudget,measuredBytes:bytes},next:'Narrow the selected scope or explicitly increase the relevant result budget.'});
  const responseBytes=()=>{
    let length=Buffer.byteLength(JSON.stringify(response));
    while(length!==resourceBudget.measuredBytes){
      resourceBudget.measuredBytes=length;
      length=Buffer.byteLength(JSON.stringify(response));
    }
    return length;
  };
  if(responseBytes()>options.maxBytes)return outputBudget('The compact response exceeds maxBytes.',resourceBudget.measuredBytes);
  if (options.output) {
    const data = Buffer.from(JSON.stringify({ ...result, devaiaye: { state, profile: options.profile, detail: options.detail, coverage, snapshot, reviews } }));
    if(data.length>options.maxBytes)return outputBudget('The requested artifact exceeds maxBytes.',data.length);
    const receipt={bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
    response.artifact={output:path.resolve(options.output),...receipt};
    if(responseBytes()>options.maxBytes)return outputBudget('The compact response with its artifact receipt exceeds maxBytes.',resourceBudget.measuredBytes);
    response.artifact=await withArtifact(options.output, async file => {
      await writeAll(file, data);
      return receipt;
    });
  }
  return response;
}
