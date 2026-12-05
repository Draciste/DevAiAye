import {scriptValue} from './script-data.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import http from 'node:http';
import {randomBytes, createHash} from 'node:crypto';
import {withArtifact, writeAll} from './browser-exports.mjs';
import {preflightPNG067} from './png-defense067.mjs';

// The document owns the stream; neither the selected website nor its DOM receives pixels.
export function window051Page(token, maxPixels, maxBytes) {
 const script = `const button=document.querySelector('button'), status=document.querySelector('#status');
button.onclick=async()=>{button.disabled=true;let stream;try{
 stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window'},audio:false});
 const track=stream.getVideoTracks()[0];if(!track||track.getSettings().displaySurface!=='window')throw Error('Select a window, not a tab or screen.');
 window.__window051Selected=true;status.textContent='Window selected. Returning to the original tab.';
 const handoffDeadline=Date.now()+30000;while(!window.__window051TargetReady){if(Date.now()>=handoffDeadline||track.readyState!=='live')throw Error('Target tab activation timed out or sharing stopped.');await new Promise(resolve=>setTimeout(resolve,50));}
 await new Promise(resolve=>setTimeout(resolve,100));
 let frameSource,bitmap,canvas;
 if(typeof ImageCapture==='function'){
  let expired=false,timer;const pending=new ImageCapture(track).grabFrame();pending.then(frame=>{if(expired)frame.close();},()=>{});
  try{bitmap=await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error('Timed out waiting for captured frame.'));},10000);})]);}finally{clearTimeout(timer);}
  frameSource=bitmap;
 }else{
  const video=document.createElement('video');video.muted=true;video.srcObject=stream;await video.play();
  if(typeof video.requestVideoFrameCallback!=='function')throw Error('First-frame callback unavailable.');
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Timed out waiting for first video frame.')),10000);video.requestVideoFrameCallback(()=>{clearTimeout(timer);resolve();});});
  frameSource=video;
 }
 try{
  if(track.readyState!=='live')throw Error('Sharing stopped before capture.');
  const width=bitmap?bitmap.width:frameSource.videoWidth,height=bitmap?bitmap.height:frameSource.videoHeight;
  if(!width||!height||width*height>${maxPixels})throw Error('Window dimensions unavailable or exceed limit.');
  canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').drawImage(frameSource,0,0);
 }finally{if(bitmap)bitmap.close();}
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob||blob.size>${maxBytes})throw Error('PNG unavailable or exceeds limit.');
 stream.getTracks().forEach(t=>t.stop());stream=null;
 const response=await fetch('/${token}/png',{method:'POST',headers:{'Content-Type':'image/png'},body:blob});if(!response.ok)throw Error('Local receiver rejected capture.');
 status.textContent='Captured. This tab will close.';window.__window051Done=true;
 }catch(e){status.textContent='Capture ended: '+(e?.message||'unknown error');window.__window051Error=true;}finally{if(stream)stream.getTracks().forEach(t=>t.stop());}};`;
 const nonce=randomBytes(18).toString('base64');
 return {nonce,html:`<!doctype html><html><head><meta charset="utf-8"><title>Window capture</title></head><body><h1>Capture one window</h1><p>Click the button and select the Chrome window containing the original tab in the browser picker. After selection, the original tab will be activated before capture. The capture may contain private information.</p><button>Choose window and capture</button><p id="status" role="status"></p><script nonce="${nonce}">${script}</script></body></html>`};
}
function validate(o){if(!o||typeof o.output!=='string'||!o.output.trim()||o.output.length>4096||!Number.isSafeInteger(o.timeoutMs)||o.timeoutMs<10000||o.timeoutMs>180000||!Number.isSafeInteger(o.maxBytes)||o.maxBytes<24||o.maxBytes>16777216||!Number.isSafeInteger(o.maxPixels)||o.maxPixels<1||o.maxPixels>64000000)throw Error('Invalid window capture options');}
export const window051Methods={
 async captureBrowserWindow(tabId,options={}) {
  if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['output','timeoutMs','maxBytes','maxPixels'].includes(k)))throw Error('Invalid window capture options');const o={timeoutMs:90000,maxBytes:8388608,maxPixels:16000000,...options};validate(o);
  const anchor=originalClaimGuard083(this,tabId);
  if(await this.pageProviderBinding092())throw Object.assign(Error('Window capture requires browser-window identity and tab activation unavailable on the scoped Playwright Page provider.'),{
   code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false,
   diagnostic:{kind:'provider-capability100',state:'unavailable',phase:'window-capture-preflight',reason:'window-identity-unavailable',
    next:'Use captureVisual for page pixels or an authorized native window observation for Chrome UI.'}
  });
  anchor.check();const selected=await this.identity(tabId);anchor.check();
  return withArtifact(o.output,async file=>{
   const token=randomBytes(24).toString('hex'),page=window051Page(token,o.maxPixels,o.maxBytes);let received=null,accepted=false;
   const server=http.createServer((req,res)=>{
    const origin=`http://127.0.0.1:${server.address().port}`;
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    if(req.headers.host!==`127.0.0.1:${server.address().port}`){res.writeHead(403).end();return;}
    if(req.method==='GET'&&req.url===`/${token}/`){res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${page.nonce}'; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page.html);return;}
    if(req.method!=='POST'||req.url!==`/${token}/png`||req.headers.origin!==origin||req.headers['content-type']!=='image/png'||accepted){res.writeHead(403).end();return;}
    accepted=true;let size=0,parts=[];req.on('data',part=>{size+=part.length;if(size>o.maxBytes){parts=[];req.destroy();}else parts.push(part);});
    req.on('end',async()=>{try{if(size>o.maxBytes)throw Error('oversize');const bytes=Buffer.concat(parts);const {width,height}=await preflightPNG067(bytes,{maxPixels:o.maxPixels,maxBytes:o.maxBytes});received={bytes,dimensions:{width,height}};res.writeHead(204).end();}catch{res.writeHead(400).end();}});
   });
   server.headersTimeout=5000;server.requestTimeout=Math.min(o.timeoutMs,30000);server.maxConnections=8;
   await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
   const url=`http://127.0.0.1:${server.address().port}/${token}/`;
   const deadline=Date.now()+o.timeoutMs;let helperId,cleanupError,primaryError,result;
   try{
    let opened;
    try{opened=await this.open(url,{waitUntil:'domcontentloaded',timeoutMs:Math.min(15000,o.timeoutMs)});helperId=opened.tabId;}
    catch(e){if(Number.isSafeInteger(e.tabId)&&this.leases?.get(e.tabId)?.owned)helperId=e.tabId;throw e;}
    const remaining=deadline-Date.now();if(remaining<=0)throw Error('Window capture deadline exceeded');
    anchor.check();
    const left=()=>{const ms=deadline-Date.now();if(ms<=0)throw Error('Window capture deadline exceeded');return ms;};
    const selectedWindow=await this.run(await this.targetCode(helperId,`await target.waitForFunction(()=>window.__window051Selected||window.__window051Error,null,{timeout:${left()},polling:100});return await target.evaluate(()=>window.__window051Selected===true&&window.__window051Error!==true);`),{timeoutMs:left()+3000});
    if(!selectedWindow)throw Error('Window capture was denied, cancelled or failed');
    anchor.check();const current=await this.identity(tabId);anchor.check();
    if(current.document!==selected.document||current.url!==selected.url)throw Error('Original tab document changed during window selection');
    const activate=`const same=async()=>target.evaluate(p=>location.href===p.url&&String(performance.timeOrigin)===p.document,${scriptValue(selected)});if(!await same())throw Error('Original document changed before activation');await welcome.evaluate(async ({id,helperId})=>{const original=await chrome.tabs.get(id),helper=await chrome.tabs.get(helperId);if(original.windowId!==helper.windowId)throw Error('Helper and original tab are not in the same window');await chrome.tabs.update(id,{active:true});const current=await chrome.tabs.get(id);if(!current.active||current.windowId!==helper.windowId)throw Error('Original tab activation failed');},{id:${tabId},helperId:${helperId}});if(!await same())throw Error('Original document changed during activation');return true;`;
    const activation=await this.targetCode(tabId,activate);anchor.check();
    await this.run(activation,{timeoutMs:left()+3000,admissionGuard:anchor.check});anchor.check();
    const body=`await target.evaluate(()=>{window.__window051TargetReady=true;});await target.waitForFunction(()=>window.__window051Done||window.__window051Error,null,{timeout:${left()},polling:100});return await target.evaluate(()=>({done:window.__window051Done===true}));`;
    const outcome=await this.run(await this.targetCode(helperId,body),{timeoutMs:left()+3000});
    anchor.check();const final=await this.identity(tabId);anchor.check();
    if(final.document!==selected.document||final.url!==selected.url)throw Error('Original tab document changed during window capture');
    if(!outcome?.done||!received)throw Error('Window capture was denied, cancelled or failed');
    result={kind:'window-capture051',surface:'window',dimensions:received.dimensions,bytes:received.bytes.length,sha256:createHash('sha256').update(received.bytes).digest('hex'),warnings:['The original tab is activated after selection; the user chooses the window and its identity is not independently verified.','Chrome and the operating system determine captured borders, decorations and visibility. Inspect the PNG for required browser UI.','Window content may contain private information.']};
   }catch(e){primaryError=e;}
   finally{
    if(helperId!==undefined)try{await this.closeOwned(helperId);}catch(e){cleanupError=e;}
    server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
   }
   if(primaryError){if(cleanupError){primaryError.cleanupError=cleanupError.message;primaryError.helperTabId=helperId;}throw primaryError;}
   if(cleanupError){const e=Error('Captured pixels discarded because owned helper tab cleanup failed');e.helperTabId=helperId;e.cause=cleanupError;throw e;}
   await writeAll(file,received.bytes);return result;
  });
 }
};
export const window051Schemas={captureBrowserWindow:{type:'object',required:['output'],additionalProperties:false,properties:{output:{type:'string',minLength:1,maxLength:4096},timeoutMs:{type:'integer',minimum:10000,maximum:180000},maxBytes:{type:'integer',minimum:24,maximum:16777216},maxPixels:{type:'integer',minimum:1,maximum:64000000}}}};

