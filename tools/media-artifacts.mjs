import {parseJSON066} from './data-boundary066.mjs';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {open,lstat,mkdtemp,link,unlink,rmdir} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {resolveMediaTool as executable} from './media-toolchain.mjs';
const exec=promisify(execFile);
const versionCache=new Map();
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
 if(versionCache.has(tool))return versionCache.get(tool);
 try{
  const r=await exec(tool,['-version'],{windowsHide:true,timeout:Math.min(3000,deadline.remaining()),killSignal:'SIGKILL',maxBuffer:16384,encoding:'utf8'});
  const lines=String(r.stdout).split(/\r?\n/),line=lines.find(x=>/^\s*configuration:/.test(x))?.trim()??'';
  const version=lines[0]?.slice(0,512)||null;
  if(version){
   const result={state:'observed',version,configuration:line.slice(0,2048)||null,observedAt:new Date().toISOString(),source:'local executable -version; process-cached snapshot',truncated:lines[0].length>512||line.length>2048};
   if(versionCache.size>=32)versionCache.delete(versionCache.keys().next().value);
   versionCache.set(tool,result);return result;
  }
 }catch{}
 return {state:'unavailable',reason:'Version output missing or version command exceeded its budget.'};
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
export function compareMediaExpectation(info,expected={}){
 if(!expected||typeof expected!=='object'||Array.isArray(expected)||Object.keys(expected).some(k=>!['format','duration','durationTolerance','videoTracks','audioTracks','subtitleTracks','video','audio','languages'].includes(k)))throw Error('Unknown expected media field');
 if(expected.format!==undefined&&(typeof expected.format!=='string'||!expected.format.trim())||expected.durationTolerance!==undefined&&expected.duration===undefined||['video','audio'].some(k=>expected[k]!==undefined&&(!expected[k]||typeof expected[k]!=='object'||Array.isArray(expected[k]))))throw Error('Invalid expected media field');
 if(expected.video&&Object.keys(expected.video).some(k=>!['width','height','codec_name','pix_fmt','color_space','color_transfer','color_primaries'].includes(k))||expected.audio&&Object.keys(expected.audio).some(k=>!['codec_name','sample_rate','channels','channel_layout'].includes(k))||expected.languages&&(!Array.isArray(expected.languages)||expected.languages.some(x=>typeof x!=='string')))throw Error('Unknown/invalid expected stream field');
 const differences=[],streams=info.streams||[],format=info.format||{};const add=(field,actual,wanted)=>differences.push({field,actual,wanted});
 if(expected.format&&!(format.format_name||'').split(',').includes(expected.format))add('format',format.format_name,expected.format);
 if(expected.duration!==undefined){if(!Number.isFinite(expected.duration)||!Number.isFinite(expected.durationTolerance??0.1)||(expected.durationTolerance??0.1)<0)throw Error('Invalid expected duration');if(format.duration==null||typeof format.duration==='string'&&!format.duration.trim()||!Number.isFinite(Number(format.duration))||Math.abs(Number(format.duration)-expected.duration)>(expected.durationTolerance??0.1))add('duration',format.duration,expected.duration);}
 for(const type of ['video','audio','subtitle'])if(expected[type+'Tracks']!==undefined){if(!Number.isSafeInteger(expected[type+'Tracks'])||expected[type+'Tracks']<0)throw Error('Invalid expected track count');const actual=streams.filter(x=>x.codec_type===type).length;if(actual!==expected[type+'Tracks'])add(type+'Tracks',actual,expected[type+'Tracks']);}
 const video=streams.find(x=>x.codec_type==='video'),audio=streams.find(x=>x.codec_type==='audio');for(const field of ['width','height','codec_name','pix_fmt','color_space','color_transfer','color_primaries'])if(expected.video?.[field]!==undefined&&video?.[field]!==expected.video[field])add('video.'+field,video?.[field]??null,expected.video[field]);
 for(const field of ['codec_name','sample_rate','channels','channel_layout'])if(expected.audio?.[field]!==undefined&&String(audio?.[field])!==String(expected.audio[field]))add('audio.'+field,audio?.[field]??null,expected.audio[field]);
 if(expected.languages)for(const language of expected.languages)if(!streams.some(x=>x.tags?.language===language))add('language',null,language);
 const count=['format','duration','videoTracks','audioTracks','subtitleTracks'].filter(k=>expected[k]!==undefined).length+Object.keys(expected.video||{}).length+Object.keys(expected.audio||{}).length+(expected.languages?.length||0);
 return {state:count?(differences.length?'mismatch':'matched-selected-fields'):'not-specified',differences,meaning:'Comparison with caller-provided expectation; does not authenticate editorial intent or perceptual quality.'};
}
export async function inspectMediaArtifact({file,ffprobe,ffmpeg,expected={},decode=false,streamIndices,timeoutMs=30000,maxOutputBytes=4194304,maxInputBytes=4*gib,acknowledgeCost=false}={}){
 if(typeof file!=='string'||!path.isAbsolute(file)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000||!Number.isSafeInteger(maxOutputBytes)||maxOutputBytes<1024||maxOutputBytes>67108864||!validBytes(maxInputBytes)||typeof decode!=='boolean')throw Error('Invalid media inspection/budget');if(decode&&acknowledgeCost!==true)throw Error('Full selected decode requires acknowledgeCost:true');if(streamIndices!==undefined&&(!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(x=>!Number.isSafeInteger(x)||x<0)))throw Error('Invalid streamIndices');
 const deadline=mediaDeadline(timeoutMs),stat=await lstat(file);if(!stat.isFile())throw Error('Local regular artifact required');checkInputLimit(stat,maxInputBytes);const sha256=await digestMediaInput(file,stat,deadline),probe=await executable(ffprobe,'ffprobe'),configuration=configurationFor(timeoutMs,maxOutputBytes,maxInputBytes);let info,probeVersion;
 try{
  probeVersion=await toolVersion(probe,deadline);
  const stdout=await runMediaTool(probe,['-v','error',...inputArguments,'-show_format','-show_streams','-show_chapters','-of','json'],file,stat,configuration,deadline);
  info=parseJSON066(stdout,{maxBytes:maxOutputBytes,maxNodes:1000000,phase:'artifact'});
 }catch(e){
  if(e.code==='SOURCE_CHANGED')throw e;
  const failure=mediaInspectionFailure(e,'invalid-or-unsupported');
  return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,
   structure:{...failure,tool:probe,toolVersion:probeVersion??{state:'not-observed'},configuration},
   decode:{state:'not-run'},expectation:{state:'unverified'},
   error:e.outputBudget?'Local probe exceeded its diagnostic output budget. Media structure is unverified.':
    'Local probe failed or unavailable; inspect scoped tool error separately'};
 }
 const streams=(info.streams||[]).map(s=>{const {tags,...rest}=s;return {...rest,...(tags?.language?{tags:{language:tags.language}}:{})};}),normalized={streams,format:{...info.format,...(info.format?.filename==='fd:'?{filename:file}:{}),tags:undefined},chapters:(info.chapters||[]).map(x=>({...x,tags:undefined}))};
 let decoded={state:'not-requested'};
 if(decode){
  const tool=await executable(ffmpeg,'ffmpeg');
  let version={state:'not-observed'};
  const selected=streamIndices||streams.filter(s=>['video','audio'].includes(s.codec_type)).map(s=>s.index);
  if(selected.some(i=>!streams.some(s=>s.index===i)))throw Error('Selected stream absent');
  if(!selected.length)decoded={state:'unverified-no-decodable-selection',tool,toolVersion:version,configuration};
  else{
   const args=['-nostdin','-v','error','-xerror',...inputArguments,...selected.flatMap(i=>['-map','0:'+i]),'-f','null','-'];
   try{
    version=await toolVersion(tool,deadline);
    await runMediaTool(tool,args,file,stat,configuration,deadline);
    decoded={state:'selected-decode-complete',tool,toolVersion:version,configuration,streamIndices:selected,
     uninspected:streams.filter(s=>!selected.includes(s.index)).map(s=>({index:s.index,type:s.codec_type})),
     meaning:'Actual selected-stream full decode, not perceptual/editorial correctness or proof of all unselected streams.'};
   }catch(e){
    if(e.code==='SOURCE_CHANGED')throw e;
    decoded={...mediaInspectionFailure(e,'decode-error-or-unsupported'),tool,toolVersion:version,configuration,streamIndices:selected,
     meaning:e.outputBudget?'The decoder exceeded its diagnostic output budget. Full selected-stream decode is unverified.':
      'Failure can include unsupported format/decoder; not automatically corrupt content.'};
   }
  }
 }
 const after=await lstat(file);if(!sameMediaFile(stat,after))throw Error('Artifact changed during inspection');return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,structure:{state:'parsed',tool:probe,toolVersion:probeVersion??{state:'not-observed'},configuration},info:normalized,decode:decoded,expectation:compareMediaExpectation(normalized,expected),publisherIntent:'not-established',scope:'Input uses the selected regular file descriptor and a single-file demuxer allowlist. Probe metadata alone does not prove full decode or intended content.'};
}
const derivativeExtensions=new Set([
 '.aac','.ac3','.aif','.aiff','.avi','.flac','.flv','.gif','.m2ts','.m4a','.m4v',
 '.mka','.mkv','.mov','.mp2','.mp3','.mp4','.mpeg','.mpg','.mxf','.oga','.ogg','.ogv',
 '.opus','.srt','.ts','.vtt','.wav','.webm','.wv','.3gp','.3g2'
]);
export async function deriveMediaArtifact({file,output,ffmpeg,mode='remux',streamIndices,videoCodec,audioCodec,acknowledgeTransform=false,timeoutMs=30000,maxInputBytes=4*gib,maxDerivativeBytes=gib}={}){
 if(acknowledgeTransform!==true||!['remux','transcode'].includes(mode)||!path.isAbsolute(file||'')||!path.isAbsolute(output||'')||file===output||!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(i=>!Number.isSafeInteger(i)||i<0)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000||!validBytes(maxInputBytes)||!validBytes(maxDerivativeBytes))throw Error('Explicit transformation, fresh output, selected streams and valid limits required');
 const validCodec=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s);if(mode==='transcode'&&(!validCodec(videoCodec)||!validCodec(audioCodec)))throw Error('Explicit safe transcode codec names required');
 const deadline=mediaDeadline(timeoutMs),before=await lstat(file);
 if(!before.isFile())throw Error('Local regular source required');
 checkInputLimit(before,maxInputBytes);
 try{await lstat(output);throw Error('Output exists');}catch(e){if(e.code!=='ENOENT')throw e;}
 const tool=await executable(ffmpeg,'ffmpeg'),sourceSHA256=await digestMediaInput(file,before,deadline);
 const receiptFile=output+'.derivative.json',configuration=configurationFor(timeoutMs,4194304,maxInputBytes,maxDerivativeBytes);
 // Reserve the receipt before staging or launching anything. Publish only a verified
 // regular file under a fresh name, using an exclusive same-directory hard link.
 deadline.remaining();
 const receipt=await open(receiptFile,'wx',0o600);
 let result,staging,staged,version={state:'not-observed'};
 try{
  try{
   const ext=path.extname(output).toLowerCase();
   if(!derivativeExtensions.has(ext))throw Object.assign(Error('Explicit supported single-file derivative extension required'),{code:'UNSUPPORTED_DERIVATIVE_FORMAT'});
   version=await toolVersion(tool,deadline);
   staging=await mkdtemp(path.join(path.dirname(output),'.devaiaye-media-'));
   staged=path.join(staging,'derivative'+ext);
   const args=['-nostdin','-n','-v','error','-xerror',...inputArguments,...streamIndices.flatMap(i=>['-map','0:'+i]),...(mode==='remux'?['-c','copy']:['-c:v',videoCodec,'-c:a',audioCodec]),'-fs',String(maxDerivativeBytes),staged];
   await runMediaTool(tool,args,file,before,configuration,deadline);
   const stat=await lstat(staged);
   if(!stat.isFile()||stat.size<1)throw Error('No regular nonempty derivative was produced');
   if(stat.size>=maxDerivativeBytes)throw Object.assign(Error('Derivative reached its byte budget and may be incomplete; no output published'),{
    code:'MEDIA_DERIVATIVE_LIMIT',diagnostic:{kind:'media-budget',field:'maxDerivativeBytes',limit:maxDerivativeBytes,observed:stat.size}
   });
   const sha256=await digestMediaInput(staged,stat,deadline);
   if(!sameMediaFile(before,await lstat(file))||!sameMediaFile(stat,await lstat(staged)))throw Object.assign(Error('Source or staged derivative changed during transformation'),{code:'SOURCE_CHANGED'});
   deadline.remaining();
   await link(staged,output);
   result={kind:'media-derived-artifact',state:'complete',mode,source:{file,sha256:sourceSHA256},output,bytes:stat.size,sha256,tool,toolVersion:version,configuration,mapping:streamIndices,transcode:mode==='transcode'?{videoCodec,audioCodec}:null,meaning:'Derived artifact, never publisher original. Byte and deadline checks govern publication; native muxing may overshoot its staging threshold by a packet or trailer.'};
  }catch(e){
   let outputState='unknown';
   try{await lstat(output);outputState='present-unverified';}catch(err){if(err.code==='ENOENT')outputState='absent';}
   const failure={kind:'media-derived-artifact',state:'unverified',mode,source:{file,sha256:sourceSHA256},output,outputState,tool,toolVersion:version,configuration,mapping:streamIndices,errorCode:typeof e.code==='string'?e.code:'TRANSFORM_FAILED',meaning:'No verified output was published by this operation. Inspect the receipt and any pre-existing destination before replay.'};
   try{await receipt.writeFile(JSON.stringify(failure,null,2));await receipt.sync();e.receipt=receiptFile;}catch{e.receiptState='unavailable';}
   e.effect='unknown';throw e;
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
