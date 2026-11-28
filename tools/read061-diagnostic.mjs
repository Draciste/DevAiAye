import {open,lstat,readlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {dirname,resolve} from 'node:path';

const invalidFile=(reason,message)=>Object.assign(Error(message),{code:'LOCAL_INPUT_REJECTED',reason});
const sameFile=(a,b)=>a.dev===b.dev&&a.ino===b.ino;

async function localPath(file){
 const path=resolve(file);
 // macOS exposes its own /private directories through fixed root-level aliases.
 // Do not apply this exception to links within an artifact tree.
 const match=process.platform==='darwin'&&/^\/(var|tmp|etc)(?:\/|$)/.exec(path);
 if(match){
  const alias='/'+match[1],canonical='/private'+alias;
  const target=await readlink(alias).catch(error=>{if(error.code!=='EINVAL')throw error;return null;});
  if(target==='private'+alias||target===canonical)return '/private'+path;
 }
 return path;
}

async function regularPath(path){
 const target=await lstat(path);
 if(!target.isFile()||target.isSymbolicLink())throw invalidFile('regular-file-required','A regular local input file without symbolic links is required');
 for(let parent=dirname(path);parent!==dirname(parent);parent=dirname(parent)){
  const directory=await lstat(parent);
  if(!directory.isDirectory()||directory.isSymbolicLink())throw invalidFile('linked-input-directory','Resolve symbolic links or junctions in the trusted input path before reading');
 }
 return target;
}

export async function readBounded061(file,limit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>134217728)throw Error('Invalid local file limit');
 if(typeof file!=='string'||!file||file.includes('\0')||process.platform==='win32'&&/^[\\/]{2}/.test(file))
  throw invalidFile('invalid-file-path','A local input path is required');
 const path=await localPath(file),target=await regularPath(path);
 if(target.size>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
 const h=await open(path,constants.O_RDONLY|(constants.O_NONBLOCK??0)|(constants.O_NOFOLLOW??0));
 try{
  const before=await h.stat();
  if(!before.isFile()||!sameFile(before,target)||!sameFile(before,await regularPath(path)))
   throw invalidFile('file-changed','Input file identity changed before read');
  if(before.size>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
  const buffer=Buffer.allocUnsafe(before.size+1);
  let used=0;
  while(used<buffer.length){
   const {bytesRead}=await h.read(buffer,used,buffer.length-used,used);
   if(!bytesRead)break;
   used+=bytesRead;
  }
  const after=await h.stat();
  if(used>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
  if(used!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)
   throw invalidFile('file-changed','File changed while reading');
  return buffer.subarray(0,used);
 }finally{await h.close();}
}
