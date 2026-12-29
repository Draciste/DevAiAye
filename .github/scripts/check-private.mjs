// Release-only. This installs the portable Node package even on an already compatible host.
import path from 'node:path';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {readFile,writeFile,mkdtemp,realpath,readdir,rm,open,stat} from 'node:fs/promises';
import {codeDir,run,ci,verifier} from '../../tools/update/process.mjs';
import {checkStagedLibraries,ensurePackage,inspect} from '../../tools/update/verifier-cache.mjs';
import {digest} from '../../tools/update/core.mjs';

const state=await realpath(await mkdtemp(path.join(tmpdir(),'devaiaye-repair-')));
const cache=path.join(state,'libraries');
const hash=async dir=>digest(await readFile(path.join(dir,'package-lock.json')));
const destination=hash=>path.join(cache,[hash.slice(0,32),process.platform,process.arch].join('-'));
const portable=process.platform==='darwin'&&process.arch==='arm64'?'node-bin-darwin-arm64':
 'node-'+(process.platform==='win32'?'win':process.platform)+'-'+process.arch;
const noInstall=()=>assert.fail('valid cache unexpectedly reinstalled');
try{
 const from=path.join(codeDir,'portable-node');
 const pin=await hash(from),root=destination(pin);
 const request={from,hash:pin,dest:root,ci,run,portable};
 assert.equal(await ensurePackage(request),root);
 const node=path.join(root,'node_modules',portable,'bin',process.platform==='win32'?'node.exe':'node');
 const version=(await run(node,['-p','process.versions.node'],{cwd:state})).trim();
 assert.equal(version,JSON.parse(await readFile(path.join(from,'package.json'))).optionalDependencies[portable]);
 assert.equal(await ensurePackage({...request,ci:noInstall}),root);
 // A same-size change to a real binary has to be caught before a subprocess can run.
 // Windows can briefly retain the image lock after the version probe exits.
 // Retry only opening this disposable fixture. Never retry a write or skip
 // the mutation, the rejection check or the actual restore.
 let file,lockRetries=0;
 for(;;){
  try{file=await open(node,'r+');break;}
  catch(error){
   if(process.platform!=='win32'||error.code!=='EBUSY'||lockRetries>=6)throw error;
   await delay(Math.min(900,40*2**lockRetries++));
  }
 }
 try{
  const b=Buffer.alloc(1);
  assert.equal((await file.read(b,0,1,100)).bytesRead,1);
  b[0]^=1;
  assert.equal((await file.write(b,0,1,100)).bytesWritten,1);
  const check=Buffer.alloc(1);
  assert.equal((await file.read(check,0,1,100)).bytesRead,1);
  assert.deepEqual(check,b);
 }finally{await file.close();}
 await assert.rejects(inspect(root,pin,{portable}),{code:'VERIFIER_INCOMPLETE'});
 const fallback=await ensurePackage(request);
 assert.equal(root,fallback);
 await inspect(fallback,pin,{portable});

 const id=await hash(codeDir),dest=destination(id);
 const lib={from:codeDir,hash:id,dest,ci,run,node};
 assert.equal(await ensurePackage(lib),dest);
 await checkStagedLibraries(dest);
 const source=path.join(dest,'node_modules','yauzl','index.js');
 const orig=await readFile(source);
 const corrupt=Buffer.from(orig);
 corrupt[corrupt.length-1]^=1;
 await writeFile(source,corrupt);
 await assert.rejects(checkStagedLibraries(dest),{code:'VERIFIER_INCOMPLETE'});
 await assert.rejects(ensurePackage({...lib,run:async()=>{throw Error('interrupted at load probe');}}),/interrupted at load probe/);
 assert.equal(digest(await readFile(source)),digest(corrupt));
 assert.equal((await readFile(path.join(dest,'.ready'),'utf8')),id);
 await assert.rejects(checkStagedLibraries(dest),{code:'VERIFIER_INCOMPLETE'});
 assert.equal((await verifier(state)).libs,dest);
 assert.equal(digest(await readFile(source)),digest(orig));
 assert.equal(await ensurePackage({...lib,ci:noInstall}),dest);
 await writeFile(path.join(dest,'node_modules','unexpected.js'),'// not a dependency\n');
 await assert.rejects(checkStagedLibraries(dest),{code:'VERIFIER_INCOMPLETE'});
 await ensurePackage(lib);
 await writeFile(path.join(dest,'.ready'),'f'.repeat(64));
 await assert.rejects(checkStagedLibraries(dest),{code:'VERIFIER_INCOMPLETE'});
 await ensurePackage(lib);
 await checkStagedLibraries(dest);
 const left=await readdir(cache);
 assert.equal(left.filter(f=>f.startsWith('.npm-')).length,0);
 const old=left.filter(f=>f.startsWith('.incomplete-'));
 assert.equal(old.length,4);
 for(const dir of old)assert.equal((await stat(path.join(cache,dir,'previous'))).isDirectory(),true);
 console.log(JSON.stringify({portable,version,lockRetries,verified:id,sameSizeTamper:['node','library'],
   case:'recovery after interruption, shadow module, marker mismatch and pristine reuse',preserved:old.length}));
}finally{await rm(state,{recursive:true,force:true,maxRetries:5,retryDelay:120});}
