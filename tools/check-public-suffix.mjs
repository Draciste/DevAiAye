// Release-side comparison against the retained, independently readable data pair.
import {createHash} from 'node:crypto';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {domainToASCII} from 'node:url';
import {checkSuffixHeaders, createSuffixResolver, inspectSuffixAge, loadPublicSuffix,
  MAX_PSL_BYTES, PSL_GENERATION_NAME, readBounded, sourceTime, validatePublicSuffixSource} from './public-suffix.mjs';
import {summarizeNetwork} from './network-scope.mjs';

function rules(text) {
  let scope = 'ICANN';
  const lines = new Set();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '// ===BEGIN PRIVATE DOMAINS===') scope = 'PRIVATE';
    if (line && !line.startsWith('//')) lines.add(scope + ' ' + line);
  }
  return lines;
}
function sample(resolver, rule) {
  const name = domainToASCII(rule.split(' ')[1].replace(/^!/, '').replace(/^\*\./, 'step.'));
  const result = summarizeNetwork([{url:'https://tenant-b.' + name + '/'}],
    {pageURL:'https://tenant-a.' + name + '/', resolver});
  return {domain: result.page?.domain, relation: result.groups[0]?.relation,
    private: result.groups[0]?.privateSuffix, known: result.groups[0]?.suffixKnown};
}
export function compareSuffixLists(before, after) {
  const a = rules(before), b = rules(after);
  const old = createSuffixResolver(before), next = createSuffixResolver(after);
  const differences = (left, right) => [...left].filter(key => !right.has(key)).map(rule =>
    ({rule, before:sample(old, rule), after:sample(next, rule)}));
  const added = differences(b,a), removed = differences(a,b);
  return {added, removed, changedRelations:[...added,...removed].filter(row => row.before.relation !== row.after.relation).length};
}

export async function inspectSuffixRelease(root, now = Date.now()) {
  const loaded = await loadPublicSuffix(root);
  if (loaded.storage !== 'generation') throw Error('A release requires a PSL generation');
  const read = async (name, size) => (await readBounded(join(root,'assets',name),size)).bytes;
  const legacy = await read('public-suffix-list.dat', MAX_PSL_BYTES);
  const oldSource = validatePublicSuffixSource(JSON.parse(await read('public-suffix-source.json',16384)));
  const current = JSON.parse(await read(PSL_GENERATION_NAME,2 * MAX_PSL_BYTES));
  const bytes = Buffer.from(current.dataBase64,'base64');
  for (const [data,source] of [[legacy,oldSource],[bytes,loaded.source]]) {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(data);
    checkSuffixHeaders(text,source);
    if (source.sha256 !== createHash('sha256').update(data).digest('hex') ||
        source.ruleCount !== createSuffixResolver(text).ruleCount || source.ruleCount < 5000) throw Error('Invalid PSL data pair');
  }
  const {source} = loaded;
  if (sourceTime(oldSource.version) > sourceTime(source.version)) throw Error('PSL generation regressed');
  const age = inspectSuffixAge(source,30,now);
  const changes = compareSuffixLists(legacy.toString('utf8'), bytes.toString('utf8'));
  return {source,oldSource,age,changes};
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {source,oldSource,age,changes} = await inspectSuffixRelease(fileURLToPath(new URL('../',import.meta.url)));
  console.log(JSON.stringify({source,comparedWith:oldSource.version,age,
    additions:changes.added.length,removals:changes.removed.length,changedRelations:changes.changedRelations,
    ...(process.argv.includes('--details') ? {changes} : {})},null,2));
  if (age.reviewRecommended) {
    console.error('Review PSL download and publication dates. Refresh the source checkout from publicsuffix.org or investigate the clock.');
    if (process.argv.includes('--release') && age.freshness !== 'within-advisory-age') process.exitCode = 1;
  }
}
