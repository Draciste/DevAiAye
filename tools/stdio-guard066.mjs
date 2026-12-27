import {Transform} from 'node:stream';
import {types} from 'node:util';
import {parseJSON066,dataError066} from './data-boundary066.mjs';

class GuardedInput066 extends Transform {
 _read(size){
  super._read(size);
  this.resumeFrames?.();
 }
}

// Validate each frame before forwarding it. Pause a multi-frame chunk when the
// readable side applies backpressure. A producer still controls input chunk size.
export function createStdioGuard066({maxBytes=10485760,maxDepth=64,maxNodes=200000,onReject=()=>{},validateMessage,stopOnReject=false}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<128||maxBytes>16777216||typeof stopOnReject!=='boolean'||(validateMessage!==undefined&&typeof validateMessage!=='function'))throw dataError066('invalid-budget');
 let stopped=false,chunks=[],tail=null,tailUsed=0,bytes=0,dropping=false;
 const reject=e=>{if(stopOnReject)stopped=true;try{onReject({code:e.code??'DATA_INVALID',diagnostic:e.diagnostic??{kind:'data-boundary066',phase:'transport',state:'rejected',reason:'invalid-utf8-or-frame'},dispatch:'not-attempted',effectUnknown:false});}catch{}};
 const reset=()=>{chunks=[];tail=null;tailUsed=0;bytes=0;dropping=false;};
 const append=part=>{
  let at=0;
  while(at<part.length){
   if(!tail||tailUsed===tail.length){
    if(tail)chunks.push(tail);
    tail=Buffer.allocUnsafe(Math.min(chunks.length?65536:4096,maxBytes-(bytes-part.length)-at));
    tailUsed=0;
   }
   const n=Math.min(part.length-at,tail.length-tailUsed);
   part.copy(tail,tailUsed,at,at+n);at+=n;tailUsed+=n;
  }
 };
 const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 const frame=()=>{
  if(tailUsed)chunks.push(tail.subarray(0,tailUsed));
  const data=Buffer.concat(chunks,bytes);
  let text;
  try{text=decoder.decode(data);}catch{throw dataError066('invalid-utf8',{phase:'transport'});}
  const value=parseJSON066(text,{maxBytes,maxDepth,maxNodes,decimalRoundTrip:true,phase:'transport'});
  if(validateMessage)try{
   const result=validateMessage(value);
   if(types.isPromise(result))Promise.prototype.then.call(result,undefined,()=>{});
   if(result===false||typeof result?.then==='function')throw Error('Frame validator must complete synchronously');
  }catch{throw dataError066('invalid-rpc-envelope',{phase:'transport'});}
  return Buffer.concat([data,Buffer.from('\n')]);
 };
 const stream=new GuardedInput066({
  transform(chunk,_encoding,callback){
   let start=0;
   const consume=()=>{
    this.resumeFrames=null;
    try{
     while(!stopped&&start<chunk.length){
      const lf=chunk.indexOf(10,start);
      const part=chunk.subarray(start,lf<0?chunk.length:lf);
      start=lf<0?chunk.length:lf+1;
      if(!dropping){
       bytes+=part.length;
       if(bytes>maxBytes){
        reject(dataError066('bytes-budget',{phase:'transport',limit:maxBytes,observed:bytes}));
        reset();dropping=true;
       }else if(part.length)append(part);
      }
      if(lf<0)break;
      let data;
      if(!dropping&&bytes)try{data=frame();}catch(e){reject(e);}
      reset();
      if(data&&!this.push(data)&&start<chunk.length){
       this.resumeFrames=consume;
       return;
      }
     }
     if(stopped)reset();
    }catch(e){reset();reject(e);}
    callback();
   };
   consume();
  },
  flush(callback){if(bytes&&!dropping)reject(dataError066('incomplete-frame',{phase:'transport'}));reset();callback();},
  destroy(error,callback){this.resumeFrames=null;reset();callback(error);}
 });
 stream.bufferStatus067=()=>({bytes,slabs:chunks.length+(tail?1:0),dropping,stopped,maxBytes,readableQueuedBytes:stream.readableLength,scope:'Partial input frame and readable queue; excludes producer chunks and process memory.'});
 return stream;
}
