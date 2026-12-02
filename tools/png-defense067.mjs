import {crc32,createInflate} from 'node:zlib';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {dataError066} from './data-boundary066.mjs';

const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const formats={0:{channels:1,depths:[1,2,4,8,16]},2:{channels:3,depths:[8,16]},3:{channels:1,depths:[1,2,4,8]},4:{channels:2,depths:[8,16]},6:{channels:4,depths:[8,16]}};
const passes=[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]];
const bad=reason=>{const e=new Error('PNG preflight rejected: '+reason);e.code='PNG_PREFLIGHT_REJECTED';e.defense={state:'processing-stopped',control:'png-preflight',scope:'selected-PNG',reason,maliciousIntent:'not-established'};e.diagnostic={kind:'png-defense067',state:'rejected',phase:'artifact',reason,next:'Inspect or replace the selected PNG; reconcile any prior effects before retrying.'};return e;};
const count=(size,start,step)=>size<=start?0:Math.ceil((size-start)/step);
export function pngFilteredBytes067(width,height,depth,channels,interlace){
 const row=(w,h)=>w&&h?h*(1+Math.ceil(w*depth*channels/8)):0;
 return interlace?passes.reduce((n,[x,y,dx,dy])=>n+row(count(width,x,dx),count(height,y,dy)),0):row(width,height);
}
export function inspectPNGChunks067(input,{maxPixels=16000000,maxBytes=33554432,maxChunks=65536,checkCRC=false}={}){
 if(!Buffer.isBuffer(input)||!Number.isSafeInteger(maxPixels)||maxPixels<1||maxPixels>64000000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>67108864||!Number.isSafeInteger(maxChunks)||maxChunks<1||maxChunks>65536)throw bad('invalid-input-or-budget');
 if(input.length>maxBytes)throw dataError066('bytes-budget',{phase:'artifact',limit:maxBytes,observed:input.length});
 if(input.length<33||!input.subarray(0,8).equals(signature))throw bad('signature-or-short-header');
 let pos=8,chunks=0,width,height,depth,colorType,interlace,expected=0,idatBytes=0,hasIHDR=false,hasIDAT=false,idatEnded=false,hasIEND=false,hasPLTE=false,hasTRNS=false;const parts=[];
 while(pos<input.length){
  if(++chunks>maxChunks)throw bad('chunk-count-budget');
  if(input.length-pos<12)throw bad('truncated-chunk');
  const length=input.readUInt32BE(pos),type=input.toString('ascii',pos+4,pos+8),end=pos+12+length;
  if(length>0x7fffffff||end>input.length)throw bad('chunk-length');
  if(!input.subarray(pos+4,pos+8).every(c=>c>=65&&c<=90||c>=97&&c<=122))throw bad('invalid-chunk-type');
  if(checkCRC&&crc32(input.subarray(pos+4,end-4))!==input.readUInt32BE(end-4))throw bad('chunk-crc');
  if(!hasIHDR&&type!=='IHDR')throw bad('ihdr-not-first');
  if(hasIDAT&&type!=='IDAT')idatEnded=true;
  if(type==='IHDR'){
   if(hasIHDR||length!==13)throw bad('duplicate-or-invalid-ihdr');hasIHDR=true;
   width=input.readUInt32BE(pos+8);height=input.readUInt32BE(pos+12);depth=input[pos+16];colorType=input[pos+17];interlace=input[pos+20];const format=formats[colorType];
   if(!width||!height||width>0x7fffffff||height>0x7fffffff||width*height>maxPixels){
    const e=bad('dimensions-exceed-maxPixels');
    Object.assign(e.diagnostic,{width,height,limit:maxPixels});throw e;
   }
   if(!format||!format.depths.includes(depth)||input[pos+18]!==0||input[pos+19]!==0||![0,1].includes(interlace))throw bad('unsupported-ihdr');
   expected=pngFilteredBytes067(width,height,depth,format.channels,interlace);
   // A scanline costs at most 8 bytes per pixel plus its filter byte. Empty
   // Adam7 passes cost nothing, so 9 * maxPixels includes very narrow images.
   if(!Number.isSafeInteger(expected)||expected<1||expected>9*maxPixels)throw bad('filtered-size-budget');
  }else if(type==='PLTE'){
   if(hasPLTE||hasIDAT||length===0||length>768||length%3)throw bad('invalid-palette');hasPLTE=true;
  }else if(type==='tRNS'){
   if(hasTRNS||hasIDAT||length>(colorType===3?256:colorType===2?6:colorType===0?2:0)||(colorType===2&&length!==6)||(colorType===0&&length!==2))throw bad('invalid-transparency');hasTRNS=true;
  }else if(type==='gAMA'&&length!==4)throw bad('invalid-gamma');
  else if(type==='IDAT'){
   if(idatEnded)throw bad('nonconsecutive-idat');hasIDAT=true;idatBytes+=length;if(idatBytes>maxBytes)throw dataError066('bytes-budget',{phase:'artifact',limit:maxBytes,observed:idatBytes});parts.push(input.subarray(pos+8,pos+8+length));
  }else if(type==='IEND'){
   if(length!==0||!hasIDAT)throw bad('invalid-iend');hasIEND=true;pos=end;break;
  }
  pos=end;
 }
 if(!hasIEND||pos!==input.length||!idatBytes)throw bad('missing-iend-or-trailing-data');
 return {width,height,depth,colorType,interlace,expected,idatBytes,chunks,parts};
}

// Streaming pre-decompression is deliberate: pngjs 7.0.0 uses an unbounded inflateSync
// for Adam7. This is an output bound, not a bound on CPU, RSS or native code.
export async function preflightPNG067(input,options){
 const {width,height,depth,colorType,interlace,expected,idatBytes,chunks,parts}=inspectPNGChunks067(input,options);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);let expanded=0,limitFailure;
 try{await pipeline(Readable.from(parts),createInflate({chunkSize:65536}),async source=>{for await(const part of source){expanded+=part.length;if(expanded>expected){limitFailure=bad('filtered-size-exceeded');throw limitFailure;}}},{signal:controller.signal});}
 catch(e){const failure=limitFailure??(e?.code==='PNG_PREFLIGHT_REJECTED'?e:bad(controller.signal.aborted?'preflight-deadline':'invalid-compressed-data'));failure.diagnostic.limit=expected;throw failure;}
 finally{clearTimeout(timer);}
 if(expanded!==expected)throw bad('filtered-size-mismatch');
 return {kind:'png-defense067',state:'preflight-passed',width,height,bitDepth:depth,colorType,interlace,filteredBytes:expected,compressedBytes:idatBytes,chunks,method:'streaming-count-only',outputChunkBytes:65536,deadlineMs:30000,meaning:'IDAT expanded to the IHDR-derived size during count-only preflight; this does not validate pixels, CRC, all PNG semantics, total memory, CPU or native decoder safety.'};
}
