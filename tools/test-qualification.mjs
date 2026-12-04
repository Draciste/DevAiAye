import path from 'node:path';
import { realpathSync } from 'node:fs';

// Node can report a passing file even when none of its test bodies ran. Require
// a sourced, successful test event for each non-optional entry in the plan.
export default async function* qualify(events) {
  const resolved = new Map();
  function fileIdentity(file) {
    const absolute = path.resolve(file);
    if (!resolved.has(absolute)) {
      try { resolved.set(absolute, realpathSync.native(absolute)); }
      catch { resolved.set(absolute, absolute); }
    }
    return resolved.get(absolute);
  }
  const pending = new Set(JSON.parse(process.env.QUALIFICATION_TEST_FILES).map(fileIdentity));
  const named = new Map(Object.entries(JSON.parse(process.env.QUALIFICATION_TEST_NAMES??'{}'))
    .map(([file,names])=>[fileIdentity(file),new Set(Array.isArray(names)?names:[names])]));
  for await (const { type, data } of events) {
    if (type !== 'test:pass' || data.skip !== undefined || data.todo !== undefined ||
        data.details?.type === 'suite' || !data.line || !data.file) continue;
    const file=fileIdentity(data.file);
    const remaining=named.get(file);
    remaining?.delete(data.name);
    if(!remaining?.size)pending.delete(file);
  }
  if (pending.size) {
    process.exitCode = 1;
    yield 'Qualification lacks an executed passing test in: ' +
      JSON.stringify([...pending].map(file => path.relative(process.cwd(), file))) + '\n';
    for (const file of pending) {
      if(named.get(file)?.size)yield 'Required tests in '+path.relative(process.cwd(),file)+': '+JSON.stringify([...named.get(file)])+'\n';
    }
  }
}
