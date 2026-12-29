import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// Error codes are evidence from the failed operation. In particular EPERM on Windows
// cannot identify a locking process or distinguish a sharing restriction from an ACL.
const hints = {
  READ_ONLY_COMPONENT:
    'The existing installer file has no write bits or has the Windows read-only attribute. Review that file before retrying.',
  EROFS:
    'The operating system reported a read-only filesystem. Choose a writable installation location or review the mount.',
  EBUSY:
    'The operating system reported a busy resource. Release the handle to the named resource before retrying.',
  ETXTBSY: 'The operating system reported an executable in use. Allow its owner to finish before retrying.',
  EACCES:
    'Access was denied. Check the file and parent permissions for this account. On Windows also check open handles.',
  EPERM:
    'The operation was refused. Check permissions, file attributes and open handles. This code does not identify an owner.',
  ENOSPC: 'Check the destination volume for free space and available filesystem entries.',
  EDQUOT: 'The filesystem quota was exceeded.',
  UPDATE_LOCKED: 'Inspect the recorded writer and its host before recovering an interrupted update.',
  UPDATE_TIMEOUT: 'The local entry point did not complete within the diagnostic timeout.',
  ENOENT: 'Check that the reported path, its parent and the configured launcher still exist.'
};
export function fault(code, message, fields = {}) {
  return Object.assign(new Error(message), { code, ...fields });
}
export async function at(phase, work) {
  try {
    return await work();
  } catch (e) {
    e.phase ??= phase;
    throw e;
  }
}
export function diagnostic(e) {
  const code = e.code ?? 'UPDATE_FAILED';
  return {
    code,
    error: String(e.message).slice(0, 1700),
    ...(e.phase && { phase: e.phase }),
    ...(e.syscall && { syscall: e.syscall }),
    ...(e.path && { path: e.path }),
    ...(e.dest && { destination: e.dest }),
    ...(e.replacementAccess && { replacementAccess: e.replacementAccess }),
    ...(e.file && { lock: e.file }),
    ...(e.ownerObservation && { ownerObservation: e.ownerObservation }),
    ...(e.exitCode != null && { exitCode: e.exitCode }),
    ...(hints[code] && { guidance: hints[code] }),
    ...(e.component && { component: e.component }),
    ...(e.observed && { observed: e.observed }),
    ...(e.health && { health: e.health }),
    ...(e.recovery && { recovery: e.recovery }),
    ...(e.selection && { selection: e.selection }),
    ...(e.completed && { completed: e.completed }),
    ...(e.cleanup && { cleanup: e.cleanup }),
    ...(e.recordError && { recordError: e.recordError })
  };
}
// A secondary cleanup failure must never replace a primary write/qualification failure.
export async function withCleanup(work, cleanup, phase) {
  let result, primary;
  try {
    result = await work();
  } catch (e) {
    primary = e;
    throw e;
  } finally {
    try {
      await at(phase, cleanup);
    } catch (e) {
      if (primary) (primary.cleanup ??= []).push(diagnostic(e));
      else {
        if (result?.state) e.completed = { state: result.state, version: result.version };
        throw e;
      }
    }
  }
  return result;
}
// OPEN_EXISTING with DELETE access asks Windows for the access needed to rename.
// No delete disposition, writes or exclusive sharing are requested.
const inspectReplacement = `
$ErrorActionPreference='Stop'
try {
  $share=[IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete
  $f=[IO.FileStream]::new($env:INSTALLER_DIAGNOSTIC_PATH,[IO.FileMode]::Open,[Security.AccessControl.FileSystemRights]::Delete,$share,4096,[IO.FileOptions]::None)
  $f.Dispose()
  [Console]::WriteLine('00000000')
} catch { [Console]::WriteLine(('{0:X8}' -f $_.Exception.GetBaseException().HResult)) }
`;
export async function windowsReplacementEvidence(file) {
  const root = process.env.SystemRoot;
  if (!root || !path.isAbsolute(root)) return { state: 'unavailable' };
  try {
    const shell = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const { stdout } = await promisify(execFile)(
      shell,
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', inspectReplacement],
      {
        windowsHide: true,
        timeout: 5000,
        killSignal: 'SIGKILL',
        maxBuffer: 2048,
        env: { SystemRoot: root, WINDIR: root, INSTALLER_DIAGNOSTIC_PATH: file }
      }
    );
    const hresult = stdout.trim().toUpperCase();
    const state = {
      80070020: 'sharing-violation',
      80070021: 'lock-violation',
      80070005: 'access-denied',
      '00000000': 'access-available-on-recheck'
    }[hresult];
    return { state: state ?? 'unavailable', ...(/^[0-9A-F]{8}$/.test(hresult) && { hresult }) };
  } catch {
    return { state: 'unavailable' };
  }
}

// Compare current path metadata with one open descriptor. No contents,
// path names or file IDs leave this diagnostic. Never use a pass here to
// authorize a read or a write. The original consumer must check its own file.
export async function inspectFileIdentity(file, phase, io = null) {
  const fs = io ?? await import('node:fs/promises');
  const {constants} = await import('node:fs');
  const observations = {number: [], bigint: []};
  const result = {
    state:'unverified', phase, node:process.versions.node, libuv:process.versions.uv,
    platform:process.platform, architecture:process.arch, observations,
    basis:'Read-only comparison of this file, path and open descriptor on this volume only'
  };
  const osCode = e => /^[A-Z0-9_]{2,42}$/.test(e?.code) ? e.code : 'UNKNOWN';
  let handle;
  try {
    if (!(await fs.lstat(file)).isFile()) throw fault('NOT_REGULAR','Regular file required');
    handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    for (const bigint of [false,true]) {
      let first;
      for(let i=0;i<3;i++){
        const a = await fs.stat(file,{bigint}), b = await fs.lstat(file,{bigint}), c = await handle.stat({bigint});
        if (![a,b,c].every(x=>x.isFile())) throw fault('FILE_TYPE_CHANGED','Regular file required');
        first ??= c;
        const same = k => a[k]===b[k] && b[k]===c[k] && c[k]===first[k];
        observations[bigint?'bigint':'number'].push({
          device:same('dev'), inode:same('ino'), size:same('size'),
          zeroPathDevice:a.dev===b.dev && BigInt(a.dev)===0n && BigInt(c.dev)!==0n && c.dev===first.dev
        });
      }
    }
    const rows = [...observations.number,...observations.bigint];
    result.state=rows.every(r=>r.device&&r.inode&&r.size)?'consistent':
      rows.every(r=>r.zeroPathDevice&&r.inode&&r.size)?'path-device-zero':'inconsistent';
  }catch(e){result.code=osCode(e);}
  finally{
    if(handle)try{await handle.close();}catch(e){
      result.cleanupCode=osCode(e);
      if(result.state==='consistent')result.state='unverified';
    }
  }
  if(result.state!=='consistent')result.next=fileIdentityAdvice(result);
  return result;
}
export function fileIdentityAdvice(info){
  const prefix='Node '+info.node+' (libuv '+info.libuv+', '+info.platform+' '+info.architecture+') '+info.phase+': ';
  if(info.state==='path-device-zero')
    return prefix+'path metadata reported device 0 while the open file reported a different device. Use a current patched Node LTS in a fresh process and verify this volume again. Keep the identity check enabled.';
  if(info.state==='inconsistent')
    return prefix+'file identity or size changed. Check for replacement, filesystem and mount differences, then repeat the check on a stable local file.';
  if(info.state==='consistent')
    return prefix+'a subsequent metadata comparison agreed. The failed read is still invalid.';
  return prefix+'identity could not be checked. Inspect this file, permissions, volume and mount type before retrying.';
}
