import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const mediaRoot = fileURLToPath(new URL('../runtime/', import.meta.url));
export const mediaPlatform = `${process.platform}-${process.arch}`;
export const mediaToolNames = ['ffmpeg', 'ffprobe'];
export const mediaFileName = name => name + (process.platform === 'win32' ? '.exe' : '');

const decemberBuild = {tag:'autobuild-2026-12-25-12-42', name:'ffmpeg-n9.1-60-g6e8d120833', series:'9.1'};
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

export const mediaBuild = {
  'win32-x64': btbn('win64', 'zip', 'dfd6b08aa009a7d467909773db285e85d7574734591012a2e6d1356c3dabf29e'),
  'win32-arm64': btbn('winarm64', 'zip', '302579ba574c5a6b1fe8aa88df4a981d1040b0543f4f30758c34ac5020a53453'),
  'linux-x64': btbn('linux64', 'tar.xz', 'b75c5db7d7af78463d7cf2ef577006f4b63c537eab4ce92a0404e26e87445a41'),
  'linux-arm64': btbn('linuxarm64', 'tar.xz', '39197f9bbf2170a367d9e244e1ec48504e211a700797fe04578b4e01b58309f5'),
  'darwin-x64': riedl('amd64', '1795212433_9.1', '35b3d82cccc2c1d644d49d15f5e57eb913a08ef68f798042c90eecec62c51f1e', '41ca7b7cba7992e33f1da3f1bf54db8ec103a4d387b1bfac3162062e8b1074ad'),
  'darwin-arm64': riedl('arm64', '1795207104_9.1', '1f66e9a690a7f1c9e60b012379f8869c11818d1797f45b21dbb2f2564ba61ae1', '6ef2df5f575042923a28537ab37adf936f28bf3e7b85de23a1447ed447ec1dbd')
}[mediaPlatform];

export function installedMediaDirectory(runtime = mediaRoot) {
  if (!mediaBuild) return null;
  const buildId = mediaBuild.archives.map(archive => archive.sha256.slice(0, 16)).join('-');
  return path.join(runtime, 'toolchains', `ffmpeg-${mediaPlatform}-${buildId}`);
}

export async function resolveMediaTool(given, name, runtime = mediaRoot) {
  let file = given;
  if (!file) {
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
