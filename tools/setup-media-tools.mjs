import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { chmod, lstat, mkdir, mkdtemp, realpath, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { loadLighthouse064 } from './lighthouse-plan064.mjs';
import { installedMediaDirectory, mediaBuild, mediaFileName, mediaRoot, mediaToolNames, resolveMediaTool } from './media-toolchain.mjs';
import { createAtomicReplacer } from './atomic-replace.mjs';
import { openNodeAsset } from './asset-transfer.mjs';

const exec = promisify(execFile);
const processOptions = { windowsHide: true, timeout: 10_000, maxBuffer: 64 * 1024 };
const maxArchiveBytes = 256 * 1024 * 1024;

async function download({ url, sha256 }, output) {
  const origin = new URL(url).origin;
  const allowedOrigins = origin === 'https://github.com'
    ? [origin, 'https://release-assets.githubusercontent.com']
    : ['https://ffmpeg.martin-riedl.de'];
  const response = await openNodeAsset(url, { allowedOrigins, timeoutMs: 300_000 });
  const hash = createHash('sha256');
  let bytes = 0;
  const verify = new Transform({ transform(chunk, encoding, done) {
    bytes += chunk.length;
    if (bytes > maxArchiveBytes) return done(new Error('Media archive exceeds the download limit'));
    hash.update(chunk);
    done(null, chunk);
  } });
  try {
    if (response.status !== 200) throw new Error(`Media archive download failed (HTTP ${response.status}): ${url}`);
    await pipeline(response.body, verify, createWriteStream(output, { flags: 'wx' }));
  } finally {
    await response.close();
  }
  if (hash.digest('hex') !== sha256) throw new Error(`SHA-256 mismatch for ${url}`);
}

async function checkTool(name, executable) {
  if (!(await lstat(executable)).isFile()) throw new Error(`${name} must be a local regular executable`);
  const { stdout } = await exec(executable, ['-version'], processOptions);
  const firstLine = stdout.split(/\r?\n/, 1)[0];
  if (!firstLine.startsWith(`${name} version `)) throw new Error(`Unexpected version output from ${name}`);
  const { stdout: protocols } = await exec(executable, ['-protocols'], processOptions);
  if (!/^\s*fd\s*$/m.test(protocols.split('Output:', 1)[0])) throw new Error(`${name} lacks the required fd input protocol`);
  return firstLine;
}

async function checkPair(directory) {
  // Both probes must finish before cleanup can remove a staged executable.
  const checks = await Promise.allSettled(mediaToolNames.map(name => checkTool(name, path.join(directory, mediaFileName(name)))));
  const failed = checks.find(result => result.status === 'rejected');
  if (failed) throw failed.reason;
  return checks.map(result => result.value);
}

async function installPair(destination) {
  const toolchains = path.dirname(destination);
  await mkdir(toolchains, { recursive: true });
  if (!(await lstat(toolchains)).isDirectory() || path.dirname(await realpath(toolchains)) !== await realpath(mediaRoot)) {
    throw new Error('runtime/toolchains must be a directory inside the local DevAiAye runtime');
  }
  try {
    if (!(await lstat(destination)).isDirectory()) throw new Error('Media toolchain destination must be a local directory');
    return await checkPair(destination);
  } catch (error) {
    if (error.code !== 'ENOENT' || error.path !== destination) throw error;
  }

  const staging = await mkdtemp(path.join(toolchains, '.ffmpeg-setup-'));
  const payload = path.join(staging, 'pair');
  try {
    await mkdir(payload);
    const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
    for (const archive of mediaBuild.archives) {
      const file = path.join(staging, path.basename(new URL(archive.url).pathname));
      const members = archive.tools.map(name => path.posix.join(mediaBuild.folder, mediaFileName(name)));
      console.log(`Downloading ${path.basename(file)}`);
      await download(archive, file);
      await exec(tar, ['-xf', file, '-C', staging, '--', ...members], { ...processOptions, timeout: 120_000 });
      for (const member of members) {
        const extracted = path.join(staging, member);
        if (!(await lstat(extracted)).isFile()) throw new Error(`Unexpected archive member: ${member}`);
        const output = path.join(payload, path.basename(member));
        await rename(extracted, output);
        if (process.platform !== 'win32') await chmod(output, 0o755);
      }
    }
    await checkPair(payload);
    // Antivirus or the loader can retain a validated executable briefly on Windows.
    const publish = createAtomicReplacer({ retryDelays: [50, 100, 200, 400, 800, 1000, 1500, 2000] });
    try {
      await publish(payload, destination);
    } catch (error) {
      // Another setup may have completed the same install while we downloaded it.
      if (!(await lstat(destination).catch(() => null))?.isDirectory()) throw error;
      return await checkPair(destination);
    }
    return await checkPair(destination);
  } finally {
    if (path.dirname(await realpath(staging)) === await realpath(toolchains)) await rm(staging, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
  }
}

try {
  const { version } = await loadLighthouse064();
  console.log(`Lighthouse ${version}`);
  const destination = installedMediaDirectory();
  const installedVersions = destination ? await installPair(destination) : [];
  const effectivePaths = await Promise.all(mediaToolNames.map(name => resolveMediaTool(undefined, name)));
  const versions = await Promise.all(mediaToolNames.map((name, index) => {
    const installed = destination && path.join(destination, mediaFileName(name));
    return effectivePaths[index] === installed ? installedVersions[index] : checkTool(name, effectivePaths[index]);
  }));
  console.log(versions.join('\n'));
} catch (error) {
  console.error(`DevAiAye setup did not complete: ${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}`);
  process.exitCode = 1;
}
