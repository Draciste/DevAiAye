// Pin and verify model bytes separately from the JS engine. Use a fixed local
// directory. Verify the model in the engine before giving it the image.
import {createHash,randomUUID} from 'node:crypto';
import {lstat,open,mkdir,realpath,link,unlink} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {stateBase} from './update/core.mjs';
export const modelRevision='87416418657359cb625c412a48b6e1d6d41c29bd';
const pins={
 ces:[3795684,'934bcaf97ef3348413263331131c9fa7f55f30db333c711929c124fb635f7e1b'],
 eng:[4113088,'7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2']
};
export const languages=Object.freeze(Object.keys(pins));
export const modelSources=()=>languages.map(language=>({language,bytes:pins[language][0],sha256:pins[language][1],
 url:'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/'+modelRevision+'/'+language+'.traineddata'}));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function filename(code,create){
 if(!Object.hasOwn(pins,code))throw Error('Unsupported language');
 const base=stateBase();
 if(create)await mkdir(base,{recursive:true,mode:0o700});
 const dir=join(await realpath(base),'ocr-'+modelRevision);
 if(/^[\\/]{2}/.test(dir))throw Error('Local OCR path required');
 if(create)await mkdir(dir,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 const s=await lstat(dir);
 if(!s.isDirectory()||s.isSymbolicLink()||await realpath(dir)!==dir||
   (process.getuid&&(s.uid!==process.getuid()||(s.mode&0o022))))throw Error('Unsupported OCR directory');
 return join(dir,code+'.traineddata');
}
export async function readModel(code){
 const file=await filename(code,false);
 const [n,checksum]=pins[code];
 const s=await lstat(file);
 if(s.isSymbolicLink()||!s.isFile()||s.size!==n)throw Error('Unexpected OCR model');
 const handle=await open(file,'r');
 try{
  const bytes=Buffer.alloc(n+1);let k=0;
  while(k<bytes.length){
   const {bytesRead}=await handle.read(bytes,k,bytes.length-k,k);
   if(!bytesRead)break;k+=bytesRead;
  }
  if(k!==n||sha(bytes.subarray(0,n))!==checksum)throw Error('OCR model verification failed');
  return {code,dir:dirname(file),checksum};
 }finally{await handle.close();}
}
export async function ensureModel(code,request=fetch){
 const path=await filename(code,true);
 const [n,checksum]=pins[code];
 const check=async()=>({code,sha256:(await readModel(code)).checksum,bytes:n,revision:modelRevision});
 try{return await check();}catch(e){if(e.code!=='ENOENT')throw e;}
 const response=await request(modelSources().find(item=>item.language===code).url,
  {redirect:'error',credentials:'omit',signal:AbortSignal.timeout(60000)});
 if(response.status!==200||response.redirected)throw Error('OCR data download unavailable');
 const pieces=[];let count=0;
 for await(const part of response.body){
  if((count+=part.byteLength)>n)throw Error('Unexpected OCR data length');
  pieces.push(part);
 }
 const bytes=Buffer.concat(pieces);
 if(count!==n||sha(bytes)!==checksum)throw Error('Unverified OCR data');
 const tmp=path+'.'+randomUUID()+'.tmp';
 const f=await open(tmp,'wx',0o600);
 try{
  try{await f.writeFile(bytes);await f.sync();}finally{await f.close();}
  await link(tmp,path).catch(e=>{if(e.code!=='EEXIST')throw e;});
 }finally{await unlink(tmp);}
 return check();
}
