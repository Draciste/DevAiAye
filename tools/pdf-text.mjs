// Called only inside the bounded artifact worker. No URL/remote fetch,
// viewer JavaScript, form activation, or automatic OCR. Rendering is opt-in.
import {sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function inspectPdfPage(data,options){
 const {kind='pdf-text',page=1,maxItems,maxOutputBytes,continuation,reference,fileHash}=options;
 const base={kind,page,representation:kind==='pdf-image'?'Requested page rendering':'PDF text items in extraction order, not a visual or accessibility reading order'};
 const unread=(reason,next='Review the exact authorized file with a compatible local reader.')=>
  ({...base,state:'unread',reason,next,text:null});
 if(!data.subarray(0,5).equals(Buffer.from('%PDF-')))return unread('invalid-signature');
 let api;
 try{api=await import('../runtime/node_modules/pdfjs-dist/legacy/build/pdf.mjs');}
 catch{return unread('reader-unavailable','Check the local Mozilla PDF.js installation. No content was read.');}
 // The header check and the decoder see the same bounded byte snapshot.
 const task=api.getDocument({
  data:new Uint8Array(data),stopAtErrors:true,isEvalSupported:false,useSystemFonts:false,
  enableXfa:false,useWorkerFetch:false,useWasm:false,disableFontFace:true,
  ...(kind==='pdf-image'?{
   standardFontDataUrl:fileURLToPath(new URL('../runtime/node_modules/pdfjs-dist/standard_fonts/',import.meta.url)).split(sep).join('/'),
   cMapUrl:fileURLToPath(new URL('../runtime/node_modules/pdfjs-dist/cmaps/',import.meta.url)).split(sep).join('/'),
   cMapPacked:true,maxImageSize:12000000,canvasMaxAreaInBytes:48000000}:{}),
  disableAutoFetch:true,disableStream:true,disableRange:true,verbosity:0
 });
 try{
  const doc=await task.promise;
  base.pages=doc.numPages;
  base.reader={name:'Mozilla PDF.js',version:api.version};
  const permission=await doc.getPermissions();
  if(permission!==null){
   // Current PDF.js returns a Set. Older readers exposed an array. An
   // unrecognized representation cannot establish permission to copy.
   const copy=api.PermissionFlag?.COPY;
   const allowed=Number.isSafeInteger(copy)&&(permission instanceof Set?
    permission.has(copy):Array.isArray(permission)&&permission.includes(copy));
   if(!allowed)return unread('copy-permission-unavailable','Review the document permissions with its owner.');
  }
  if(page>doc.numPages)return unread('page-out-of-range','Select a one-based page in this document.');
  if(continuation?.reader&&continuation.reader!==api.version)
   return unread('reader-changed','Start this page again with the installed reader.');
  const offset=continuation?.item??0;
  if(reference||continuation||kind==='pdf-image'){
   let embeddedLabel=null;
   if(doc.numPages<=20000){
    const labels=await doc.getPageLabels().catch(()=>null);
    const value=labels?.[page-1];
    if(typeof value==='string'&&value.length<=128)embeddedLabel=value.toWellFormed();
   }
   base.citation={sha256:fileHash,physicalPage:page,pageFragment:'#page='+page,embeddedLabel,firstItem:offset,
    ...(reference?{caller:reference}:{}),relationship:'Printed label, image ID and viewer index are independent caller claims. Verify visually on this page.'};
  }
  const selected=await doc.getPage(page);
  if(kind==='pdf-image')return await (await import('./local-image.mjs')).renderPage(doc,selected,options,base,api);
  const reader=selected.streamTextContent({includeMarkedContent:false,disableNormalization:true}).getReader();
  const chunks=[],costs=[];
  let limit=null,quotedBytes=0,seen=0,earlierContent=false;
  try{
   outer:for(;;){
    const part=await reader.read();
    if(part.done)break;
    for(const entry of part.value.items){
     if(typeof entry.str!=='string')continue;
     if(seen++<offset){earlierContent||=!!entry.str.trim();continue;}
     if(chunks.length>=maxItems){limit='maxItems';break outer;}
     const chunk=entry.str.toWellFormed()+(entry.hasEOL?'\n':'');
     // Each well-formed chunk can be escaped independently. Re-encoding
     // the whole prefix per item exhausted the worker budget on long pages.
     const cost=Buffer.byteLength(JSON.stringify(chunk))-2;
     if(quotedBytes+cost>maxOutputBytes){
      limit='maxOutputBytes';break outer;
     }
     quotedBytes+=cost;
     chunks.push(chunk);
     costs.push(cost);
    }
   }
  }finally{
   // PDF.js validates the cancellation reason before marking the stream
   // cancelled. An absent reason can leave a producer writing after close.
   try{if(limit)await reader.cancel(new Error('Text item or byte limit reached'));}
   finally{reader.releaseLock();selected.cleanup();}
  }
  const removeLast=()=>{chunks.pop();quotedBytes-=costs.pop();};
  if(offset&&seen<=offset)return unread('invalid-continuation','No item at that offset. Recheck the page, file and reader.');
  if(!limit){
   const items=chunks.length,text=chunks.join('');
   if(!text.trim()&&!earlierContent)return {...unread('no-extractable-text','Check page rendering and apply authorized local OCR to this page if appropriate. No automatic OCR was performed.'),items};
   const result={...base,state:'text-observed',items,text,scope:'selected page only',
    limits:'Embedded text may differ from painted content, hidden layers, figures, tables or scans. Check consequential claims against the page.'};
   if(Buffer.byteLength(JSON.stringify(result))<=maxOutputBytes)return result;
   limit='maxOutputBytes';
   removeLast();
  }
  // Only release whole items. Measure the partial metadata once, then
  // adjust the digit count and the escaped text length in constant time.
  const partial={...base,state:'partial',items:0,text:'',limit,
   next:'Increase the named bound. Missing text is inconclusive.'};
  const fixed=()=>Buffer.byteLength(JSON.stringify(partial))-1;
  let overhead=fixed();
  while(chunks.length&&overhead+String(chunks.length).length+quotedBytes>maxOutputBytes){
   if(partial.limit!=='maxOutputBytes'){partial.limit='maxOutputBytes';overhead=fixed();}
   removeLast();
  }
  const text=chunks.join('');
  const value={...partial,items:chunks.length,text:chunks.length?text:null};
  if(chunks.length&&fileHash&&offset+chunks.length<=1000000){
   const next={...value,continuation:{page,sha256:fileHash,item:offset+chunks.length,reader:api.version},
    next:'Continue on this same physical page and source with the returned continuation. Text order can mix columns.'};
   if(Buffer.byteLength(JSON.stringify(next))<=maxOutputBytes)return next;
  }
  return value;
 }catch(e){
  if(e?.name==='PasswordException')return unread('password-required','Use an authorized unlocked copy. Do not send credentials.');
  return unread('reader-failed');
 }finally{await task.destroy().catch(()=>{});}
}
