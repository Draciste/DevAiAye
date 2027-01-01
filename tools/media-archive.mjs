// Local preflight for the platform archiver. Each constant is a one-file
// archive of probe/data.txt containing the UTF-8 line below. Generated with
// Python zipfile (DEFLATE) and tarfile (USTAR) + lzma (XZ, preset 1).
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {lstat, readFile, writeFile, mkdtemp, rm} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';

const contents='DevAiAye archive format probe\n';
const samples = new Map([
  ['zip','UEsDBBQAAAAIAAAAIQBSSL6SIAAAAB4AAAAOAAAAcHJvYmUvZGF0YS50eHRzSS1zzHSsTFVILErOyCxLVUjLL8pNLFEoKMpPSuUCAFBLAQIUABQAAAAIAAAAIQBSSL6SIAAAAB4AAAAOAAAAAAAAAAAAAACAAQAAAABwcm9iZS9kYXRhLnR4dFBLBQYAAAAAAQABADwAAABMAAAAAAA='],
  ['tar.xz','/Td6WFoAAATm1rRGAgAhARAAAACocI6G4Cf/AH9dADgciiGV2I9z76L+BKIYEccaFCIgGRX5kxx5prePT/XH+W0HV4/Om5sWcdPexMHmtRxW7j5PugVI5p5EcvHTexM01amgsKSzG3TUjS+0u66LHxRRIv35VIm5MBVNghr1aucjbuTCKxMq8IIUz7cncN89gnw1YP9YL5Ts5z0osqAAAMuxRIcBzpmdAAGbAYBQAABmg3EIscRn+wIAAAAABFla']
]);
const exec=promisify(execFile);

export async function extractMediaArchive(tar,file,directory,members,timeout=120000) {
  // Windows tar can lose characters outside the active code page in argv.
  // Set the Unicode working directory through the OS and pass the pinned leaf
  // only. Never substitute a namesake from a different staging directory.
  const cwd=resolve(directory), leaf=basename(file);
  if(dirname(resolve(file))!==cwd || !/^[a-zA-Z0-9][a-zA-Z0-9._+-]*$/.test(leaf))
    throw Object.assign(Error('Expected the release archive inside its staging directory.'),
      {code:'MEDIA_ARCHIVE_LOCATION'});
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name])=>!/^(?:TAR_OPTIONS|XZ_DEFAULTS|XZ_OPT|TAPE|TAR_READER_OPTIONS|TAR_WRITER_OPTIONS)$/i.test(name)));
  return exec(tar,['-xf',leaf,'--',...members],{
    cwd,windowsHide:true,timeout,maxBuffer:64*1024,env
  });
}

export async function checkMediaArchives(tar,staging,archives,extract=extractMediaArchive) {
  const formats=new Set(archives.map(a=>{
    const pathname=new URL(a.url).pathname;
    const type=[...samples.keys()].find(format=>pathname.endsWith('.'+format));
    if(!type) throw Error('Unsupported media archive format');
    return type;
  }));
  if(!formats.size) throw Error('Missing media archive');
  for(const type of formats) {
    const dir=await mkdtemp(join(staging,'check-'));
    try {
      const file=join(dir,'sample.'+type);
      await writeFile(file,Buffer.from(samples.get(type),'base64'),{flag:'wx'});
      await extract(tar,file,dir,['probe/data.txt'],10000);
      const target=join(dir,'probe','data.txt');
      const info=await lstat(target);
      if(!(await lstat(join(dir,'probe'))).isDirectory() || !info.isFile() || info.nlink!==1 ||
          info.size!==Buffer.byteLength(contents) || await readFile(target,'utf8')!==contents)
        throw Error('Archive check returned unexpected content');
    } catch (cause) {
      throw Object.assign(Error('System tar could not unpack the '+type+' sample in the setup directory. Check write permissions and '+
        (type==='tar.xz'?'tar and XZ support':'a tar build with ZIP support')+' before retrying.',{cause}),
        {code:'MEDIA_ARCHIVE_UNAVAILABLE',format:type});
    } finally { await rm(dir,{recursive:true,force:true,maxRetries:3}); }
  }
  return [...formats];
}
