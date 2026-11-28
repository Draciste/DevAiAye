import {parseJSON066} from './data-boundary066.mjs';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {open,lstat,readFile,writeFile} from 'node:fs/promises';
import {constants,createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile),ROOT=fileURLToPath(new URL('../',import.meta.url));
const versionCache=new Map();
async function toolVersion(tool){
 if(!versionCache.has(tool)){if(versionCache.size>=32)versionCache.delete(versionCache.keys().next().value);versionCache.set(tool,(async()=>{try{const r=await exec(tool,['-version'],{windowsHide:true,timeout:3000,maxBuffer:16384,encoding:'utf8'});const lines=String(r.stdout).split(/\r?\n/);const version=lines[0]?.slice(0,512)||null,configuration=lines.find(x=>/^\s*configuration:/.test(x))?.trim().slice(0,2048)||null;return version?{state:'observed',version,configuration,observedAt:new Date().toISOString(),source:'local executable -version; process-cached snapshot',truncated:!!(lines[0]?.length>512||lines.some(x=>/^\s*configuration:/.test(x)&&x.trim().length>2048))}:{state:'unavailable'};}catch{return {state:'unavailable',reason:'version command failed, timed out or exceeded output cap'};}})());}
 return versionCache.get(tool);
}
async function executable(given,key){let file=given;if(!file)try{const config=JSON.parse((await readFile(path.join(ROOT,'runtime/media-tools.local.json'),'utf8')).replace(/^\uFEFF/,''));if(config.platform===`${process.platform==='win32'?'windows':process.platform}-${process.arch}`)file=config[key];}catch{}if(!file||!path.isAbsolute(file)||(await lstat(file)).isSymbolicLink())throw Error('Explicit trusted local '+key+' executable unavailable');return file;}
async function digestFile(file){const h=createHash('sha256');for await(const b of createReadStream(file))h.update(b);return h.digest('hex');}

// Deliberately exclude playlist, concatenation, image sequence and project
// formats. The inherited descriptor enables seeking without a file protocol.
const mediaDemuxers=[
 'aac','ac3','aiff','alac','ape','asf','avi','av1','eac3','flac','flv','h264','hevc',
 'ivf','matroska','webm','mov','mp4','m4a','3gp','3g2','mj2','mp3','mpeg','mpegts',
 'mpegvideo','ogg','mxf','wav','wv','gif','apng','bmp_pipe','jpeg_pipe','jpegxl_pipe',
 'j2k_pipe','png_pipe','tiff_pipe','webp_pipe'
];
const configurationFor=(timeoutMs,maxOutputBytes)=>({
 timeoutMs,maxOutputBytes,protocolWhitelist:['fd'],formatWhitelist:[...mediaDemuxers]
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

async function digestMediaInput(file,before){
 return withMediaFile(file,before,async handle=>{
  const hash=createHash('sha256');
  for await(const bytes of handle.createReadStream({start:0,autoClose:false}))hash.update(bytes);
  if(!sameMediaFile(before,await handle.stat()))throw Object.assign(Error('Media input changed during hashing'),{code:'SOURCE_CHANGED'});
  return hash.digest('hex');
 });
}

async function runMediaTool(tool,args,file,before,{timeoutMs,maxOutputBytes}){
 return withMediaFile(file,before,async handle=>new Promise((resolve,reject)=>{
  const child=spawn(tool,args,{windowsHide:true,stdio:[handle.fd,'pipe','pipe']});
  const output=[];
  let stdoutBytes=0,stderrBytes=0,failure;
  const stop=error=>{
   if(failure)return;
   failure=error;
   child.kill('SIGKILL');
  };
  const overflow=()=>Object.assign(Error('Media tool output exceeded limit'),{code:'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'});
  const timer=setTimeout(()=>stop(Object.assign(Error('Media tool timed out'),{code:'MEDIA_TOOL_TIMEOUT',killed:true})),timeoutMs);
  child.stdout.on('data',chunk=>{
   stdoutBytes+=chunk.length;
   if(stdoutBytes>maxOutputBytes)stop(overflow());
   else if(!failure)output.push(chunk);
  });
  child.stderr.on('data',chunk=>{
   stderrBytes+=chunk.length;
   if(stderrBytes>maxOutputBytes)stop(overflow());
  });
  child.stdout.on('error',stop);
  child.stderr.on('error',stop);
  child.on('error',error=>{failure??=error;});
  child.once('close',(code,signal)=>{
   clearTimeout(timer);
   if(failure)return reject(failure);
   if(code!==0)return reject(Object.assign(Error('Media tool failed'),{code:code??signal??'MEDIA_TOOL_FAILED'}));
   resolve(Buffer.concat(output,stdoutBytes).toString('utf8'));
  });
 }));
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
export async function inspectMediaArtifact({file,ffprobe,ffmpeg,expected={},decode=false,streamIndices,timeoutMs=30000,maxOutputBytes=4194304,acknowledgeCost=false}={}){
 if(typeof file!=='string'||!path.isAbsolute(file)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000||!Number.isSafeInteger(maxOutputBytes)||maxOutputBytes<1024||maxOutputBytes>67108864||typeof decode!=='boolean')throw Error('Invalid media inspection/budget');if(decode&&acknowledgeCost!==true)throw Error('Full selected decode requires acknowledgeCost:true');if(streamIndices!==undefined&&(!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(x=>!Number.isSafeInteger(x)||x<0)))throw Error('Invalid streamIndices');
 const stat=await lstat(file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('Local regular artifact required');const sha256=await digestMediaInput(file,stat),probe=await executable(ffprobe,'ffprobe'),probeVersion=await toolVersion(probe),configuration=configurationFor(timeoutMs,maxOutputBytes);let info;
 try{const stdout=await runMediaTool(probe,['-v','error',...inputArguments,'-show_format','-show_streams','-show_chapters','-of','json'],file,stat,configuration);info=parseJSON066(stdout,{maxBytes:maxOutputBytes,maxNodes:1000000,phase:'artifact'});}catch(e){if(e.code==='SOURCE_CHANGED')throw e;return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,structure:{state:e.killed?'unverified-timeout':'invalid-or-unsupported',exitCode:e.code??null,tool:probe,toolVersion:probeVersion,configuration},decode:{state:'not-run'},expectation:{state:'unverified'},error:'Local probe failed or unavailable; inspect scoped tool error separately'};}
 const streams=(info.streams||[]).map(s=>{const {tags,...rest}=s;return {...rest,...(tags?.language?{tags:{language:tags.language}}:{})};}),normalized={streams,format:{...info.format,...(info.format?.filename==='fd:'?{filename:file}:{}),tags:undefined},chapters:(info.chapters||[]).map(x=>({...x,tags:undefined}))};
 let decoded={state:'not-requested'};if(decode){const tool=await executable(ffmpeg,'ffmpeg'),version=await toolVersion(tool),selected=streamIndices||streams.filter(s=>['video','audio'].includes(s.codec_type)).map(s=>s.index);if(selected.some(i=>!streams.some(s=>s.index===i)))throw Error('Selected stream absent');if(!selected.length)decoded={state:'unverified-no-decodable-selection',tool,toolVersion:version,configuration};else{const args=['-nostdin','-v','error','-xerror',...inputArguments,...selected.flatMap(i=>['-map','0:'+i]),'-f','null','-'];try{await runMediaTool(tool,args,file,stat,configuration);decoded={state:'selected-decode-complete',tool,toolVersion:version,configuration,streamIndices:selected,uninspected:streams.filter(s=>!selected.includes(s.index)).map(s=>({index:s.index,type:s.codec_type})),meaning:'Actual selected-stream full decode, not perceptual/editorial correctness or proof of all unselected streams.'};}catch(e){if(e.code==='SOURCE_CHANGED')throw e;decoded={state:e.killed?'unverified-timeout':'decode-error-or-unsupported',tool,toolVersion:version,configuration,streamIndices:selected,exitCode:e.code??null,meaning:'Failure can include unsupported format/decoder; not automatically corrupt content.'};}}}
 const after=await lstat(file);if(!sameMediaFile(stat,after))throw Error('Artifact changed during inspection');return {kind:'media-artifact-inspection',file,sha256,bytes:stat.size,structure:{state:'parsed',tool:probe,toolVersion:probeVersion,configuration},info:normalized,decode:decoded,expectation:compareMediaExpectation(normalized,expected),publisherIntent:'not-established',scope:'Input uses the selected regular file descriptor and a single-file demuxer allowlist. Probe metadata alone does not prove full decode or intended content.'};
}
export async function deriveMediaArtifact({file,output,ffmpeg,mode='remux',streamIndices,videoCodec,audioCodec,acknowledgeTransform=false,timeoutMs=30000}={}){
 if(acknowledgeTransform!==true||!['remux','transcode'].includes(mode)||!path.isAbsolute(file||'')||!path.isAbsolute(output||'')||file===output||!Array.isArray(streamIndices)||!streamIndices.length||streamIndices.some(i=>!Number.isSafeInteger(i)||i<0)||!Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>10800000)throw Error('Explicit transformation, fresh output and selected streams required');
 const validCodec=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s);if(mode==='transcode'&&(!validCodec(videoCodec)||!validCodec(audioCodec)))throw Error('Explicit safe transcode codec names required');
 const before=await lstat(file);if(!before.isFile()||before.isSymbolicLink())throw Error('Local regular source required');try{await lstat(output);throw Error('Output exists');}catch(e){if(e.code!=='ENOENT')throw e;}
 const tool=await executable(ffmpeg,'ffmpeg'),sourceSHA256=await digestMediaInput(file,before),args=['-nostdin','-n','-v','error',...inputArguments,...streamIndices.flatMap(i=>['-map','0:'+i]),...(mode==='remux'?['-c','copy']:['-c:v',videoCodec,'-c:a',audioCodec]),output],receiptFile=output+'.derivative.json';
 // Reserve the receipt before launching ffmpeg; an existing receipt must not cause a late effect.
 const receipt=await open(receiptFile,'wx',0o600),version=await toolVersion(tool),configuration=configurationFor(timeoutMs,4194304);let result;
 try{
  try{await runMediaTool(tool,args,file,before,configuration);const stat=await lstat(output),after=await lstat(file);if(!sameMediaFile(before,after))throw Object.assign(Error('Source changed during transformation'),{code:'SOURCE_CHANGED'});result={kind:'media-derived-artifact',state:'complete',mode,source:{file,sha256:sourceSHA256},output,bytes:stat.size,sha256:await digestFile(output),tool,toolVersion:version,configuration,mapping:streamIndices,transcode:mode==='transcode'?{videoCodec,audioCodec}:null,meaning:'Derived artifact, never publisher original; container/metadata may change even with stream copy. Input uses the selected regular file descriptor and a single-file demuxer allowlist.'};}
  catch(e){let outputState='unknown';try{await lstat(output);outputState='present-unverified';}catch(err){if(err.code==='ENOENT')outputState='absent';}const failure={kind:'media-derived-artifact',state:'unverified',mode,source:{file,sha256:sourceSHA256},output,outputState,tool,toolVersion:version,configuration,mapping:streamIndices,errorCode:typeof e.code==='string'?e.code:'TRANSFORM_FAILED',meaning:'The process may have left an incomplete output or other format-specific files; inspect before replay.'};try{await receipt.writeFile(JSON.stringify(failure,null,2));await receipt.sync();e.receipt=receiptFile;}catch{e.receiptState='unavailable';}e.effect='unknown';throw e;}
  try{await receipt.writeFile(JSON.stringify(result,null,2));await receipt.sync();}catch(e){e.effect='output-created-receipt-unavailable';e.output=output;e.receipt=receiptFile;throw e;}return result;
 }finally{await receipt.close();}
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
