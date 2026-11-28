import {open,stat} from 'node:fs/promises';
import {constants} from 'node:fs';

export async function readBounded061(file,limit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>134217728)throw Error('Invalid local file limit');
 const target=await stat(file);
 if(!target.isFile()||target.size>limit)throw Error('File exceeds byte limit or is not regular');
 const h=await open(file,constants.O_RDONLY|(constants.O_NONBLOCK??0));
 try{
  const before=await h.stat();
  if(!before.isFile()||before.size>limit||before.dev!==target.dev||before.ino!==target.ino)throw Error('File exceeds byte limit or changed before read');
  const buffer=Buffer.allocUnsafe(before.size+1);
  let used=0;
  while(used<buffer.length){
   const {bytesRead}=await h.read(buffer,used,buffer.length-used,used);
   if(!bytesRead)break;
   used+=bytesRead;
  }
  const after=await h.stat();
  if(used!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)throw Error('File changed while reading or exceeds byte limit');
  return buffer.subarray(0,used);
 }finally{await h.close();}
}
