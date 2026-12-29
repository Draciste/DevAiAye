import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import {readOperatorPair} from './media-integrity.mjs';
import { fileURLToPath } from 'node:url';

export const mediaRoot = fileURLToPath(new URL('../runtime/', import.meta.url));
export const mediaPlatform = `${process.platform}-${process.arch}`;
export const mediaToolNames = ['ffmpeg', 'ffprobe'];
export const mediaFileName = name => name + (process.platform === 'win32' ? '.exe' : '');

const decemberBuild = {tag:'autobuild-2026-12-28-13-27', name:'ffmpeg-n9.1-68-g08fe207199', series:'9.1'};
function btbn(target, extension, sha256, build = decemberBuild) {
  const folder = `${build.name}-${target}-gpl-${build.series}`;
  return {
    folder: `${folder}/bin`,
    archives: [{ url: `https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/${build.tag}/${folder}.${extension}`, sha256, tools: mediaToolNames }]
  };
}

function riedl(target, build, ffmpeg, ffprobe) {
  const url = `https://ffmpeg.martin-riedl.de/download/macos/${target}/${build}/`;
  return {
    folder: '',
    archives: Object.entries({ ffmpeg, ffprobe }).map(([tool, sha256]) => ({ url: `${url}${tool}.zip`, sha256, tools: [tool] }))
  };
}

export const mediaBuilds = {
  'win32-x64': btbn('win64', 'zip', '25ca4092cc4f22318d67807a6ee406b891ff7dc76395c8d2842e072c32a70b2c'),
  'win32-arm64': btbn('winarm64', 'zip', 'f7744a5b103b27fe4c8719161b875d2acdf5a5b52131e23a1ce9151e5a6ce7e7'),
  'linux-x64': btbn('linux64', 'tar.xz', '798320a67ae8148d4e77a72fffff4382fd71bc396a40f0407735ff4995157a01'),
  'linux-arm64': btbn('linuxarm64', 'tar.xz', 'c2a107bc43acb02bc1d08a2073b5e14666b1e7eaa4687ced3c0d85ac7c66b6a7'),
  'darwin-x64': riedl('amd64', '1795212433_9.1', '35b3d82cccc2c1d644d49d15f5e57eb913a08ef68f798042c90eecec62c51f1e', '41ca7b7cba7992e33f1da3f1bf54db8ec103a4d387b1bfac3162062e8b1074ad'),
  'darwin-arm64': riedl('arm64', '1795207104_9.1', '1f66e9a690a7f1c9e60b012379f8869c11818d1797f45b21dbb2f2564ba61ae1', '6ef2df5f575042923a28537ab37adf936f28bf3e7b85de23a1447ed447ec1dbd')
};
export const mediaBuild=mediaBuilds[mediaPlatform];

export function installedMediaDirectory(runtime = mediaRoot) {
  if (!mediaBuild) return null;
  const buildId = mediaBuild.archives.map(archive => archive.sha256.slice(0, 16)).join('-');
  return path.join(runtime, 'toolchains', `ffmpeg-${mediaPlatform}-${buildId}`);
}

export async function configuredMediaPair({deadline}={}){
  const file=process.env.DEVAIAYE_MEDIA_PAIR;
  if(!file||file==='managed')return null;
  return readOperatorPair(file,{deadline});
}
export async function resolveMediaTool(given, name, runtime = mediaRoot, options={}) {
  if(!mediaToolNames.includes(name))throw Error('Unknown media component');
  let file = given;
  if(!file && process.env.DEVAIAYE_MEDIA_PAIR && process.env.DEVAIAYE_MEDIA_PAIR!=='managed'){
    const selected=options.pair??await configuredMediaPair(options);
    if(!selected)throw Error('Configured media pair not observed');
    file=selected.tools[name].target;
  }
  if (!file && process.env.DEVAIAYE_MEDIA_PAIR!=='managed') {
    try {
      const config = JSON.parse((await readFile(path.join(runtime, 'media-tools.local.json'), 'utf8')).replace(/^\uFEFF/, ''));
      const legacyPlatform = mediaPlatform.replace(/^win32-/, 'windows-');
      if (config.platform === legacyPlatform) file = config[name];
    } catch { /* Config is a machine-local override. */ }
  }
  if (!file) {
    const directory = installedMediaDirectory(runtime);
    if (directory) file = path.join(directory, mediaFileName(name));
  }
  if (typeof file === 'string' && path.isAbsolute(file) && (await lstat(file).catch(() => null))?.isFile()) return file;
  throw Object.assign(new Error(`Local ${name} unavailable. Run npm run setup or specify an absolute path to a compatible executable.`), { code: 'MEDIA_TOOL_UNAVAILABLE' });
}
