import { createRequire } from 'node:module';
import { parentPort, workerData } from 'node:worker_threads';

try {
  const requireRuntime = createRequire(new URL('../runtime/package.json', import.meta.url));
  const axe = requireRuntime('axe-core');
  if (axe.version !== workerData.version) throw Error('Axe version mismatch');
  const partials = workerData.partials.map(text => text === null ? null : JSON.parse(text));
  const result = await axe.finishRun(partials, workerData.options);
  const text = JSON.stringify(result);
  const bytes = Buffer.byteLength(text, 'utf8');
  parentPort.postMessage(bytes > workerData.maxAssemblyBytes ?
    { code: 'AXE_ASSEMBLY_BUDGET', message: 'The local assembled result exceeded its processing budget.', bytes } :
    { result: text, bytes });
} catch {
  parentPort.postMessage({ code: 'AXE_ASSEMBLY_UNAVAILABLE', message: 'The local axe engine could not assemble the collected results.' });
}
