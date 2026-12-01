import {constants} from 'node:fs';
import {access,link,lstat,mkdtemp,open,realpath,rmdir,unlink} from 'node:fs/promises';
import path from 'node:path';
import {writeAll} from './browser-exports.mjs';

export function captureRefusal(code,message,phase,details){
 return Object.assign(Error(message),{code,dispatch:phase==='preflight'?'not-attempted':'completed',
  effectUnknown:false,diagnostic:{kind:'capture-result',phase,output:'not-published',...details}});
}

const sameFile=(a,b)=>a.dev===b.dev&&a.ino===b.ino;
const outputRefusal=(message,phase,reason,next='Choose a fresh file in an existing writable directory.')=>
 captureRefusal('CAPTURE_OUTPUT_UNAVAILABLE',message,phase,{reason,next});

export async function preflightScreenshotOutput(output){
 if(typeof output!=='string'||!output||output.includes('\0'))
  throw captureRefusal('CAPTURE_INVALID_ARGUMENT','Output path is invalid','preflight',{field:'output'});
 const destination=path.resolve(output),parent=path.dirname(destination);
 let directory,identity;
 try{
  directory=await realpath(parent);
  identity=await lstat(directory,{bigint:true});
  if(!identity.isDirectory())throw outputRefusal('Screenshot output requires a directory','preflight','parent-not-directory');
  await access(directory,constants.W_OK|constants.X_OK);
 }catch(error){
  if(error.code==='CAPTURE_OUTPUT_UNAVAILABLE')throw error;
  const reason=error.code==='ENOENT'?'parent-missing':error.code==='ENOTDIR'?'parent-not-directory':'parent-unavailable';
  throw outputRefusal('Screenshot output directory is unavailable','preflight',reason);
 }
 try{await lstat(destination);}
 catch(error){
  if(error.code==='ENOENT')return {destination,parent,directory,identity};
  throw outputRefusal('Could not inspect screenshot destination','preflight','destination-unavailable');
 }
 throw outputRefusal('Screenshot destination already exists','preflight','destination-exists');
}

// Stage on the destination filesystem, then create the final name exclusively.
export async function publishScreenshot({destination,parent,directory,identity},bytes,check){
 const phase='before-publication';
 const checkDirectory=async()=>{
  const current=await realpath(parent).catch(()=>null);
  const info=current===directory?await lstat(directory,{bigint:true}).catch(()=>null):null;
  if(!info?.isDirectory()||!sameFile(info,identity))
   throw outputRefusal('Screenshot destination directory changed',phase,'destination-changed');
 };
 const publicationError=error=>outputRefusal('Could not publish the complete screenshot at a new path',phase,
  error.code==='EEXIST'?'destination-exists':'publication-unavailable',
  'Choose a fresh path in a writable directory on a filesystem supporting hard links.');
 await checkDirectory();
 let temp;
 try{temp=await mkdtemp(path.join(directory,'.devaiaye-capture-'));}
 catch(error){await checkDirectory();throw publicationError(error);}
 const source=path.join(temp,'capture.png');
 let cleanup='removed';
 try{
  let expected;
  try{
   const file=await open(source,'wx',0o600);
   try{await writeAll(file,bytes);expected=await file.stat({bigint:true});}finally{await file.close();}
  }catch(error){await checkDirectory();throw publicationError(error);}
  await check?.();
  await checkDirectory();
  await check?.();
  try{await link(source,destination);}
  catch(error){await checkDirectory();throw publicationError(error);}
  const actual=await lstat(destination,{bigint:true}).catch(()=>null);
  if(!actual?.isFile()||!sameFile(actual,expected)||actual.size!==BigInt(bytes.length))
   throw Object.assign(Error('Screenshot destination changed after publication'),{code:'CAPTURE_OUTPUT_CHANGED',effectUnknown:true});
 }finally{
  try{await unlink(source);}catch(error){if(error.code!=='ENOENT')cleanup='unconfirmed';}
  try{await rmdir(temp);}catch{cleanup='unconfirmed';}
 }
 return {output:destination,...(cleanup!=='removed'?{stagingCleanup:cleanup}:{})};
}
