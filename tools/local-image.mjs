// Called inside the artifact worker only. Decode an authorized local raster
// or a single PDF.js rendering. All geometry uses the decoded source pixels.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createOcrHandoff} from './source-adapters.mjs';
import {readModel,modelRevision} from './ocr-models.mjs';

const runtime=createRequire(new URL('../runtime/package.json',import.meta.url));
const readers=createRequire(new URL('../runtime/readers/package.json',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const validBox=(b,r)=>b&&['x0','y0','x1','y1'].every(k=>Number.isSafeInteger(b[k]))&&
 b.x0>=0&&b.y0>=0&&b.x1<=r.width&&b.y1<=r.height&&b.x1>b.x0&&b.y1>b.y0;
const confidence=v=>Number.isFinite(v)&&v>=0&&v<=100?Math.round(v*100)/100:null;
export function projectOcr(data,r,maxItems){
 const words=[];
 let n=0,invalid=0;
 for(const block of data.blocks??[])for(const para of block.paragraphs??[])for(const line of para.lines??[]){
  for(const w of line.words??[]){
   n++;
   if(!validBox(w.bbox,r)||typeof w.text!=='string'||!w.text.trim()||w.text.length>512||!w.text.isWellFormed()){
    invalid++;continue;
   }
   if(words.length>=maxItems)continue;
   const {x0,y0,x1,y1}=w.bbox;
   words.push({text:w.text,confidence:confidence(w.confidence),sourceBox:{x:r.x+x0,y:r.y+y0,width:x1-x0,height:y1-y0}});
  }
 }
 const score=confidence(data.confidence);
 const uncertain=invalid>0||words.length!==n||score===null||score<80||words.some(w=>w.confidence===null||w.confidence<80);
 return {state:!n?'no-text-observed':uncertain?'uncertain':'candidate',confidence:score,reportedWords:n,
  invalidWords:invalid,truncated:n>maxItems,words,verified:false,
  containsDigits:words.some(w=>/\p{Nd}/u.test(w.text)),
  meaning:'Engine confidence is not calibrated probability. Inspect the crop and verify consequential values independently, especially digits.'};
}
async function recognize(bytes,languages,r,maxItems){
 let engine,models,worker;
 const out={name:'Tesseract.js',languages,modelRevision};
 try{
  engine=readers('tesseract.js');
  out.version=readers('tesseract.js/package.json').version;
 }catch{return {...out,state:'reader-unavailable'};}
 try{models=await Promise.all(languages.map(readModel));}
 catch{return {...out,state:'local-model-missing-or-unverified'};}
 try{
  out.modelDigests=models.map(m=>m.checksum);
  // Tesseract.js 7 initializes in-memory object languages using the data
  // as the name. Use only a verified local path and read back the bytes.
  worker=await engine.createWorker(languages.join('+'),engine.OEM.LSTM_ONLY,
   {langPath:models[0].dir,cacheMethod:'none',gzip:false,errorHandler:()=>{}});
  for(const {code,checksum} of models){
   const {data:model}=await worker.FS('readFile',[code+'.traineddata']);
   if(!(model instanceof Uint8Array)||sha(model)!==checksum)return {...out,state:'loaded-model-mismatch'};
  }
  out.loadedModelsVerified=true;
  const {data}=await worker.recognize(bytes,{},{text:true,blocks:true});
  return {...out,...projectOcr(data,r,maxItems)};
 }catch{return {...out,state:'reader-failed'};}
 finally{await worker?.terminate().catch(()=>{});}
}

export async function inspectImage(bytes,options,meta={}){
 const {kind,fileHash,region,languages,includeImage,maxItems,maxOutputBytes,dimensions}=options;
 const base={kind,...meta,state:'unread'};
 const header=bytes.subarray(0,12).toString('hex');
 if(!/^(?:89504e470d0a1a0a|ffd8ff|52494646.{8}57454250)/.test(header))return {...base,reason:'invalid-image-signature'};
 try{
  const sharp=runtime('sharp'),reader=sharp(bytes,{limitInputPixels:12000000,failOn:'warning',sequentialRead:true});
  const data=await reader.metadata();
  if((data.pages??1)!==1||!['png','jpeg','webp'].includes(data.format))return {...base,reason:'multiple-or-unsupported-images'};
  const {width,height}=data;
  base.dimensions={width,height};
  if(dimensions&&(width!==dimensions.width||height!==dimensions.height))return {...base,reason:'source-dimensions-changed'};
  const r=region??{x:0,y:0,width,height};
  if(r.x+r.width>width||r.y+r.height>height||r.width*r.height>5000000)return {...base,reason:'crop-out-of-bounds'};
  const image=await reader.extract({left:r.x,top:r.y,width:r.width,height:r.height})
   .flatten({background:'#ffffff'}).toColourspace('srgb').png().toBuffer();
  const cropSha256=sha(image);
  const handoff=createOcrHandoff({source:{sha256:fileHash,...(meta.page?{physicalPage:meta.page}:{})},
   dimensions:base.dimensions,region:r,provenance:{format:data.format,cropSha256,
    position:'Before EXIF rotation, rendered PDF rotation applied, white background'}});
  const observed={...base,state:'image-observed',handoff};
  if(languages){
   const {channels}=await sharp(image).stats();
   observed.ocr=channels.every(c=>c.min===c.max)?{state:'uniform-pixels',verified:false,words:[],languages}
    :await recognize(image,languages,r,maxItems);
   handoff.ocrPerformed=Number.isSafeInteger(observed.ocr.reportedWords);
  }
  if(includeImage){
   const b64=Buffer.byteLength(JSON.stringify(observed))+Math.ceil(image.length/3)*4+40;
   if(b64<=maxOutputBytes)observed.pngBase64=image.toString('base64');
   else observed.imageOmitted='maxOutputBytes';
  }
  return observed;
 }catch(e){return {...base,reason:e?.code==='MODULE_NOT_FOUND'?'reader-unavailable':'image-reading-failed'};}
}

export async function renderPage(doc,selected,options,base,api){
 const scale=options.scale??1.5;
 const viewport=selected.getViewport({scale});
 const width=Math.ceil(viewport.width),height=Math.ceil(viewport.height);
 if(![width,height].every(x=>Number.isSafeInteger(x)&&x>0&&x<=12000)||width*height>12000000)
  return {...base,state:'unread',reason:'page-pixel-limit'};
 const factory=doc.canvasFactory;
 if(!factory)return {...base,state:'unread',reason:'rendering-unavailable'};
 const canvas=factory.create(width,height);
 try{
  await selected.render({canvasContext:canvas.context,viewport,annotationMode:api.AnnotationMode.DISABLE,
   background:'white'}).promise;
  return await inspectImage(canvas.canvas.toBuffer('image/png'),options,{...base,scale,rotation:viewport.rotation,
   representation:'Single PDF.js page rendering without interactive annotations. Fonts or painted content may differ from the viewer.'});
 }finally{factory.destroy(canvas);selected.cleanup();}
}
