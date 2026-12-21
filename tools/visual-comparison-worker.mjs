import {parentPort,workerData} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readBounded061} from './read061-diagnostic.mjs';
import {preflightPNG067} from './png-defense067.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {PNG}=require('pngjs');
const {default:pixelmatch}=await import('../runtime/node_modules/pixelmatch/index.js');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

async function compare(options){
 const {baseline,current,baselineEvidence,currentEvidence,maxBytes,maxPixels,threshold,includeAA,exactRGBA}=options;
 const a=await readBounded061(baseline,maxBytes),b=await readBounded061(current,maxBytes);
 for(const [receipt,bytes] of [[baselineEvidence,a],[currentEvidence,b]]){
  if(receipt&&(receipt.bytes!==bytes.length||receipt.sha256!==hash(bytes)))throw Error('Capture bytes do not match the audit receipt');
 }
 const limits={maxPixels,maxBytes};
 const first=await preflightPNG067(a,limits),second=await preflightPNG067(b,limits);
 const pngPreflight={baseline:first,current:second};
 const {width,height}=first;
 if(width!==second.width||height!==second.height)
  return {state:'dimension-mismatch',baseline:{width,height},current:{width:second.width,height:second.height},pngPreflight};

 // RGBA inputs, diff, encoder working buffers, filtered image copies and transfer.
 // V8 worker heap limits alone do not bound native Buffer/ArrayBuffer memory.
 const estimatedBytes=a.length+b.length+2*(first.filteredBytes+second.filteredBytes)+24*width*height;
 const budget=512*1024*1024;
 if(estimatedBytes>budget)throw Object.assign(Error('PNG comparison exceeds the working-memory budget; use smaller captures or compare individual regions'),{
  code:'VISUAL_COMPARISON_MEMORY_LIMIT',diagnostic:{estimatedBytes,limitBytes:budget,estimate:true}
 });
 let repeats;
 if(options.stability){
  const region=options.stability.region??{x:0,y:0,width,height};
  if(region.width>width-region.x||region.height>height-region.y)throw Error('Comparison region outside image');
  // Refuse the full four-frame peak before decoding any of the inputs.
  let peak=estimatedBytes;
  const samples=[];
  for(const path of [options.stability.baselineRepeat,options.stability.currentRepeat]){
   const bytes=await readBounded061(path,maxBytes);
   const meta=await preflightPNG067(bytes,limits);
   if(width!==meta.width||height!==meta.height)return {state:'dimension-mismatch',repeat:samples.length,actual:meta,pngPreflight};
   peak+=bytes.length+2*meta.filteredBytes+8*width*height;
   if(peak>budget)throw Object.assign(Error('Repeat captures exceed working-memory budget'),{code:'VISUAL_COMPARISON_MEMORY_LIMIT'});
   samples.push(bytes);
  }
  repeats={samples,region};
 }
 const aPixels=PNG.sync.read(a).data,bPixels=PNG.sync.read(b).data;
 let stability;
 if(repeats){
  const {region,samples}=repeats;
  const [a2,b2]=samples.map(bytes=>PNG.sync.read(bytes).data);
  const same=(l,r,i)=>l[i]===r[i]&&l[i+1]===r[i+1]&&l[i+2]===r[i+2]&&l[i+3]===r[i+3];
  let changed=0,unstable=0;
  for(let y=region.y;y<region.y+region.height;y++)for(let x=region.x;x<region.x+region.width;x++){
   const i=(y*width+x)*4;
   if(!same(aPixels,a2,i)||!same(bPixels,b2,i))unstable++;
   else if(!same(aPixels,bPixels,i))changed++;
  }
  const pixels=region.width*region.height;
  stability={region,pixels,stableChangedPixels:changed,unstablePixels:unstable,stableUnchangedPixels:pixels-changed-unstable,
   state:changed?'stable-change-observed':unstable?'inconclusive':'no-change-observed',
   scope:'Exact RGBA at sampled times only. Repeated animation phases, source identity and application effects are not verified.'};
 }
 const diff=new PNG({width,height});
 const changedPixels=pixelmatch(aPixels,bPixels,diff.data,width,height,{threshold,includeAA});
 let exactChangedPixels=null;
 if(exactRGBA){
  exactChangedPixels=0;
  for(let i=0;i<aPixels.length;i+=4){
   if(aPixels[i]!==bPixels[i]||aPixels[i+1]!==bPixels[i+1]||aPixels[i+2]!==bPixels[i+2]||aPixels[i+3]!==bPixels[i+3])exactChangedPixels++;
  }
 }
 const encoded=PNG.sync.write(diff);
 if(encoded.length>maxBytes)throw Error('Diff exceeds maxBytes');
 return {state:'compared',stability,width,height,changedPixels,exactChangedPixels,pngPreflight,bytes:Uint8Array.from(encoded)};
}

try{
 const result=await compare(workerData);
 parentPort.postMessage({ok:true,result},result.bytes?[result.bytes.buffer]:[]);
}catch(error){
 const {code,defense,diagnostic,reason}=error;
 parentPort.postMessage({ok:false,message:error.message,details:{code,defense,diagnostic,reason}});
}
