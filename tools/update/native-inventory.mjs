import path from 'node:path';
import { access, realpath } from 'node:fs/promises';
import { remoteJson, request } from './core.mjs';

const mediaAPI = 'https://api.github.com/repos/FFmpeg-Builds/FFmpeg-Builds/releases?per_page=5';
const macMedia = 'https://ffmpeg.martin-riedl.de';
const targets = {
  'win32-x64': 'win64',
  'win32-arm64': 'winarm64',
  'linux-x64': 'linux64',
  'linux-arm64': 'linuxarm64'
};

function versionOrder(a, b) {
  const x = a.split('.').map(Number),
    y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const difference = (x[i] ?? 0) - (y[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

// A changed archive name or build timestamp alone does not establish a newer upstream binary.
export function compareMedia(platform, pin, releases) {
  const url = new URL(pin);
  if (platform.startsWith('darwin-')) {
    const [, arch, stamp, series] =
      url.pathname.match(/^\/download\/macos\/(amd64|arm64)\/(\d{10})_(\d+(?:\.\d+){1,2})\/ffmpeg\.zip$/) ??
      [];
    const expectedArch = { 'darwin-arm64': 'arm64', 'darwin-x64': 'amd64' }[platform];
    if (!series || arch !== expectedArch || url.origin !== macMedia)
      throw Error('Unknown macOS FFmpeg build source');
    const builds = new Map();
    for (const [, target, timestamp, version, tool] of releases.matchAll(
      /href=["']\/download\/macos\/(amd64|arm64)\/(\d{10})_(\d+(?:\.\d+){1,2})\/(ffmpeg|ffprobe)\.zip["']/g
    )) {
      if (target !== arch) continue;
      const key = timestamp + '_' + version;
      if (!builds.has(key)) builds.set(key, { timestamp, version, tools: new Set() });
      builds.get(key).tools.add(tool);
    }
    const newest = [...builds.values()]
      .filter((b) => b.tools.size === 2)
      .sort((a, b) => versionOrder(b.version, a.version) || Number(b.timestamp) - Number(a.timestamp))[0];
    if (!newest) throw Error('No matching stable macOS FFmpeg/ffprobe pair was listed');
    const changed = versionOrder(newest.version, series);
    return {
      latest: newest.timestamp + '_' + newest.version,
      installedBuild: stamp + '_' + series,
      newer: changed > 0 || (changed === 0 && newest.timestamp > stamp),
      upstream: macMedia
    };
  }
  const target = targets[platform];
  const pinned = url.pathname.match(/\/(autobuild-\d{4}-\d\d-\d\d-\d\d-\d\d)\/(ffmpeg-n[^/]+)$/);
  if (
    !target ||
    !pinned ||
    url.origin !== 'https://github.com' ||
    !url.pathname.startsWith('/FFmpeg-Builds/FFmpeg-Builds/releases/download/')
  )
    throw Error('Unknown platform FFmpeg build source');
  const extension = platform.startsWith('win32') ? '.zip' : '.tar.xz';
  function parse(name) {
    if (!name.endsWith(extension)) return null;
    const sections = name.slice(0, -extension.length).split('-' + target + '-gpl-');
    if (sections.length !== 2 || !/^ffmpeg-n\d/.test(sections[0]) || !/^\d+(?:\.\d+){1,2}$/.test(sections[1]))
      return null;
    return { name, series: sections[1] };
  }
  const installed = parse(pinned[2]);
  if (!installed) throw Error('The pinned FFmpeg build has an unrecognized ABI');
  for (const r of [...releases]
    .filter((r) => !r.draft && /^autobuild-\d{4}-\d\d-\d\d-\d\d-\d\d$/.test(r.tag_name))
    .sort((a, b) => b.tag_name.localeCompare(a.tag_name))) {
    const best = r.assets
      .filter((a) => a.state === 'uploaded')
      .map((a) => parse(a.name))
      .filter(Boolean)
      .sort((a, b) => versionOrder(b.series, a.series))[0];
    if (!best) continue;
    const newer =
      r.tag_name >= pinned[1] &&
      best.name !== installed.name &&
      versionOrder(best.series, installed.series) >= 0;
    return {
      latest: best.name,
      installedBuild: installed.name,
      upstream: 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/tag/' + r.tag_name,
      newer
    };
  }
  throw Error('No compatible stable FFmpeg build was listed for ' + target);
}

export async function mediaUpstream(platform, build) {
  const feed = platform.startsWith('darwin-')
    ? (await request(macMedia, { limit: 512 * 1024 })).bytes.toString('utf8')
    : await remoteJson(mediaAPI, { limit: 4 * 1024 * 1024 });
  return compareMedia(platform, build.archives[0].url, feed);
}

const standardChrome = () => {
  if (process.platform === 'win32')
    return [
      process.env.ProgramW6432,
      process.env.ProgramFiles,
      process.env['ProgramFiles(x86)'],
      process.env.LOCALAPPDATA
    ]
      .filter((p) => p && path.isAbsolute(p))
      .map((p) => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  if (process.platform === 'darwin') return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return ['/opt/google/chrome/google-chrome', '/usr/bin/google-chrome-stable'];
};
export async function chromeVersion(output, available) {
  const selected = process.env.DEVAIAYE_UPDATE_CHROME;
  const row = {
    name: 'Google Chrome and built-in DevTools',
    owner: 'selected browser channel',
    required: true,
    installed: null,
    latest: null
  };
  if (selected && !path.isAbsolute(selected))
    return { ...row, diagnostic: 'DEVAIAYE_UPDATE_CHROME needs an absolute browser path.' };
  for (const exe of selected ? [selected] : standardChrome()) {
    try {
      await access(exe);
      row.source = await realpath(exe);
      break;
    } catch {
      /* try another standard location */
    }
  }
  if (!row.source)
    return { ...row, presence: selected ? 'selected executable unavailable' : 'host-managed / unknown' };
  try {
    let banner;
    if (process.platform === 'win32') {
      const windir = process.env.SystemRoot;
      if (!windir || !path.isAbsolute(windir)) throw Error('Windows system directory unavailable');
      const ps = path.join(windir, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
      banner = await output(
        ps,
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '[Diagnostics.FileVersionInfo]::GetVersionInfo($env:DEVAIAYE_PROBE_FILE).ProductVersion'
        ],
        { DEVAIAYE_PROBE_FILE: row.source }
      );
    } else banner = await output(row.source, ['--version']);
    row.installed = banner.match(/\b(\d+\.\d+\.\d+\.\d+)\b/)?.[1] ?? null;
    if (!row.installed) throw Error('Browser did not report a four-part version');
    row.presence = 'installed';
    const channel = process.env.DEVAIAYE_UPDATE_CHROME_CHANNEL || (selected ? null : 'stable');
    row.channel = channel;
    if (!channel) {
      row.availability = 'Set DEVAIAYE_UPDATE_CHROME_CHANNEL for this explicitly selected browser.';
      return row;
    }
    if (!['stable', 'beta', 'dev', 'canary'].includes(channel)) throw Error('Unknown Chrome channel');
    const code = {
      win32: process.arch === 'arm64' ? 'win_arm64' : process.arch === 'x64' ? 'win64' : 'win',
      darwin: process.arch === 'arm64' ? 'mac_arm64' : 'mac',
      linux: 'linux'
    }[process.platform];
    if (!code || (process.platform === 'linux' && process.arch !== 'x64'))
      throw Error('No matching Google Chrome version feed for this platform');
    row.upstream =
      'https://versionhistory.googleapis.com/v1/chrome/platforms/' +
      code +
      '/channels/' +
      channel +
      '/versions?pageSize=1';
    const observation = available ? await available(row.upstream, data => data.versions?.[0]?.version, value => /^\d+\.\d+\.\d+\.\d+$/.test(value ?? ''))
      : {latest: (await remoteJson(row.upstream)).versions?.[0]?.version};
    if (observation.diagnostic) return Object.assign(row, observation);
    const latest = observation.latest;
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(latest))
      throw Error('Chrome version history did not return this channel');
    Object.assign(row, observation);
    row.newer = versionOrder(latest, row.installed) > 0;
    row.availability = 'Upstream channel version; a staged rollout may reach this installation later.';
  } catch (e) {
    row.diagnostic = e.message;
  }
  return row;
}
