import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';

const load=createRequire(new URL('../runtime/package.json',import.meta.url));
export async function inspectRaster(bytes,facts={}){
 const header=bytes.subarray(0,12).toString('hex');
 const mediaType=header.startsWith('89504e470d0a1a0a')?'image/png':
  header.startsWith('ffd8ff')?'image/jpeg':/^52494646.{8}57454250/.test(header)?'image/webp':null;
 const out={kind:'map-image',callerReported:facts,signature:mediaType,interpretation:'unverified'};
 if(!mediaType)return {...out,state:'unsupported-signature'};
 try{
  const sharp=load('sharp');
  const input=sharp(bytes,{limitInputPixels:12000000,failOn:'warning',sequentialRead:true});
  const metadata=await input.metadata();
  if((metadata.pages??1)!==1)return {...out,state:'multiple-images'};
  if(mediaType!=='image/'+metadata.format)return {...out,state:'decoder-mismatch'};
  const {data,info}=await input.ensureAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  if(info.width!==metadata.width||info.height!==metadata.height||info.channels!==4||data.length!==info.width*info.height*4)
   return {...out,state:'incomplete-decode'};
  const compare=type=>!type||type==='other'?'unverified':type===mediaType?'matches':'different';
  return {...out,state:'pixels-decoded',decodedType:mediaType,width:info.width,height:info.height,
   rgbaSha256:createHash('sha256').update(data).digest('hex'),
   request:compare(facts.requestedType),response:compare(facts.responseType),
   suffix:compare({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}[facts.suffix]),
   meaning:'Hash covers decoded RGBA before orientation. Compare layer, extent, CRS, time, scale and version independently.'};
 }catch(e){return {...out,state:e?.code==='MODULE_NOT_FOUND'?'reader-unavailable':'decode-failed-or-out-of-bounds'};}
}
