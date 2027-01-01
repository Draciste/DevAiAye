import {mediaRoute,portableConfig,portableVersion,portableInspection,transformPortable,nativeComparison} from './media-portable-access.mjs';
import {parseJSON066} from './data-boundary066.mjs';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {open,lstat,mkdtemp,link,unlink,rmdir,writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {parseMediaBuild} from './media-integrity.mjs';
import {configuredMediaPair,resolveMediaTool as executable} from './media-toolchain.mjs';
const exec=promisify(execFile);
const gib=1024**3,maxMediaBytes=64*gib;
const validBytes=n=>Number.isSafeInteger(n)&&n>=1&&n<=maxMediaBytes;
const timeoutError=()=>Object.assign(Error('Media operation deadline expired'),{code:'MEDIA_TOOL_TIMEOUT',killed:true});
function mediaDeadline(timeoutMs){
 const end=performance.now()+timeoutMs;
 const remaining=()=>{const ms=Math.floor(end-performance.now());if(ms<1)throw timeoutError();return ms;};
 return {remaining};
}
async function toolVersion(tool,deadline){
 deadline.remaining();
 try{
  const r=await exec(tool,['-version'],{windowsHide:true,timeout:Math.min(3000,deadline.remaining()),killSignal:'SIGKILL',maxBuffer:16384,encoding:'utf8'});
  const lines=String(r.stdout).split(/\r?\n/),line=lines.find(x=>/^\s*configuration:/.test(x))?.trim()??'';
  const version=lines[0]?.slice(0,512)||null;
  if(version){
   const result={state:'observed',version,configuration:line.slice(0,2048)||null,observedAt:new Date().toISOString(),source:'local executable -version; observed for this call',truncated:lines[0].length>512||line.length>2048};
   return result;
  }
 }catch{}
 return {state:'unavailable',reason:'Version output missing or version command exceeded its budget.'};
}

function checkSelectedBuild(version,selection,name){
 if(!selection)return;
 try{parseMediaBuild(name,version?.version,selection.build);}
 catch(error){
  throw Object.assign(Error('Selected binary build differs from the qualification.'),{
   code:'MEDIA_PAIR_CHANGED',causeCode:error.code,dispatch:'not-attempted',effectUnknown:false
  });
 }
}

// Deliberately exclude playlist, concatenation, image sequence and project
// formats. The inherited descriptor enables seeking without a file protocol.
const mediaDemuxers=[
 'aac','ac3','aiff','alac','ape','asf','avi','av1','eac3','flac','flv','h264','hevc',
 'ivf','matroska','webm','mov','mp4','m4a','3gp','3g2','mj2','mp3','mpeg','mpegts',
 'mpegvideo','ogg','mxf','wav','wv','gif','apng','bmp_pipe','jpeg_pipe','jpegxl_pipe',
 'j2k_pipe','png_pipe','tiff_pipe','webp_pipe'
];
const configurationFor=(timeoutMs,maxOutputBytes,maxInputBytes,maxDerivativeBytes)=>({
 timeoutMs,maxOutputBytes,maxInputBytes,...(maxDerivativeBytes===undefined?{}:{maxDerivativeBytes}),
 timeoutScope:'one monotonic work deadline for hashing and all native tool phases',
 outputLimitScope:'combined subprocess stdout and stderr',protocolWhitelist:['fd'],formatWhitelist:[...mediaDemuxers]
});
const inputArguments=['-protocol_whitelist','fd','-format_whitelist',mediaDemuxers.join(','),'-i','fd:'];
const sameMediaFile=(a,b)=>b.isFile()&&a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;

async function withMediaFile(file,before,run){
 const handle=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
 try{
  if(!sameMediaFile(before,await handle.stat()))throw Object.assign(Error('Media input changed before use'),{code:'SOURCE_CHANGED'});
  return await run(handle);
 }finally{await handle.close();}
}

async function digestMediaInput(file,before,deadline){
 deadline.remaining();
 return withMediaFile(file,before,async handle=>{
  const hash=createHash('sha256');
  let read=0;
  if(before.size){
   const signal=AbortSignal.timeout(deadline.remaining());
   try{for await(const bytes of handle.createReadStream({start:0,end:before.size-1,autoClose:false,signal})){read+=bytes.length;hash.update(bytes);}}
   catch(error){if(signal.aborted)throw timeoutError();throw error;}
  }
  deadline.remaining();
  if(read!==before.size||!sameMediaFile(before,await handle.stat()))throw Object.assign(Error('Media input changed during hashing'),{code:'SOURCE_CHANGED'});
  return hash.digest('hex');
 });
}

async function runMediaTool(tool,args,file,before,{maxOutputBytes},deadline){
 return withMediaFile(file,before,async handle=>{
  const timeoutMs=deadline.remaining();
  return new Promise((resolve,reject)=>{
  const child=spawn(tool,args,{windowsHide:true,stdio:[handle.fd,'pipe','pipe']});
  const output=[];
  let stdoutBytes=0,stderrBytes=0,failure;
  const stop=error=>{
   if(failure)return;
   failure=error;
   child.kill('SIGKILL');
  };
  const overflow=()=>Object.assign(Error('Media tool output exceeded limit'),{code:'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'});
  const timer=setTimeout(()=>stop(timeoutError()),timeoutMs);
  child.stdout.on('data',chunk=>{
   stdoutBytes+=chunk.length;
   if(stdoutBytes+stderrBytes>maxOutputBytes)stop(overflow());
   else if(!failure)output.push(chunk);
  });
  child.stderr.on('data',chunk=>{
   stderrBytes+=chunk.length;
   if(stdoutBytes+stderrBytes>maxOutputBytes)stop(overflow());
  });
  child.stdout.on('error',stop);
  child.stderr.on('error',stop);
  child.on('error',error=>{failure??=error;});
  child.once('close',(code,signal)=>{
   clearTimeout(timer);
   if(failure){
    if(failure.code==='ERR_CHILD_PROCESS_STDIO_MAXBUFFER')
     failure.outputBudget={kind:'media-budget',field:'maxOutputBytes',limit:maxOutputBytes,
      observed:stdoutBytes+stderrBytes,stdoutBytes,stderrBytes,
      next:'Increase maxOutputBytes and rerun inspection of the same artifact if appropriate.'};
    return reject(failure);
   }
   if(code!==0)return reject(Object.assign(Error('Media tool failed'),{code:code??signal??'MEDIA_TOOL_FAILED'}));
   try{deadline.remaining();resolve(Buffer.concat(output,stdoutBytes).toString('utf8'));}catch(error){reject(error);}
  });
  });
 });
}
function mediaInspectionFailure(error,defaultState){
 const {outputBudget}=error;
 return {state:outputBudget?'unverified-output-budget':error.killed?'unverified-timeout':defaultState,
  exitCode:error.code??null,...(outputBudget?{diagnostic:outputBudget}:{})};
}
function checkInputLimit(stat,limit){
 if(stat.size>limit)throw Object.assign(Error('Local media input exceeds its byte budget'),{
  code:'MEDIA_INPUT_LIMIT',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{kind:'media-budget',field:'maxInputBytes',limit,observed:stat.size}
 });
}
import {compareMediaExpectation,validateMediaExpectation} from './media-expectations.mjs';
export {compareMediaExpectation};
export async function inspectMediaArtifact({file,ffprobe,ffmpeg,provider='native',crossCheck=false,expected={},decode=false,streamIndices,timeoutMs=30000,maxOutputBytes=4194304,maxInputBytes=4*gib,acknowledgeCost=false}={}){
 if(typeof file!=='string'||!path.isAbsolute(file)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000||!Number.isSafeInteger(maxOutputBytes)||maxOutputBytes<1024||maxOutputBytes>67108864||!validBytes(maxInputBytes)||typeof decode!=='boolean')throw Error('Invalid media inspection/budget');if(decode&&acknowledgeCost!==true)throw Error('Full selected decode requires acknowledgeCost:true');if(streamIndices!==undefined&&(!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(x=>!Number.isSafeInteger(x)||x<0)))throw Error('Invalid streamIndices');
 validateMediaExpectation(expected);
 const deadline=mediaDeadline(timeoutMs),stat=await lstat(file);if(!stat.isFile())throw Error('Local regular artifact required');checkInputLimit(stat,maxInputBytes);if(typeof crossCheck!=='boolean')throw Error('Use a boolean crossCheck.');
 const route=await mediaRoute({provider,ffmpeg,ffprobe,decode});
 if(route.provider!=='native'){
  const configuration=portableConfig(route,timeoutMs,maxOutputBytes,maxInputBytes);
  checkInputLimit(stat,configuration.maxInputBytes);
  const observed=await portableInspection({file,configuration,expected,decode,streamIndices,crossCheck,deadline});
  if(!sameMediaFile(stat,await lstat(file)))throw Object.assign(Error('Artifact changed during inspection'),{code:'SOURCE_CHANGED'});
  return observed;
 }
 const sha256=await digestMediaInput(file,stat,deadline),pair=ffprobe&&(!decode||ffmpeg)?null:await configuredMediaPair({deadline}),probe=await executable(ffprobe,'ffprobe',undefined,{deadline,pair}),configuration=configurationFor(timeoutMs,maxOutputBytes,maxInputBytes);
 configuration.provider=route;
 if(pair)configuration.selection={owner:pair.owner,build:pair.build,...(!ffprobe&&{ffprobeSHA256:pair.tools.ffprobe.sha256}),...(decode&&!ffmpeg&&{ffmpegSHA256:pair.tools.ffmpeg.sha256})};
 let info,probeVersion;
 try{
  probeVersion=await toolVersion(probe,deadline);
   if(!ffprobe)checkSelectedBuild(probeVersion,pair,'ffprobe');
  const stdout=await runMediaTool(probe,['-v','error',...inputArguments,'-show_format','-show_streams','-show_chapters','-of','json'],file,stat,configuration,deadline);
  info=parseJSON066(stdout,{maxBytes:maxOutputBytes,maxNodes:1000000,phase:'artifact'});
 }catch(e){
  if(e.code==='SOURCE_CHANGED'||e.code==='MEDIA_PAIR_CHANGED')throw e;
  const failure=mediaInspectionFailure(e,'invalid-or-unsupported');
  return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,
   structure:{...failure,tool:probe,toolVersion:probeVersion??{state:'not-observed'},configuration},
   decode:{state:'not-run'},expectation:{state:'unverified'},...(crossCheck?{crossCheck:{state:'not-run',reason:'primary-read-failed'}}:{}),
   error:e.outputBudget?'Local probe exceeded its diagnostic output budget. Media structure is unverified.':
    'Local probe failed or unavailable; inspect scoped tool error separately'};
 }
 const streams=(info.streams||[]).map(s=>{const {tags,...rest}=s;return {...rest,...(tags?.language?{tags:{language:tags.language}}:{})};}),normalized={streams,format:{...info.format,...(info.format?.filename==='fd:'?{filename:file}:{}),tags:undefined},chapters:(info.chapters||[]).map(x=>({...x,tags:undefined}))};
 let decoded={state:'not-requested'};
 if(decode){
  const tool=await executable(ffmpeg,'ffmpeg',undefined,{deadline,pair});
  let version={state:'not-observed'};
  const selected=streamIndices||streams.filter(s=>['video','audio'].includes(s.codec_type)).map(s=>s.index);
  if(selected.some(i=>!streams.some(s=>s.index===i)))throw Error('Selected stream absent');
  if(!selected.length)decoded={state:'unverified-no-decodable-selection',tool,toolVersion:version,configuration};
  else{
   const args=['-nostdin','-v','error','-xerror','-err_detect:a','crccheck+explode',...inputArguments,...selected.flatMap(i=>['-map','0:'+i]),'-f','null','-'];
   try{
    version=await toolVersion(tool,deadline);
    if(!ffmpeg)checkSelectedBuild(version,pair,'ffmpeg');
    await runMediaTool(tool,args,file,stat,configuration,deadline);
    decoded={state:'selected-decode-complete',tool,toolVersion:version,configuration,streamIndices:selected,
     uninspected:streams.filter(s=>!selected.includes(s.index)).map(s=>({index:s.index,type:s.codec_type})),
     meaning:'Actual selected-stream full decode, not perceptual/editorial correctness or proof of all unselected streams.'};
   }catch(e){
    if(e.code==='SOURCE_CHANGED'||e.code==='MEDIA_PAIR_CHANGED')throw e;
    decoded={...mediaInspectionFailure(e,'decode-error-or-unsupported'),tool,toolVersion:version,configuration,streamIndices:selected,
     meaning:e.outputBudget?'The decoder exceeded its diagnostic output budget. Full selected-stream decode is unverified.':
      'Failure can include unsupported format/decoder; not automatically corrupt content.'};
   }
  }
 }
 const checked=crossCheck?{crossCheck:await nativeComparison({file,sha256,info:normalized,deadline,configuration})}:{};
 const after=await lstat(file);if(!sameMediaFile(stat,after))throw Error('Artifact changed during inspection');return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,structure:{state:'parsed',tool:probe,toolVersion:probeVersion??{state:'not-observed'},configuration},info:normalized,...checked,decode:decoded,expectation:compareMediaExpectation(normalized,expected,decoded),publisherIntent:'not-established',scope:'Input uses the selected regular file descriptor and a single-file demuxer allowlist. Probe metadata alone does not prove full decode or intended content.'};
}
const derivativeExtensions=new Set([
 '.aac','.ac3','.aif','.aiff','.avi','.flac','.flv','.gif','.m2ts','.m4a','.m4v',
 '.mka','.mkv','.mov','.mp2','.mp3','.mp4','.mpeg','.mpg','.mxf','.oga','.ogg','.ogv',
 '.opus','.srt','.ts','.vtt','.wav','.webm','.wv','.3gp','.3g2'
]);
const nativeMuxers={
 '.aac':'adts','.aif':'aiff','.m2ts':'mpegts','.m4a':'ipod','.m4v':'ipod',
 '.mka':'matroska','.mkv':'matroska','.mpg':'mpeg','.oga':'ogg','.ogv':'ogg',
 '.ts':'mpegts','.vtt':'webvtt','.3gp':'3gp','.3g2':'3g2'
};
export async function mediaFeatures(tool,extension,encoders,deadline=mediaDeadline(10000)){
 if(!derivativeExtensions.has(extension))throw Error('Unsupported media container');
 const input=async flag=>{
  try{
   const {stdout}=await exec(tool,['-hide_banner',flag],{encoding:'utf8',timeout:Math.min(deadline.remaining(),10000),
    killSignal:'SIGKILL',windowsHide:true,maxBuffer:512*1024});
   deadline.remaining();
   return stdout;
  }catch(e){if(e.killed||e.code==='MEDIA_TOOL_TIMEOUT')throw timeoutError();
   throw Object.assign(Error('Could not inspect media features.'),{code:'MEDIA_FEATURES_UNKNOWN'});}
 };
 const expected=nativeMuxers[extension]??extension.slice(1);
 const muxers=Array.from((await input('-muxers')).matchAll(/^\s*(?:D)?E\s+([\w,-]+)\s/gm),m=>m[1]).flatMap(v=>v.split(','));
 const missing=[];
 if(!muxers.includes(expected))missing.push({type:'muxer',name:expected});
 if(encoders){
  const list=Array.from((await input('-encoders')).matchAll(/^\s*([VA])[A-Z.]{5}\s+([\w-]+)\s/gm),m=>m[1]+':'+m[2]);
  for(const [kind,name] of [['V',encoders.videoCodec],['A',encoders.audioCodec]]){
   if(!list.includes(kind+':'+name))missing.push({type:kind==='V'?'video-encoder':'audio-encoder',name});
  }
 }
 if(missing.length)throw Object.assign(Error('The selected FFmpeg lacks '+missing.map(x=>x.type+' '+x.name).join(', ')+
  '. Check the managed pair or explicitly select a compatible build. No substitution was made.'),
  {code:'MEDIA_FEATURE_UNAVAILABLE',diagnostic:{kind:'media-capabilities',missing}});
 return {muxer:expected,...(encoders&&{encoders}),basis:'Advertised features only. The requested operation and a decode verify actual support.'};
}
export async function deriveMediaArtifact({file,output,ffmpeg,provider='native',mode='remux',streamIndices,videoCodec,audioCodec,acknowledgeTransform=false,timeoutMs=30000,maxInputBytes=4*gib,maxDerivativeBytes=gib}={}){
 if(acknowledgeTransform!==true||!['remux','transcode'].includes(mode)||!path.isAbsolute(file||'')||!path.isAbsolute(output||'')||file===output||!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(i=>!Number.isSafeInteger(i)||i<0)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000||!validBytes(maxInputBytes)||!validBytes(maxDerivativeBytes))throw Error('Explicit transformation, fresh output, selected streams and valid limits required');
 const validCodec=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s);if(mode==='transcode'&&(!validCodec(videoCodec)||!validCodec(audioCodec)))throw Error('Explicit safe transcode codec names required');
 const deadline=mediaDeadline(timeoutMs),before=await lstat(file);
 if(!before.isFile())throw Error('Local regular source required');
 checkInputLimit(before,maxInputBytes);
 try{await lstat(output);throw Error('Output exists');}catch(e){if(e.code!=='ENOENT')throw e;}
 const route=await mediaRoute({provider,ffmpeg,mode}),portable=route.provider==='ffmpeg.wasm';
 const configuration=portable?portableConfig(route,timeoutMs,4194304,maxInputBytes,maxDerivativeBytes):
  {...configurationFor(timeoutMs,4194304,maxInputBytes,maxDerivativeBytes),provider:route};
 checkInputLimit(before,configuration.maxInputBytes);
 maxDerivativeBytes=configuration.maxDerivativeBytes;
 const pair=portable||ffmpeg?null:await configuredMediaPair({deadline});
 const tool=portable?route.provider:await executable(ffmpeg,'ffmpeg',undefined,{deadline,pair});
 const sourceSHA256=await digestMediaInput(file,before,deadline),receiptFile=output+'.derivative.json';
 // Reserve the receipt before staging or launching anything. Publish only a verified
 // regular file under a fresh name, using an exclusive same-directory hard link.
 deadline.remaining();
 if(pair)configuration.selection={owner:pair.owner,build:pair.build,sha256:pair.tools.ffmpeg.sha256};
 const receipt=await open(receiptFile,'wx',0o600);
 let result,staging,staged,version={state:'not-observed'};
 try{
  try{
   const ext=path.extname(output).toLowerCase();
   if(!derivativeExtensions.has(ext))throw Object.assign(Error('Explicit supported single-file derivative extension required'),{code:'UNSUPPORTED_DERIVATIVE_FORMAT'});
   if(!portable){
    version=await toolVersion(tool,deadline);
    if(!ffmpeg)checkSelectedBuild(version,pair,'ffmpeg');
    configuration.features=await mediaFeatures(tool,ext,mode==='transcode'?{videoCodec,audioCodec}:null,deadline);
   }
   staging=await mkdtemp(path.join(path.dirname(output),'.devaiaye-media-'));
   staged=path.join(staging,'derivative'+ext);
   let expectedSHA256;
   if(portable){
    const row=await transformPortable({file,sourceSHA256,mode,extension:ext,streamIndices,videoCodec,audioCodec,configuration,deadline});
    version=portableVersion(tool);
    expectedSHA256=row.outputSha256;
    configuration.features={outputStreams:row.outputStreams,sourceChapters:row.sourceChapters,outputChapters:row.outputChapters,
     basis:'Re-probed A/V layout. Check chapter and packet timing before relying on the derivative.'};
    await writeFile(staged,row.body,{flag:'wx',mode:0o600});
   }else{
    const args=['-nostdin','-n','-v','error','-xerror','-err_detect:a','crccheck+explode',...inputArguments,...streamIndices.flatMap(i=>['-map','0:'+i]),...(mode==='remux'?['-c','copy']:['-c:v',videoCodec,'-c:a',audioCodec]),'-fs',String(maxDerivativeBytes),staged];
    await runMediaTool(tool,args,file,before,configuration,deadline);
   }
   const stat=await lstat(staged);
   if(!stat.isFile()||stat.size<1)throw Error('No regular nonempty derivative was produced');
   if(stat.size>=maxDerivativeBytes)throw Object.assign(Error('Derivative reached its byte budget and may be incomplete; no output published'),{
    code:'MEDIA_DERIVATIVE_LIMIT',diagnostic:{kind:'media-budget',field:'maxDerivativeBytes',limit:maxDerivativeBytes,observed:stat.size}
   });
   const sha256=await digestMediaInput(staged,stat,deadline);
   if(expectedSHA256 && sha256!==expectedSHA256)throw Object.assign(Error('Derivative changed on disk.'),{code:'SOURCE_CHANGED'});
   if(!sameMediaFile(before,await lstat(file))||!sameMediaFile(stat,await lstat(staged)))throw Object.assign(Error('Source or staged derivative changed during transformation'),{code:'SOURCE_CHANGED'});
   deadline.remaining();
   await link(staged,output);
   result={kind:'media-derived-artifact',state:'complete',mode,source:{file,sha256:sourceSHA256},output,bytes:stat.size,sha256,tool,toolVersion:version,configuration,mapping:streamIndices,transcode:mode==='transcode'?{videoCodec,audioCodec}:null,meaning:portable
    ?'Derived in WebAssembly. A new container can round timestamps. Check packet timing and chapters for your use case.'
    :'Derived artifact, never publisher original. Byte and deadline checks govern publication. Native muxing may overshoot its staging threshold by a packet or trailer.'};
  }catch(e){
   let outputState='unknown';
   try{await lstat(output);outputState='present-unverified';}catch(err){if(err.code==='ENOENT')outputState='absent';}
   const failure={kind:'media-derived-artifact',state:'unverified',mode,source:{file,sha256:sourceSHA256},output,outputState,tool,toolVersion:version,configuration,mapping:streamIndices,errorCode:typeof e.code==='string'?e.code:'TRANSFORM_FAILED',...(e.code==='MEDIA_FEATURE_UNAVAILABLE'&&e.diagnostic?.missing&&{missing:e.diagnostic.missing}),
    ...(e.code==='MEDIA_TOOL_TIMEOUT'&&e.diagnostic?.kind==='media-timeout'&&{diagnostic:e.diagnostic}),meaning:'No verified output was published by this operation. Inspect the receipt and any pre-existing destination before replay.'};
   try{await receipt.writeFile(JSON.stringify(failure,null,2));await receipt.sync();e.receipt=receiptFile;}catch{e.receiptState='unavailable';}
   if(!staging){
    e.dispatch='not-attempted';e.effectUnknown=false;e.effect='receipt-only';
   }else e.effect='unknown';
   throw e;
  }
  try{await receipt.writeFile(JSON.stringify(result,null,2));await receipt.sync();}catch(e){e.effect='output-created-receipt-unavailable';e.output=output;e.receipt=receiptFile;throw e;}
  return result;
 }finally{
  await receipt.close().finally(async()=>{
   if(staged)try{await unlink(staged);}catch(e){if(e.code!=='ENOENT')process.emitWarning('Could not remove owned media staging file',{code:'MEDIA_STAGING_CLEANUP'});}
   if(staging)try{await rmdir(staging);}catch(e){if(e.code!=='ENOENT')process.emitWarning('Could not remove owned media staging directory',{code:'MEDIA_STAGING_CLEANUP'});}
  });
 }
}
export function assembleTaskEvidence({taskId,source,application,temporal,acquisition,collection,inspection,diagnostics}={}){
 if(typeof taskId!=='string'||!taskId||taskId.length>128||!source||typeof source!=='object')throw Error('Explicit task/source identity required');const validHash=x=>typeof x==='string'&&/^[a-f\d]{64}$/i.test(x),comparable=validHash(acquisition?.sha256)&&validHash(inspection?.sha256),mismatch=comparable&&acquisition.sha256.toLowerCase()!==inspection.sha256.toLowerCase();
 return {kind:'rich-task-evidence',taskId,source,state:mismatch?'artifact-mismatch':'composed-evidence',application:application||{state:'not-provided'},temporal:temporal||{state:'not-provided'},acquisition:acquisition||{state:'not-provided'},collection:collection||{state:'not-provided'},inspection:inspection||{state:'not-provided'},diagnostics:diagnostics||{state:'not-provided'},checks:{artifactIdentity:mismatch?'mismatch':comparable?'hash-matched':'not-comparable',publisherIntent:'not-established'},meaning:'Evidence composition, not automatic causal verification or authority. Missing sections stay missing; a provided expected specification must be separately trusted.'};
}
export async function inspectMP4Boxes({file,maxBoxes=10000,maxDepth=12}={}){
 if(!path.isAbsolute(file||'')||!Number.isSafeInteger(maxBoxes)||maxBoxes<1||maxBoxes>100000||!Number.isSafeInteger(maxDepth)||maxDepth<1||maxDepth>30)throw Error('Invalid MP4 inspection input/budget');
 const f=await open(file,'r'),boxes=[],gaps=[];
 try{
  const stat=await f.stat();
  if(!stat.isFile())throw Error('Regular file required');
  const size=stat.size,containers=new Set(['moov','trak','mdia','minf','stbl','edts','dinf','mvex','moof','traf','mfra','udta']);
  async function walk(start,end,depth,parent){
   let at=start;
   while(at<end){
    if(boxes.length>=maxBoxes||depth>maxDepth){gaps.push({reason:'budget',offset:at,parent});return;}
    if(end-at<8)throw Error('Truncated MP4 box header');
    const head=Buffer.alloc(32);
    const {bytesRead}=await f.read(head,0,Math.min(head.length,end-at),at);
    if(bytesRead<8)throw Error('Incomplete MP4 header');
    const type=head.subarray(4,8).toString('latin1');
    let length=head.readUInt32BE(0),headerBytes=8;
    if(length===1){
     if(bytesRead<16)throw Error('Incomplete extended box size');
     const big=head.readBigUInt64BE(8);
     if(big>BigInt(Number.MAX_SAFE_INTEGER))throw Error('MP4 box size exceeds safe integer');
     length=Number(big);headerBytes=16;
    }else if(length===0)length=end-at;
    if(type==='uuid'){
     headerBytes+=16;
     if(bytesRead<headerBytes||length<headerBytes)throw Error('Incomplete MP4 uuid user type');
    }
    if(length<headerBytes||length>end-at)throw Error('MP4 box escapes parent/file');
    boxes.push({type,offset:at,bytes:length,headerBytes,parent,depth});
    if(containers.has(type))await walk(at+headerBytes,at+length,depth+1,type);
    at+=length;
   }
  }
  await walk(0,size,0,null);
  const state=gaps.length?'partial':boxes.length?'box-boundaries-valid':'empty-box-inventory';
  return {kind:'mp4-box-inspection',file,bytes:size,boxes,gaps,state,meaning:'Container box boundary and framing inventory only. Codec semantics, decoded content and publisher intent are unverified.'};
 }finally{await f.close();}
}
