import path from 'node:path';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {lstat,realpath,open} from 'node:fs/promises';
import {readBoundedJSON} from './bounded-json.mjs';

export const mediaOwners=['winget','homebrew','macports','distro','operator'];
const platform=process.platform+'-'+process.arch;
const names=['ffmpeg','ffprobe'];
const changed=()=>Object.assign(Error('Changed or unqualified media selection. Recheck both absolute targets with qualify-media.mjs or select the managed pair explicitly.'),
 {code:'MEDIA_PAIR_CHANGED',dispatch:'not-attempted',effectUnknown:false});
const same=(a,b)=>a.isFile()&&b.isFile()&&['dev','ino','size','mtimeNs','ctimeNs','uid','mode'].every(k=>a[k]===b[k]);
const physical=p=>typeof p==='string'&&path.isAbsolute(p)&&!p.includes('\0')&&p.length<=4096&&
 (process.platform!=='win32'||/^[a-z]:[\\/][^:]+$/i.test(p));
const below=(dir,p)=>{
 const r=path.relative(dir,p);
 return !!r&&!path.isAbsolute(r)&&!r.startsWith('..'+path.sep)&&r!=='..';
};
const location=(p,real,owner)=>{
 const direct=path.relative(p,real)==='';
 if(owner==='winget'){
  return process.platform==='win32'&&[process.env.ProgramFiles,process.env.ProgramW6432,
   process.env.LOCALAPPDATA&&path.join(process.env.LOCALAPPDATA,'Microsoft')].filter(physical)
   .some(base=>below(path.join(base,'WinGet','Packages'),real)&&
    (direct||path.relative(path.join(base,'WinGet','Links'),path.dirname(p))===''));
 }
 if(owner==='homebrew')return process.platform!=='win32'&&['/opt/homebrew','/usr/local','/home/linuxbrew/.linuxbrew'].some(
  base=>below(path.join(base,'Cellar'),real)&&(direct||path.dirname(p)===path.join(base,'bin')));
 if(owner==='macports')return process.platform==='darwin'&&underOpt(real)&&direct;
 if(owner==='distro')return process.platform==='linux'&&below('/usr',real)&&direct;
 return direct&&owner==='operator';
};
const underOpt=p=>below('/opt/local',p);

export function nativeImageMatches(bytes,os=process.platform,arch=process.arch){
 if(!Buffer.isBuffer(bytes)||bytes.length<64||!['x64','arm64'].includes(arch))return false;
 const arm=arch==='arm64';
 if(os==='win32'){
  const pos=bytes.readUInt32LE(60);
  return bytes.toString('latin1',0,2)==='MZ'&&pos>=64&&pos+6<=bytes.length&&
    bytes.readUInt32LE(pos)===0x4550&&bytes.readUInt16LE(pos+4)===(arm?0xaa64:0x8664);
 }
 if(os==='linux')return bytes.readUInt32BE(0)===0x7f454c46&&bytes[4]===2&&bytes[5]===1&&bytes.readUInt16LE(18)===(arm?183:62);
 if(os!=='darwin')return false;
 const magic=bytes.readUInt32BE(0),cpu=arm?0x0100000c:0x01000007;
 if(magic===0xcffaedfe)return bytes.readUInt32LE(4)===cpu;
 if(![0xcafebabe,0xcafebabf].includes(magic))return false;
 const count=bytes.readUInt32BE(4),step=magic===0xcafebabe?20:32;
 if(count>16||8+count*step>bytes.length)return false;
 return Array.from({length:count},(_,i)=>bytes.readUInt32BE(8+step*i)).includes(cpu);
}

export async function inspectMediaBinary(file,expected,{deadline}={}){
 if(!physical(file)||path.relative(file,await realpath(file))!=='')throw changed();
 const before=await lstat(file,{bigint:true});
 if(!before.isFile()||before.size<64n||before.size>512n*1024n*1024n||
    (process.platform!=='win32'&&((before.mode&2n)!==0n||(before.mode&73n)===0n)))throw changed();
 const handle=await open(file,constants.O_RDONLY|(constants.O_NONBLOCK??0)|(constants.O_NOFOLLOW??0));
 let primary;
 try{
  if(!same(before,await handle.stat({bigint:true})))throw changed();
  const hash=createHash('sha256');
  const buf=Buffer.alloc(1024*1024);
  let position=0;
  while(position<Number(before.size)){
   deadline?.remaining();
   const n=Math.min(buf.length,Number(before.size)-position);
   const {bytesRead}=await handle.read(buf,0,n,position);
   if(bytesRead===0||position===0&&!nativeImageMatches(buf.subarray(0,bytesRead)))throw changed();
   position+=bytesRead;
   hash.update(buf.subarray(0,bytesRead));
  }
  const sha256=hash.digest('hex');
  if(!same(before,await handle.stat({bigint:true}))||!same(before,await lstat(file,{bigint:true}))||
    expected!==undefined&&expected!==sha256)throw changed();
  return {sha256,bytes:position,arch:process.arch,uid:process.platform==='win32'?null:String(before.uid)};
 }catch(e){primary=e;throw e;}finally{
  try{await handle.close();}catch(e){if(!primary)throw e;primary.cleanupCode=e.code;}
 }
}

export async function identifyOperatorPair(paths,owner,receipt,options={}){
 if(!mediaOwners.includes(owner))throw changed();
 const tools={};
 for(const name of names){
  const source=paths?.[name];
  if(!physical(source))throw changed();
  const target=await realpath(source);
  const base=name+(process.platform==='win32'?'.exe':'');
  if(!physical(target)||path.basename(source).toLowerCase()!==base||path.basename(target).toLowerCase()!==base||
   !location(source,target,owner))throw changed();
  const record=receipt?.tools?.[name];
  if(receipt&&(!record||record.target!==target||record.source!==source||!/^[a-f0-9]{64}$/.test(record.sha256)))throw changed();
  const identity=await inspectMediaBinary(target,record?.sha256,options);
  if(process.platform!=='win32'&&identity.uid!=='0'&&identity.uid!==String(process.getuid()))throw changed();
  if(receipt&&(record.bytes!==identity.bytes||record.uid!==identity.uid||record.arch!==identity.arch))throw changed();
  tools[name]={source,target,...identity};
 }
 if(path.dirname(tools.ffmpeg.target)!==path.dirname(tools.ffprobe.target)||tools.ffmpeg.uid!==tools.ffprobe.uid||
   tools.ffmpeg.sha256===tools.ffprobe.sha256)throw changed();
 return tools;
}

// Keep the full build identifier. The pinned macOS distributor sets the
// literal HTTPS suffix via --extra-version. It is data, never a request.
function knownMediaBuild(value){
 return typeof value==='string'&&value.length<=140&&
   (/^[a-zA-Z0-9_.:+~-]+$/.test(value)||/^\d+(?:\.\d+){1,2}-https:\/\/www\.martin-riedl\.de$/.test(value));
}
export function parseMediaBuild(name,line,expected){
 const fields=typeof line==='string'&&!/[\r\n]/.test(line)?line.split(/[ \t]+/,3):[];
 if(!names.includes(name)||fields[0]!==name||fields[1]!=='version'||!knownMediaBuild(fields[2]))
  throw Object.assign(Error('Missing or unsupported media build identifier'),{code:'MEDIA_BUILD_UNKNOWN'});
 if(expected!==undefined&&expected!==fields[2])
  throw Object.assign(Error('FFmpeg and ffprobe do not report the same build'),{code:'MEDIA_BUILD_MISMATCH'});
 return fields[2];
}

export async function readOperatorPair(file,options={}){
 if(!physical(file))throw changed();
 try{
  const data=await readBoundedJSON(file,{maxBytes:32768,maxDepth:8,maxNodes:160});
  if(data.kind!=='devaiaye-media-qualification'||data.schema!==1||data.platform!==platform||
    data.tests?.pcmRoundTrip!==true||data.tests?.protocol!=='fd'||data.tests?.decode!==true||
    data.tests?.samples!==4800||data.tests?.sampleSHA256!=='6162d4ef8cec9e36ef5baae8c2cd88080c0a212cb58a3e7470f620511a95e573'||
    typeof data.checkedAt!=='string'||new Date(data.checkedAt).toISOString()!==data.checkedAt||
    names.some(name=>!['GPL','LGPL','inspect -L'].includes(data.licenses?.[name]?.family)||
      !/^[a-f0-9]{64}$/.test(data.licenses?.[name]?.outputSha256))||
    !knownMediaBuild(data.build))throw changed();
  const tools=await identifyOperatorPair(data.paths,data.owner,data,options);
  return {owner:data.owner,build:data.build,checkedAt:data.checkedAt,licenses:data.licenses,tools};
 }catch(e){
  if(e.code==='MEDIA_TOOL_TIMEOUT'||e.code==='MEDIA_PAIR_CHANGED')throw e;
  throw Object.assign(changed(),{causeCode:e.code});
 }
}
