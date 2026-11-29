import {readSync} from 'node:fs';
import {createRequire} from 'node:module';
import {parentPort,workerData} from 'node:worker_threads';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {Reader,ZipReader}=require('@zip.js/zip.js');
const {fd,size,limits}=workerData;
const limitError=()=>Object.assign(Error('Trace ZIP exceeds the preflight budget'),{code:'TRACE_ZIP_LIMIT'});
const badSize=n=>!Number.isSafeInteger(n)||n<0;

class OpenFileReader extends Reader {
 constructor(){
  super(fd);
  this.size=size;
 }
 readUint8Array(offset,length){
  if(badSize(offset)||badSize(length)||offset>size||length>limits.maxReadBytes)throw limitError();
  const bytes=Buffer.allocUnsafe(Math.min(length,size-offset));
  let used=0;
  while(used<bytes.length){
   const count=readSync(fd,bytes,used,bytes.length-used,offset+used);
   if(!count)throw Error('Trace changed while reading');
   used+=count;
  }
  return bytes;
 }
}

async function inspectZip(){
 const reader=new ZipReader(new OpenFileReader(),{
  strictness:'strict',checkOverlappingEntry:true,checkCrc32:true,useWebWorkers:false
 });
 let entries=0,declaredBytes=0,decodedBytes=0,highExpansionEntries=0;
 try{
  for await(const entry of reader.getEntriesGenerator()){
   const {uncompressedSize,compressedSize}=entry;
   if(++entries>limits.maxEntries||badSize(uncompressedSize)||badSize(compressedSize)||
      uncompressedSize>limits.maxEntryBytes||uncompressedSize>limits.maxDecodedBytes-declaredBytes)
    throw limitError();
   declaredBytes+=uncompressedSize;
   if(uncompressedSize>Math.max(compressedSize,1)*100&&uncompressedSize>=1048576)highExpansionEntries++;
   if(entry.encrypted)throw Object.assign(Error('Encrypted trace ZIP entries are unsupported'),{code:'TRACE_ZIP_UNSUPPORTED'});
   if(entry.directory&&uncompressedSize!==0)throw Error('ZIP directory entry contains data');
   let entryBytes=0;
   await entry.getData(new WritableStream({write(chunk){
    entryBytes+=chunk.byteLength;
    decodedBytes+=chunk.byteLength;
    if(entryBytes>uncompressedSize||entryBytes>limits.maxEntryBytes||decodedBytes>limits.maxDecodedBytes)
     throw limitError();
   }}));
   if(entryBytes!==uncompressedSize)throw Error('Decoded ZIP entry length differs from its declared length');
  }
  if(!entries)throw Error('Empty trace ZIP');
  return {entries,decodedBytes,highExpansionEntries};
 }finally{await reader.close();}
}

try{
 parentPort.postMessage({ok:true,...await inspectZip()});
}catch(error){
 const code=['TRACE_ZIP_LIMIT','TRACE_ZIP_UNSUPPORTED'].includes(error.code)?error.code:'TRACE_ZIP_INVALID';
 parentPort.postMessage({ok:false,code});
}
