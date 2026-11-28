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
 const aPixels=PNG.sync.read(a).data,bPixels=PNG.sync.read(b).data;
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
 return {state:'compared',width,height,changedPixels,exactChangedPixels,pngPreflight,bytes:Uint8Array.from(encoded)};
}

try{
 const result=await compare(workerData);
 parentPort.postMessage({ok:true,result},result.bytes?[result.bytes.buffer]:[]);
}catch(error){
 const {code,defense,diagnostic,reason}=error;
 parentPort.postMessage({ok:false,message:error.message,details:{code,defense,diagnostic,reason}});
}
