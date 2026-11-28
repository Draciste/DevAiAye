import {createServer} from 'node:http';
import {open,lstat} from 'node:fs/promises';
import {constants,createReadStream} from 'node:fs';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const contentTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf','.png':'image/png',
 '.webmanifest':'application/manifest+json','.zip':'application/zip'};
const defaultMaxBytes=256*1024*1024, maxLimit=4*1024*1024*1024;
let active;

export async function closeLocalTraceViewer({viewerId}={}){
 if(viewerId!==active?.id||!active)return {kind:'local-trace-viewer',state:'not-active'};
 return active.close();
}

export async function closeAllTraceViewers(){
 if(active)await active.close();
}

export async function openLocalTraceViewer({path:tracePath,acknowledgeCost=false,ttlMs=300000,maxBytes=defaultMaxBytes}={}){
 if(acknowledgeCost!==true||typeof tracePath!=='string'||!tracePath||path.extname(tracePath).toLowerCase()!=='.zip'||
    process.platform==='win32'&&/^[\\/]{2}/.test(tracePath)||
    !Number.isSafeInteger(ttlMs)||ttlMs<100||ttlMs>3600000||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>maxLimit)
  throw Error('Viewer requires an explicit local Playwright ZIP, acknowledgeCost:true and valid lifetime/byte limits.');
 if(active)throw Object.assign(Error('One viewer per process; close the active viewer before opening another.'),{code:'TRACE_VIEWER_BUSY'});
 const id=randomBytes(24).toString('hex'),prefix='/'+id+'/',owner={id};
 active=owner;
 let trace,server,timer,closing;
 owner.close=()=>closing??=(async()=>{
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
 try{
  const before=await lstat(tracePath);
  if(!before.isFile()||before.size<1||before.size>maxBytes)throw Error('Trace must be one local regular ZIP within the byte limit.');
  trace=await open(tracePath,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
  const info=await trace.stat();
  const same=s=>s.isFile()&&s.dev===info.dev&&s.ino===info.ino&&s.size===info.size&&s.mtimeMs===info.mtimeMs&&s.ctimeMs===info.ctimeMs;
  if(!same(before))throw Error('Trace changed before viewer startup.');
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
   expiresAt:new Date(Date.now()+ttlMs).toISOString(),bytes:info.size,maxBytes,
   warnings:['Open the URL in a browser while this process is running. The URL provides access to the selected trace and can contain private material; keep it local.','The browser parses the trace archive. The file limit applies to archive bytes, not decoded trace size.']};
 }catch(error){await owner.close().catch(()=>{});throw error;}
}
