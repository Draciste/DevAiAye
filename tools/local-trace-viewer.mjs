import {createServer} from 'node:http';
import {lstat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {Worker} from 'node:worker_threads';
import path from 'node:path';
import {openLocalRegularFile,sameLocalFileVersion} from './read061-diagnostic.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf','.png':'image/png',
 '.webmanifest':'application/manifest+json','.zip':'application/zip'};
const defaultMaxBytes=256*1024*1024, maxLimit=4*1024*1024*1024;
const defaultDecodedBytes=256*1024*1024, maxDecodedLimit=1024*1024*1024;
const preflightMessages={
 TRACE_ZIP_LIMIT:'Trace ZIP exceeded a preflight budget',
 TRACE_ZIP_UNSUPPORTED:'Encrypted trace ZIP entries are unsupported',
 TRACE_ZIP_INVALID:'Trace ZIP is malformed or uses an unsupported format',
 TRACE_ZIP_TIMEOUT:'Trace ZIP preflight timed out',
 TRACE_ZIP_CHECK_FAILED:'Trace ZIP preflight did not complete'
};
let active;

async function verifyZip(trace,info,maxDecodedBytes){
 const limits={maxDecodedBytes,maxEntryBytes:Math.min(maxDecodedBytes,128*1024*1024),
  maxReadBytes:16*1024*1024,maxEntries:12000};
 const worker=new Worker(new URL('./trace-zip-worker.mjs',import.meta.url),{
  workerData:{fd:trace.fd,size:info.size,limits},execArgv:[],resourceLimits:{maxOldGenerationSizeMb:128}
 });
 let timer;
 try{
  const verdict=await new Promise(resolve=>{
   timer=setTimeout(()=>resolve({code:'TRACE_ZIP_TIMEOUT'}),15000);
   worker.once('message',resolve);
   worker.once('error',()=>resolve({code:'TRACE_ZIP_CHECK_FAILED'}));
   worker.once('exit',()=>resolve({code:'TRACE_ZIP_CHECK_FAILED'}));
  });
  if(!verdict.ok){
   const code=Object.hasOwn(preflightMessages,verdict.code)?verdict.code:'TRACE_ZIP_CHECK_FAILED';
   throw Object.assign(Error(preflightMessages[code]),{code,effectUnknown:false});
  }
  const {entries,decodedBytes,highExpansionEntries}=verdict;
  return {entries,decodedBytes,highExpansionEntries,maxDecodedBytes,maxEntryBytes:limits.maxEntryBytes,
   maxEntries:limits.maxEntries,maxReadBytes:limits.maxReadBytes};
 }finally{
  clearTimeout(timer);
  // The worker borrows the file descriptor. Wait for it before closing the handle.
  await worker.terminate();
 }
}

export async function closeLocalTraceViewer({viewerId}={}){
 if(viewerId!==active?.id||!active)return {kind:'local-trace-viewer',state:'not-active'};
 return active.close();
}

export async function closeAllTraceViewers(){
 if(active)await active.close();
}

export async function openLocalTraceViewer({path:tracePath,acknowledgeCost=false,ttlMs=300000,maxBytes=defaultMaxBytes,
 maxDecodedBytes=defaultDecodedBytes}={}){
 if(acknowledgeCost!==true||typeof tracePath!=='string'||!tracePath||path.extname(tracePath).toLowerCase()!=='.zip'||
    process.platform==='win32'&&/^[\\/]{2}/.test(tracePath)||
    !Number.isSafeInteger(ttlMs)||ttlMs<100||ttlMs>3600000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>maxLimit||
    !Number.isSafeInteger(maxDecodedBytes)||maxDecodedBytes<1||maxDecodedBytes>maxDecodedLimit)
  throw Error('Viewer requires an explicit local Playwright ZIP, acknowledgeCost:true and valid lifetime/byte limits.');
 if(active)throw Object.assign(Error('One viewer per process; close the active viewer before opening another.'),{code:'TRACE_VIEWER_BUSY'});
 const id=randomBytes(24).toString('hex'),prefix='/'+id+'/',owner={id};
 active=owner;
 let trace,server,timer,closing,startup;
 owner.close=()=>closing??=(async()=>{
  await startup?.catch(()=>{});
  clearTimeout(timer);
  try{
   if(server?.listening){
    const done=new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    server.closeAllConnections();
    await done;
   }
  }finally{
   try{await trace?.close();}finally{if(active===owner)active=null;}
  }
  return {kind:'local-trace-viewer',state:'closed'};
 })();
 startup=(async()=>{
  const file=await openLocalRegularFile(tracePath,maxBytes);
  trace=file.handle;
  const info=file.stat;
  const same=s=>sameLocalFileVersion(info,s);
  const preflight=await verifyZip(trace,info,maxDecodedBytes);
  if(!same(await trace.stat()))throw Error('Trace changed before viewer startup.');
  if(closing)throw Error('Trace viewer was closed during startup.');
  const root=path.join(path.dirname(require.resolve('playwright-core/package.json')),'lib','vite','traceViewer');
  if(!(await lstat(path.join(root,'index.html'))).isFile())throw Error('Installed Playwright trace viewer assets unavailable.');
  let authority;
  server=createServer({requestTimeout:10000,headersTimeout:5000,keepAliveTimeout:1000},async(req,res)=>{
   const deny=(status=404)=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end();};
   try{
    const route=(req.url??'').split('?',1)[0];
    if(req.headers.host!==authority||!['GET','HEAD'].includes(req.method)||!route.startsWith(prefix))return deny();
    const name=route.slice(prefix.length)||'index.html';
    if(!/^(?:assets\/)?[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(name))return deny();
    const selected=name==='trace.zip',type=contentTypes[path.extname(name)];
    if(!type||!selected&&type==='application/zip')return deny();
    const file=selected?null:path.join(root,name);
    const stat=selected?await trace.stat():await lstat(file);
    if(!stat.isFile()||selected&&!same(stat))return deny(409);
    res.writeHead(200,{'Content-Type':type,'Content-Length':stat.size,'Cache-Control':'no-store',
     'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
    if(req.method==='HEAD'){res.end();return;}
    await pipeline(selected?trace.createReadStream({start:0,end:info.size-1,autoClose:false}):createReadStream(file),res);
   }catch{if(!res.headersSent)deny();else res.destroy();}
  });
  server.maxConnections=16;
  await new Promise((resolve,reject)=>{
   server.once('error',reject);
   server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});
  });
  authority='127.0.0.1:'+server.address().port;
  timer=setTimeout(()=>void owner.close().catch(()=>{}),ttlMs);
  const base='http://'+authority+prefix;
  return {kind:'local-trace-viewer',state:'listening',viewerId:id,url:base+'?trace='+encodeURIComponent(base+'trace.zip'),
   expiresAt:new Date(Date.now()+ttlMs).toISOString(),bytes:info.size,maxBytes,preflight,
   warnings:['Open the URL in a browser while this process is running. The URL provides access to the selected trace and can contain private material; keep it local.',
    'Decoded archive budgets apply to the local preflight. Browser parsing and rendering have separate memory costs.',
    ...(preflight.highExpansionEntries?['Some ZIP entries expand substantially when decoded.']:[])]};
 })();
 try{return await startup;}catch(error){await owner.close().catch(()=>{});throw error;}
}
