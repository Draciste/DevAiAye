// An explicit local operator choice. No PATH search, fallback, configuration
// mutation or publication. The output receipt is local executable selection
// material. Only select a receipt and targets controlled by a trusted owner.
import path from 'node:path';
import {mkdtemp,realpath,writeFile,rm,open,link,unlink} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {execFile,spawnSync} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {mediaPlatform} from './media-toolchain.mjs';
import {identifyOperatorPair,readOperatorPair} from './media-integrity.mjs';
import {inspectMediaArtifact,deriveMediaArtifact} from './media-artifacts.mjs';
import {probeMediaBinary} from './media-probe.mjs';

const exec=promisify(execFile);
const digest=b=>createHash('sha256').update(b).digest('hex');
function wave(){
 const pcm=Buffer.alloc(9600);
 for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE((i*137)%32768-16384,i*2);
 const wav=Buffer.alloc(44);
 wav.write('RIFF');wav.writeUInt32LE(36+pcm.length,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);
 wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(pcm.length,40);
 return {pcm,source:Buffer.concat([wav,pcm])};
}

export async function proveMediaPair(paths,owner){
 const tools=await identifyOperatorPair(paths,owner);
 const licenses={};let build;
 for(const [name,item]of Object.entries(tools)){
  const banner=await probeMediaBinary(name,item.target);
  const version=banner.split(/\s+/)[2];
  if(!/^[a-zA-Z0-9_.:+~-]{1,140}$/.test(version)||build&&build!==version)
   throw Error('FFmpeg and ffprobe do not report the same build');
  build=version;
  const r=await exec(item.target,['-L'],{encoding:'utf8',timeout:10000,windowsHide:true,maxBuffer:65536,killSignal:'SIGKILL'});
  const text=(r.stdout+'\n'+r.stderr).trim();
  if(!text)throw Error('Missing binary license output');
  const license=/GNU (Lesser )?General Public License/i.exec(text);
  licenses[name]={family:license?(license[1]?'LGPL':'GPL'):'inspect -L',
    version:text.match(/(?:either |under )?version ([\d.]+) of the License/i)?.[1]??null,
    outputSha256:digest(text)};
 }
 const dir=await realpath(await mkdtemp(path.join(tmpdir(),'devaiaye-pair-')));
 try{
  const {pcm,source}=wave();
  const file=path.join(dir,'sample.wav'),output=path.join(dir,'test.flac');
  const ffmpeg=tools.ffmpeg.target,ffprobe=tools.ffprobe.target;
  await writeFile(file,source,{flag:'wx'});
  const probe=async(file,codec)=>{
   const r=await inspectMediaArtifact({file,ffmpeg,ffprobe,decode:true,streamIndices:[0],acknowledgeCost:true,timeoutMs:20000,maxInputBytes:1048576});
   if(r.structure.state!=='parsed'||r.decode.state!=='selected-decode-complete'||
      r.info.streams.length!==1||r.info.streams[0].codec_name!==codec||
      r.info.streams[0].channels!==1||Number(r.info.streams[0].sample_rate)!==24000)
    throw Error('Probe, stream identity or selected decode failed for '+codec);
  };
  await probe(file,'pcm_s16le');
  const transformed=await deriveMediaArtifact({file,output,ffmpeg,mode:'transcode',streamIndices:[0],videoCodec:'ffv1',audioCodec:'flac',
   acknowledgeTransform:true,maxInputBytes:1048576,maxDerivativeBytes:1048576,timeoutMs:20000});
  if(transformed.state!=='complete'||transformed.source.sha256!==digest(source))throw Error('Media transformation failed');
  await probe(output,'flac');
  const fd=await open(output,'r');
  try{
   const r=spawnSync(ffmpeg,['-hide_banner','-nostdin','-v','error','-xerror','-protocol_whitelist','fd',
    '-format_whitelist','flac','-i','fd:','-map','0:0','-f','s16le','-'],
    {stdio:[fd.fd,'pipe','pipe'],timeout:10000,killSignal:'SIGKILL',windowsHide:true,maxBuffer:65536});
   if(r.status!==0||!r.stdout.equals(pcm))throw Error('Decoded PCM differs from the original sample');
  }finally{await fd.close();}
  await identifyOperatorPair(paths,owner,{tools});
  return {kind:'devaiaye-media-qualification',schema:1,platform:mediaPlatform,owner,build,paths,tools,licenses,
    checkedAt:new Date().toISOString(),tests:{protocol:'fd',decode:true,pcmRoundTrip:true,sampleSHA256:digest(pcm),
      samples:pcm.length/2},scope:'This local pair and PCM/FLAC operation only. Check the requested codec and container separately.'};
 }finally{await rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:120});}
}

export async function createPairReceipt(paths,owner,file){
 if(!path.isAbsolute(file)||!file.endsWith('.json'))throw Error('Use an absolute, new .json receipt path');
 const dir=await realpath(path.dirname(file));
 if(path.relative(dir,path.dirname(file))!=='')throw Error('Use a physical output directory');
 const part=path.join(dir,'.devaiaye-pair-'+randomUUID()+'.tmp');
 const candidate=await proveMediaPair(paths,owner);
 const fd=await open(part,'wx',0o600);
 try{
  try{await fd.writeFile(JSON.stringify(candidate,null,2)+'\n');await fd.sync();}finally{await fd.close();}
  await readOperatorPair(part);
  await link(part,file);
 }finally{await unlink(part);}
 return candidate;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [owner,ffmpeg,ffprobe,out,...extra]=process.argv.slice(2);
 if(!out||extra.length)throw Error('Usage: node tools/qualify-media.mjs OWNER ABS_FFMPEG ABS_FFPROBE NEW_ABS_RECEIPT.json');
 const result=await createPairReceipt({ffmpeg,ffprobe},owner,out);
 console.log(JSON.stringify({state:'qualified-not-selected',owner:result.owner,build:result.build,tests:result.tests,
   selection:'Use DEVAIAYE_MEDIA_PAIR with this trusted receipt for new processes. Use managed to restore the private pair.'}));
}
