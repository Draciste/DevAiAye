import {constants} from 'node:fs';
import {access,link,lstat,mkdtemp,open,realpath,rmdir,unlink} from 'node:fs/promises';
import path from 'node:path';
import {writeAll} from './browser-exports.mjs';
import {inspectPNGChunks067} from './png-defense067.mjs';

export function captureRefusal(code,message,phase,details){
 return Object.assign(Error(message),{code,dispatch:phase==='preflight'?'not-attempted':'completed',
  effectUnknown:false,diagnostic:{kind:'capture-result',phase,output:'not-published',...details}});
}

// Serialized into the Playwright command. A closed target, timeout or unrelated
// call log containing the phrase must retain its own failure semantics.
export function missingScreenshotFrame(error){
  if(error?.name==='TimeoutError'||typeof error?.message!=='string')return false;
  const first=error.message.split(/[\n\r]/,1)[0];
  return /^(?:(?:page|locator)\.screenshot: )?Protocol error \(Page\.captureScreenshot\): Unable to capture screenshot$/.test(first);
}
export function frameUnavailable(details={}){
  const fields={};
  for(const name of ['initialVisibility','visibility'])
    if(['visible','hidden','prerender'].includes(details[name]))fields[name]=details[name];
  for(const name of ['initialFocus','hasFocus','focusTarget','focusRequestCompleted'])
    if(typeof details[name]==='boolean')fields[name]=details[name];
  return captureRefusal('CAPTURE_FRAME_UNAVAILABLE','The renderer returned no frame for this screenshot','during-capture',
    {...fields,reason:'empty-frame',afterCapture:'unverified',browserEffects:'capture-may-have-changed-scroll-or-animation',
     next:'Revalidate the same target, visibility, dialogs and renderer state. Wait for a painted frame before requesting a fresh capture.'});
}

export function checkCaptureCancellation(signal,phase){
 if(signal?.aborted)throw captureRefusal('CAPTURE_CANCELLED','Capture was cancelled before publishing the PNG',phase,
  {reason:'caller-cancelled',...(phase==='preflight'?{}:{browserEffects:'capture-may-have-changed-scroll-or-animation'})});
}

export function screenshotByteLimit(code,observed,limit){
 const measuredBytes=Number.isSafeInteger(observed)&&observed>limit?observed:undefined;
 return captureRefusal(code,'Screenshot exceeds maxBytes','after-capture',
  {measuredBytes,limit,unit:'bytes',next:'Choose a smaller capture or explicitly increase maxBytes.'});
}

// Validate the transport result through the final IEND without inflating pixels.
export function screenshotPNG(base64,{maxBytes,maxPixels,byteLimitCode='CAPTURE_BYTE_LIMIT'}){
 const invalid=reason=>captureRefusal('CAPTURE_INVALID_PNG','Screenshot provider returned an invalid or incomplete PNG','after-capture',
  {reason,next:'Check the capture provider and request a fresh capture.'});
 if(typeof base64!=='string')throw invalid('missing-image-data');
 const bytes=Buffer.from(base64,'base64');
 if(bytes.length>maxBytes)throw screenshotByteLimit(byteLimitCode,bytes.length,maxBytes);
 try{
  const {width,height}=inspectPNGChunks067(bytes,{maxBytes,maxPixels,checkCRC:true});
  return {bytes,width,height};
 }catch(error){
  if(error.code!=='PNG_PREFLIGHT_REJECTED')throw error;
  const {reason,width,height}=error.diagnostic;
  if(reason==='dimensions-exceed-maxPixels'&&width>0&&height>0&&width*height>maxPixels)
   throw captureRefusal('CAPTURE_PIXEL_LIMIT','Captured PNG dimensions exceed maxPixels','after-capture',
    {width,height,limit:maxPixels,unit:'pixels',next:'Choose a smaller capture or CSS scale, or explicitly increase maxPixels.'});
  throw invalid(reason);
 }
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
export async function publishScreenshot({destination,parent,directory,identity},bytes,{signal,checkSource}={}){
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
  checkCaptureCancellation(signal,phase);
  checkSource?.();
  await checkDirectory();
  checkSource?.();
  // Keep the final cancellation check and the exclusive link submission together.
  checkCaptureCancellation(signal,phase);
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
