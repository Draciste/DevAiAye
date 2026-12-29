import {open,lstat,readlink,realpath} from 'node:fs/promises';
import {inspectFileIdentity} from './update/diagnostics.mjs';
import {constants} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';

const invalidFile=(reason,message)=>Object.assign(Error(message),{code:'LOCAL_INPUT_REJECTED',reason});
const sameFile=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
const validLocalPath=file=>typeof file==='string'&&file.length>0&&!file.includes('\0')&&
 !(process.platform==='win32'&&/^[\\/]{2}/.test(file));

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

async function regularDirectories(path,allowMissing=false){
 for(let parent=path;parent!==dirname(parent);parent=dirname(parent)){
  let directory;
  try{directory=await lstat(parent);}
  catch(e){if(allowMissing&&e.code==='ENOENT')continue;throw e;}
  if(!directory.isDirectory()||directory.isSymbolicLink())throw invalidFile('linked-input-directory','Resolve symbolic links or junctions in the trusted input path before reading');
 }
}

// A guard must be readable through the same safe path after it is created.
export async function assertLocalDirectoryRoute(directory){
 if(!validLocalPath(directory))throw invalidFile('invalid-file-path','A local directory is required');
 await regularDirectories(await localPath(directory),true);
}

async function regularPath(path){
 const target=await lstat(path);
 if(!target.isFile()||target.isSymbolicLink())throw invalidFile('regular-file-required','A regular local input file without symbolic links is required');
 await regularDirectories(dirname(path));
 return target;
}

// Resolve only the caller-selected parent. Writers still open the leaf exclusively.
export async function readableLocalOutputPath(file){
 const invalid=()=>Object.assign(Error('A fresh local output file in a readable directory is required'),
  {code:'LOCAL_OUTPUT_REJECTED',dispatch:'not-attempted',effectUnknown:false});
 if(!validLocalPath(file)||file.endsWith('/')||process.platform==='win32'&&file.endsWith('\\')||
    ['','.','..'].includes(basename(file)))throw invalid();
 const path=resolve(file),parent=await realpath(dirname(path));
 const output=join(parent,basename(path));
 if(!validLocalPath(output))throw invalid();
 await regularDirectories(parent);
 return output;
}

async function changed(file,phase,message){
 const error=invalidFile('file-changed',message);
 error.fileIdentity=await inspectFileIdentity(file,phase);
 return error;
}
async function closePreserving(h,primary){
 try{await h.close();}catch(e){
  if(!primary)throw e;
  primary.closeCode=/^E[A-Z0-9_]{1,39}$/.test(e?.code)?e.code:'UNKNOWN';
 }
}
export async function openLocalRegularFile(file,limit){
 if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid local file limit');
 if(!validLocalPath(file))
  throw invalidFile('invalid-file-path','A local input path is required');
 const path=await localPath(file),target=await regularPath(path);
 if(target.size>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
 const h=await open(path,constants.O_RDONLY|(constants.O_NONBLOCK??0)|(constants.O_NOFOLLOW??0));
 try{
  const before=await h.stat();
  if(!before.isFile()||!sameFile(before,target)||!sameFile(before,await regularPath(path)))
   throw await changed(path,'input-before-read','Input file identity changed before read');
  if(before.size>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
  return {handle:h,stat:before};
 }catch(error){await closePreserving(h,error);throw error;}
}

export function sameLocalFileVersion(before,after){
 return after.isFile()&&sameFile(before,after)&&before.size===after.size&&
  before.mtimeMs===after.mtimeMs&&before.ctimeMs===after.ctimeMs;
}

export async function readLocalRegularFile(file,limit){
 const {handle,stat}=await openLocalRegularFile(file,limit);
 let primary;
 try{
  const buffer=Buffer.allocUnsafe(stat.size+1);
  let used=0;
  while(used<buffer.length){
   const {bytesRead}=await handle.read(buffer,used,buffer.length-used,used);
   if(!bytesRead)break;
   used+=bytesRead;
  }
  const after=await handle.stat();
  if(used>limit)throw invalidFile('bytes-budget','File exceeds byte limit');
  if(used!==stat.size||!sameLocalFileVersion(stat,after)||
     !sameLocalFileVersion(stat,await regularPath(await localPath(file))))
   throw await changed(await localPath(file),'input-after-read','File changed while reading');
  return buffer.subarray(0,used);
 }catch(e){primary=e;throw e;}finally{await closePreserving(handle,primary);}
}

export async function readBounded061(file,limit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>134217728)throw Error('Invalid local file limit');
 return readLocalRegularFile(file,limit);
}
