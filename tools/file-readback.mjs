import {waitForReadInterval} from './read-contract.mjs';
// Called once after selection. Read only the chosen files. Do not construct
// FormData here, since constructing it can itself call application handlers.
export function fileInputState(el){
 const ep=Element.prototype,np=Node.prototype;
 const connected=Object.getOwnPropertyDescriptor(np,'isConnected').get.call(el);
 const valid=el instanceof HTMLInputElement&&el.type==='file'&&connected;
 let disabled=ep.matches.call(el,':disabled'),aria;
 const assigned=Object.getOwnPropertyDescriptor(ep,'assignedSlot')?.get;
 const parent=Object.getOwnPropertyDescriptor(np,'parentElement').get;
 for(let n=el;n;n=assigned?.call(n)??parent.call(n)??np.getRootNode.call(n)?.host){
  const v=ep.getAttribute.call(n,'aria-disabled')?.trim().toLowerCase();
  if(aria===undefined&&(v==='true'||v==='false'))aria=v==='true';
  if(ep.hasAttribute.call(n,'inert'))disabled=true;
 }
 disabled=!!(disabled||aria);
 return {valid,connected,multiple:valid&&el.multiple,directory:valid&&el.webkitdirectory,disabled,
   formContribution:!valid||disabled||!el.form||!el.name?'not-eligible':'eligible-not-confirmed'};
}
export async function inspectSelected(el,q,inspect){
 const list=Array.from(el.files??[]),directory=q.directory;
 const selected=list.slice(0,200).map(x=>({name:x.name,size:x.size,...(directory?{relativePath:x.webkitRelativePath}:{})}));
 const matches=(a,b)=>a<b?-1:a>b?1:0;
 const actual=list.map((f,i)=>({i,key:directory?f.webkitRelativePath.split('/').slice(1).join('/'):f.name,size:f.size}));
 const expected=q.expected.slice();
 if(directory){
  expected.sort((a,b)=>matches(a.relativePath,b.relativePath));
  actual.sort((a,b)=>matches(a.key,b.key));
 }
 const metadataMatched=actual.length===expected.length&&actual.every((it,i)=>it.size===expected[i].size&&it.key===(directory?expected[i].relativePath:expected[i].name));
 let bytesMatched=null;
 if(metadataMatched&&q.bytes){
  try{
   bytesMatched=true;
   for(let i=0;i<actual.length;i++){
    const file=list[actual[i].i],buffer=await file.arrayBuffer();
    if(directory){
     const hash=await crypto.subtle.digest('SHA-256',buffer);
     if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==expected[i].sha256)bytesMatched=false;
    }else{
     const bytes=new Uint8Array(buffer),raw=atob(expected[i].base64);
     if(raw.length!==bytes.length||bytes.some((v,j)=>v!==raw.charCodeAt(j)))bytesMatched=false;
    }
    if(!bytesMatched)break;
   }
  }catch{bytesMatched=null;}
 }
 const state=inspect(el);
 const intact=state.valid&&!state.disabled&&!!state.directory===directory&&list.length===el.files.length&&
  list.every((f,i)=>f===el.files[i])&&String(performance.timeOrigin)===q.document;
 const verified=!!(intact&&metadataMatched&&(!q.bytes||bytesMatched===true));
 return {verified,metadataMatched,bytesMatched,selectionIntact:intact,selected,verification:q.bytes?'bytes':'metadata',
  formContribution:state.formContribution,serverReceipt:'not-checked',...(!verified?{reason:!intact?'input-changed-or-disabled':!metadataMatched?'file-metadata-mismatch':
    bytesMatched===false?'file-bytes-mismatch':'file-bytes-unavailable'}:{})};
}
export function readSelection(input,options,directory){
 const request={bytes:options.verification!=='metadata',directory,document:options.expectedDocument};
 return `await ${input}.evaluate((el,q)=>(${inspectSelected.toString()})(el,q,${fileInputState.toString()}),
 {...${JSON.stringify(request)},expected:${directory?'expected':'f.map(({name,size,base64})=>({name,size,base64}))'}})`;
}

// Resolve the input once. Bind both Playwright and (for folders) the
// extension's CDP reference to the same continuously selected element.
// Never reacquire a replacement by name after sending the command.
export function selectionCode(o,files,folder){
 const J=JSON.stringify,ms=o.directoryTimeoutMs??5000;
 const request=folder?.scoped?`
  const expected=${J(folder.entries)};
  await input.setInputFiles(${J(folder.dest)},{timeout:${ms}});
 `:folder?directoryCommand(o,folder,ms):`
  const f=${J(files.map(({name,size,base64})=>({name,size,base64})))};
  await input.setInputFiles(f.map(x=>({name:x.name,mimeType:'application/octet-stream',buffer:Buffer.from(x.base64,'base64')})));
  if(${(o.settleMs??180)>0})await (${waitForReadInterval.toString()})(${o.settleMs??180});
 `;
 return `
  const blocked=reason=>({verified:false,dispatch:'not-attempted',reason});
  const l=target.locator(${J(o.selector)}),url=target.url();
  let input;
  try{
   const preflight=async()=>{
    const r=await l.evaluateAll((nodes,{input,url,documentId})=>{
     if(String(performance.timeOrigin)!==documentId||location.href!==url)return 'document-changed';
     if(nodes.length!==1)return 'input-not-unique';
     if(nodes[0]!==input)return 'input-replaced';
     const meta=(${fileInputState.toString()})(input);
     if(!meta.valid||!!meta.directory!==${!!folder}||(!meta.multiple&&${folder?0:files.length}>1))return 'unsupported-file-input';
     return meta.disabled?'file-input-disabled':null;
    },{input,url,documentId:${J(o.expectedDocument)}});
    return r;
   };
   try{
    [input]=await l.first().elementHandles();
    if(!input)return blocked('input-not-unique');
    const reason=await preflight();
    if(reason)return blocked(reason);
   }catch{return blocked('input-unavailable');}
   ${request}
   const details=${J(folder?{method:folder.scoped?'Playwright setInputFiles':'CDP DOM.setFileInputFiles',eventDelivery:'not verified'}:{settleMs:o.settleMs??180})};
   const end=Date.now()+${folder?ms:0};
   do{
    let selected;
    try{
     selected=${readSelection('input',o,!!folder)};
     const same=await l.evaluateAll((nodes,{input,url})=>nodes.length===1&&nodes[0]===input&&location.href===url,{input,url});
     if(!same)return {...selected,selectionIntact:false,verified:false,reason:'input-replaced'};
    }catch{
     return {verified:false,selectionIntact:null,metadataMatched:null,bytesMatched:null,reason:'file-readback-unavailable'};
    }
    if(!${!!folder}||selected.metadataMatched||!selected.selectionIntact||Date.now()>=end)return {...selected,...details};
    await new Promise(r=>setTimeout(r,Math.min(100,Math.max(1,end-Date.now()))));
   }while(true);
  }finally{if(input)await input.dispose().catch(()=>{});}
 `;
}

function directoryCommand(o,folder,ms){
 const J=JSON.stringify;
 return `
  const expected=${J(folder.entries)};
  const pages=target.context().pages().filter(p=>p.url().startsWith('chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html'));
  if(pages.length!==1)return blocked('directory-bridge-unavailable');
  const bridge=pages[0],tabId=${J(folder.tabId)};
  let objectId;
  try{
   try{
    // Use a CSS selector in the same document. Resolve only the node in
    // this step. The private directory name never goes to the page.
    const ref=await bridge.evaluate(async q=>{
     const expression='(()=>{if(String(performance.timeOrigin)!=='+JSON.stringify(q.document)+'||location.href!=='+JSON.stringify(q.url)+')return null;const a=document.querySelectorAll('+JSON.stringify(q.selector)+');return a.length===1?a[0]:null;})()';
     const v=await chrome.debugger.sendCommand({tabId:q.tabId},'Runtime.evaluate',{expression,returnByValue:false});
     return v.exceptionDetails?null:v.result?.objectId;
    },{tabId,selector:${J(o.selector)},document:${J(o.expectedDocument)},url});
    objectId=ref;
    const reason=await preflight();
    if(reason)return blocked(reason);
    if(!objectId)return blocked('directory-target-unavailable');
   }catch{return blocked('directory-target-unavailable');}
   const dispatched=await bridge.evaluate(async q=>{
    const send=(m,p)=>chrome.debugger.sendCommand({tabId:q.tabId},m,p);
    try{
     const check=await send('Runtime.callFunctionOn',{objectId:q.objectId,functionDeclaration:q.verify,returnByValue:true,
      arguments:[{value:q.selector},{value:q.document},{value:q.url}]});
     if(check.exceptionDetails||check.result?.value!==true)return false;
    }catch{return false;}
    let timer;
    try{
     await Promise.race([send('DOM.setFileInputFiles',{objectId:q.objectId,files:[q.directory]}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Directory CDP deadline; effect unknown')),q.timeoutMs);})]);
    }finally{clearTimeout(timer);}
    return true;
   },{tabId,objectId,directory:${J(folder.dest)},timeoutMs:${ms},selector:${J(o.selector)},document:${J(o.expectedDocument)},url,
      verify:${J('function(s,doc,url){ if(String(performance.timeOrigin)!==doc||location.href!==url)return false; const a=document.querySelectorAll(s);if(a.length!==1||a[0]!==this)return false;const meta=('+fileInputState.toString()+')(this);return meta.valid&&meta.directory&&!meta.disabled;}')}});
   if(!dispatched)return blocked('directory-target-unavailable');
  }finally{
   if(objectId)await bridge.evaluate(({tabId,objectId})=>chrome.debugger.sendCommand({tabId},'Runtime.releaseObject',{objectId}),
    {tabId,objectId}).catch(()=>{});
  }
 `;
}
