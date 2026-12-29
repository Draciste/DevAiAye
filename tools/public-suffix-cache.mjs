// Public data only. No site, query or authorization information enters the request.
// An immutable release is always a fallback. Keep two independently checked user slots.
import {lstat, mkdtemp, mkdir, open, realpath, rm, unlink} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {atomicReplace} from './atomic-replace.mjs';
import {day, stateBase, context, settings} from './update/core.mjs';
import {loadPublicSuffix, inspectSuffixAge, sourceTime, readBounded, PSL_GENERATION_NAME} from './public-suffix.mjs';
import {fetchSuffixGeneration} from './update-public-suffix.mjs';

const file = dir => join(dir,'assets',PSL_GENERATION_NAME);
const direct = async (p, directory, allowMissing = true) => {
  const stat = await lstat(p).catch(e => { if (!allowMissing || e.code !== 'ENOENT') throw e; });
  if (!stat) return false;
  if (stat.isSymbolicLink() || !(directory ? stat.isDirectory() : stat.isFile() && stat.nlink === 1)
      || (directory && process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o022)))) {
    throw Error('Unsupported PSL cache path');
  }
  return true;
};
async function directory(parent, name, create) {
  const target = join(parent,name);
  if (create) await mkdir(target,{mode:0o700}).catch(e => {if (e.code !== 'EEXIST') throw e});
  if (!await direct(target,true)) return null;
  if (await realpath(target) !== target) throw Error('Unexpected PSL cache path');
  return target;
}
async function userCache(base, create) {
  if (!base || resolve(base)!==base) throw Error('Absolute cache parent required');
  if (create) await mkdir(base,{recursive:true,mode:0o700});
  const parent = await realpath(base).catch(e => {if (e.code !== 'ENOENT') throw e});
  return parent ? directory(parent,'public-suffix-v1',create) : null;
}
async function slot(base, index, create) {
  const dir = await directory(base,'slot-'+index,create);
  if (!dir || !await directory(dir,'assets',create)) return null;
  const present = await direct(file(dir),false);
  return present || create ? dir : null;
}
const version = row => sourceTime(row.source.version) ?? 0;
const downloaded = row => Date.parse(row.source.downloadedAt);
async function select(base, bundled, now) {
  const rows = [bundled], rejected = [];
  if (base) for (const index of [0,1]) {
    try {
      const dir = await slot(base,index,false);
      if (!dir) continue;
      const row = await loadPublicSuffix(dir);
      if (row.storage !== 'generation' || row.source.ruleCount < 5000 ||
          downloaded(row)>now+300000 || version(row)>now+300000 ||
          (version(row)===version(bundled) && row.source.sha256!==bundled.source.sha256)) throw Error('Invalid slot');
      rows.push({...row,slot:index,storage:'user-cache'});
    } catch { rejected.push(index); }
  }
  rows.sort((a,b) => version(b)-version(a) || downloaded(b)-downloaded(a));
  if (rows[0].slot!==undefined && version(rows[0])===version(rows[1]) &&
      rows[0].source.sha256!==rows[1].source.sha256) return {active:bundled,rejected:[0,1]};
  return {active:rows[0],rejected};
}
// Exclusive daily receipts survive an interrupted transfer. Consult yesterday as
// well so two calls across UTC midnight cannot spend the same rolling allowance.
const receipt = (base,t) => join(base,new Date(t).toISOString().slice(0,10)+'.attempt');
async function previousAttempt(base,now,excludeCurrent=false) {
  if (!base) return {};
  const key = t => receipt(base,t);
  for (const stamp of (excludeCurrent ? [now-day,now+day] : [now,now-day,now+day])) {
    const path = key(stamp);
    if (!await direct(path,false)) continue;
    const when = Number((await readBounded(path,32)).bytes.toString());
    if (!Number.isSafeInteger(when) || key(when)!==path || when>now) return {hold:'clock-or-interrupted'};
    if (now-when<day) return {hold:'daily-limit',attempt:when};
  }
  return {};
}
async function reserve(base, now) {
  const key = t => receipt(base,t);
  const lock = await open(key(now),'wx',0o600).catch(e => {if(e.code!=='EEXIST')throw e});
  if (!lock) return 'another-writer';
  try { await lock.writeFile(String(now)); await lock.sync(); } finally { await lock.close(); }
  // A writer on the other side of midnight could have received a different
  // date stamp between our read and exclusive creation. Recheck before any I/O.
  const other = await previousAttempt(base,now,true);
  if (other.hold) return other.hold;
  for (const offset of [2,3,7,30]) await unlink(key(now-offset*day)).catch(()=>{});
  return null;
}
async function store(base, active, {bytes, source}, now) {
  if (sourceTime(source.version)<version(active) || downloaded(active)>now) return 'older-response';
  if (sourceTime(source.version)===version(active) && source.sha256!==active.source.sha256) return 'version-conflict';
  // Reject implausibly short downloads even when the remaining sections parse.
  if (source.ruleCount < active.source.ruleCount * 0.9) return 'large-decrease-needs-review';
  // A repeated download confirms the current data. Do not rotate out the
  // previous distinct version when merely advancing the confirmation time.
  const same = active.source.sha256===source.sha256;
  const index = same && active.slot!==undefined ? active.slot : (active.slot===0?1:0);
  const dir = await slot(base,index,true);
  const temp = await mkdtemp(join(base,'incoming-'));
  try {
    await mkdir(join(temp,'assets'),{mode:0o700});
    const output = await open(file(temp),'wx',0o600);
    try {
      await output.writeFile(JSON.stringify({schema:1,source,dataBase64:bytes.toString('base64')}));
      await output.sync();
    } finally { await output.close(); }
    const candidate = await loadPublicSuffix(temp);
    if (candidate.source.sha256 !== source.sha256) throw Error('Invalid saved generation');
    await atomicReplace(file(temp),file(dir));
    return same?'confirmed':'updated';
  } finally { await rm(temp,{recursive:true,force:true}); }
}
export async function activeSuffix(root, {refresh=false, now=Date.now(), fetchImpl=globalThis.fetch,
    base, mode=process.env.DEVAIAYE_PSL_MODE??'auto'}={}) {
  const bundled = await loadPublicSuffix(root);
  let attemptInfo = {};
  let picked = {active:bundled,rejected:[]};
  const result = (state,detail={}) => ({...picked.active,maintenance:{
    state,mode:['auto','manual','bundled'].includes(mode)?mode:'invalid',rejectedSlots:picked.rejected.length,
    bundledVersion:bundled.source.version,...attemptInfo,...detail}});
  if (mode==='bundled') return result('bundled-only');
  if (!['auto','manual'].includes(mode) || !Number.isSafeInteger(now)) return result('configuration-invalid');
  try {
    const manual = refresh==='explicit';
    let due = manual || (refresh && mode==='auto' && !process.env.CI && !process.env.NODE_TEST_CONTEXT &&
        process.env.DEVAIAYE_UPDATE_MODE!=='manual' && (await settings(await context(root)).catch(()=>null))?.mode);
    due = (due===true || due==='notify' || due==='auto');
    const cache = await userCache(base??stateBase(),due);
    picked = await select(cache,bundled,now);
    const prior = await previousAttempt(cache,now);
    const describe = attempt => {
      const confirmed = downloaded(picked.active);
      const next = Math.max(confirmed,attempt??0)+day;
      return {lastAttemptAt:attempt?new Date(attempt).toISOString():null,nextEligibleAt:new Date(next).toISOString(),
        attemptUnconfirmed:!!attempt&&attempt>confirmed};
    };
    attemptInfo = describe(prior.attempt);
    if (!due) return result('local-only',prior.hold ? {hold:prior.hold} : {});
    const age = now-downloaded(picked.active);
    if (age<0) return result('clock-or-interrupted');
    if (age<day) return result('within-day');
    if (prior.hold) return result(prior.hold);
    const refusal = await reserve(cache,now);
    if (refusal) return result(refusal);
    attemptInfo = describe(now);
    let response;
    try { response = await fetchSuffixGeneration(fetchImpl,new Date(now),6000); }
    catch { return result('download-or-validation-failed'); }
    const state = await store(cache,picked.active,response,now);
    picked = await select(cache,bundled,now);
    if (['confirmed','updated'].includes(state) &&
        (picked.active.source.sha256!==response.source.sha256 || downloaded(picked.active)!==now))
      return result('readback-failed');
    attemptInfo = describe(now);
    return result(state);
  } catch { return result('cache-unavailable'); }
}
export async function suffixStatus(root, options={}) {
  const {source,storage,maintenance} = await activeSuffix(root,options);
  return {source,storage,maintenance,...inspectSuffixAge(source,7,options.now)};
}
