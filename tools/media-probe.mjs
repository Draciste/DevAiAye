import { execFile } from 'node:child_process';
import { lstat } from 'node:fs/promises';
import { promisify } from 'node:util';

const exec = promisify(execFile);

// The first launch of a newly extracted binary can include macOS loader
// checks. Only the version probe gets a cold-start allowance. A failed
// probe is never retried, replaced with PATH output or treated as success.
export async function probeMediaBinary(name, executable,
  {run=exec, platform=process.platform, clock=()=>performance.now(), alreadyStarted=false} = {}) {
  if (!(await lstat(executable)).isFile()) throw new Error(`${name} must be a local regular executable`);
  async function inspect(option) {
    const timeout = platform === 'darwin' && !alreadyStarted && option === '-version' ? 120_000 : 10_000;
    const start = clock();
    try {
      return (await run(executable, [option], {windowsHide:true, timeout, maxBuffer:64*1024})).stdout;
    } catch (cause) {
      const elapsedMs = Math.max(0, Math.round(clock() - start));
      const expired = cause.killed && cause.signal === 'SIGTERM' && elapsedMs >= timeout &&
        cause.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
      const reason = expired ? `timed out (limit ${timeout} ms)` :
        'failed ('+(cause.signal || cause.code || 'unknown exit')+')';
      throw Object.assign(new Error(`${name} ${option} ${reason} after ${elapsedMs} ms`, {cause}), {
        code: expired ? 'MEDIA_PROBE_TIMEOUT' : 'MEDIA_PROBE_FAILED',
        elapsedMs, timeoutMs: timeout
      });
    }
  }
  const firstLine = (await inspect('-version')).split(/\r?\n/, 1)[0];
  if (!firstLine.startsWith(`${name} version `)) throw new Error(`Unexpected version output from ${name}`);
  const protocols = await inspect('-protocols');
  if (!/^\s*fd\s*$/m.test(protocols.split('Output:', 1)[0])) throw new Error(`${name} lacks the required fd input protocol`);
  return firstLine;
}
