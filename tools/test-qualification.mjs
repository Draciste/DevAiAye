import path from 'node:path';

// Node can report a passing file even when none of its test bodies ran. Require
// a sourced, successful test event for each non-optional entry in the plan.
export default async function* qualify(events) {
  const pending = new Set(JSON.parse(process.env.QUALIFICATION_TEST_FILES).map(file => path.resolve(file)));
  const named = new Map(Object.entries(JSON.parse(process.env.QUALIFICATION_TEST_NAMES??'{}'))
    .map(([file,name])=>[path.resolve(file),name]));
  for await (const { type, data } of events) {
    if (type !== 'test:pass' || data.skip !== undefined || data.todo !== undefined ||
        data.details?.type === 'suite' || !data.line || !data.file) continue;
    const file=path.resolve(data.file);
    if(!named.has(file)||data.name===named.get(file))pending.delete(file);
  }
  if (pending.size) {
    process.exitCode = 1;
    yield 'Qualification lacks an executed passing test in: ' +
      JSON.stringify([...pending].map(file => path.relative(process.cwd(), file))) + '\n';
  }
}
