import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdir, writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {setup,disposable} from './fixtures/isolated-page.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

async function folder(t){
 const {page,client,set}=await setup(t);
 const invoke=client.effect.bind(client);
 client.effect=async(...args)=>JSON.parse(JSON.stringify(await invoke(...args)));
 const expectedDocument=(await client.identity()).document;
 const directory=join(client.dir,'Vzorky'),empty=join(client.dir,'Jiné');
 await mkdir(join(directory,'část'),{recursive:true});await mkdir(empty);
 await writeFile(join(directory,'část','日本語.txt'),'1234');
 const dev=opts=>client.developerFeature(1,{method:'uploadFiles',options:{expectedDocument,selector:'#f',directory,acknowledge:true,directoryTimeoutMs:1600,...opts}});
 const count=async()=>{const {uploads,unreadableSlots}=await client.listDirectoryUploads();assert.equal(unreadableSlots.length,0);return uploads.length;};
 return {page,client,set,directory,empty,dev,count};
}

test('A07 directory input preparation failures have a bounded reason and release their slot',disposable,async t=>{
 const {count,dev,directory,empty}=await folder(t);
 for(const [opts,reason] of [[{directory:directory+'x'},'file-not-found'],[{directory:empty},'directory-empty'],
  [{maxBytes:3},'file-byte-budget'],[{directory:join(directory,'část','日本語.txt')},'file-source-unavailable']]){
  await assert.rejects(dev(opts),e=>{
   assert.equal(e.code,'ACTION_INPUT_BLOCKED');
   assert.equal(e.dispatch,'not-attempted');assert.equal(e.effectUnknown,false);
   assert.equal(e.targetDiagnostic.reason,reason);
   assert.ok(!JSON.stringify(mcpErrorResult(e)).includes('Vzorky'));
   assert.ok(JSON.stringify(mcpErrorResult(e)).includes(reason));
   return true;
  });
  assert.equal(await count(),0);
 }
});

test('A07 bind directory selection and final verification to the original input across the CDP boundary',disposable,async t=>{
 const {page,client,set,count,dev}=await folder(t);
 // Supply only the extension transport. Its commands reach a real, isolated Chromium target.
 client.pageProviderBinding092=async()=>null; // This fixture exercises the CDP connection-page route.
 const ctx=page.context(),session=await ctx.newCDPSession(page);
 const real=page.context.bind(page);
 t.after(()=>{page.context=real;});
 for(const mode of ['unavailable','invalid','changed','after-bind','disabled','route','postchange','normal','metadata']){
  await set('<form><input type=file name=folder id=f data-origin=first webkitdirectory></form>');
  await page.evaluate(mode=>{
   window.calls=[];
   document.onchange=e=>{
    const f=e.target;window.calls.push(f.dataset.origin);
    if(mode==='postchange'){const clone=f.cloneNode();clone.dataset.origin='second';clone.files=f.files;f.replaceWith(clone);}
   };
  },mode);
  const sent=[];
  const chrome={debugger:{sendCommand:async({tabId},m,q)=>{
   assert.equal(tabId,1);
   if(!sent.length)await page.evaluate(mode=>{
    const f=document.querySelector('#f');
    if(mode==='changed'){const other=f.cloneNode();other.dataset.origin='second';f.replaceWith(other);}
    if(mode==='disabled')f.disabled=true;
    if(mode==='route')history.pushState(null,'','#directory');
   },mode);
   sent.push(m);
   const v=await session.send(m,q);
   if(mode==='after-bind'&&m==='Runtime.evaluate'&&v.result?.objectId)
    await page.evaluate(()=>{const f=document.querySelector('#f');f.replaceWith(f.cloneNode());});
   return v;
  }}};
  const bridge={url:()=> 'chrome-extension://mmlmfjhmonkocbjadbfplnigmagldckm/connect.html',evaluate:(fn,q)=>runInNewContext('('+fn.toString()+')',{chrome,setTimeout,clearTimeout})(q)};
  page.context=()=>new Proxy(ctx,{get(o,k){return k==='pages'?()=>mode==='unavailable'?[]:[bridge,page]:o[k];}});
  let handle;
  const attempt=dev(mode==='invalid'?{selector:'#f['}:mode==='metadata'?{verification:'metadata'}:{});
  if(mode==='normal'||mode==='metadata'){
   const reply=await attempt;handle=reply.uploadHandle;
   assert.equal(reply.result.verified,true);assert.equal(reply.result.bytesMatched,mode==='normal'?true:null);
   assert.equal(reply.result.serverReceipt,'not-checked');
   const file=await page.evaluate(()=>document.querySelector('#f').files[0].text());assert.equal(file,'1234');
  }else if(mode==='postchange'){
   await assert.rejects(attempt,e=>{
    assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');assert.equal(e.dispatch,'completed');assert.equal(e.targetDiagnostic.reason,'input-replaced');
    handle=e.uploadHandle;assert.ok(handle);return true;
   });
  }else{
   await assert.rejects(attempt,e=>e.code==='ACTION_INPUT_BLOCKED'&&e.dispatch==='not-attempted'&&e.effectUnknown===false,mode);
  }
  assert.equal(await count(),handle?1:0,mode);
  assert.deepEqual(await page.evaluate(()=>window.calls),handle?['first']:[],mode);
  assert.equal(sent.filter(s=>s==='DOM.setFileInputFiles').length,handle?1:0,mode);
  if(handle){await client.releaseDirectoryUpload(handle,{acknowledge:true});assert.equal(await count(),0);}
 }
});
