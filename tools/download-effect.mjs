/** Optional portable Node helper. No browser, network, download trigger or deletion.
 * A receipt is continuity data, not an authorization mechanism or cross-host token.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {constants} from 'node:fs';
import {readBoundedJSON} from './bounded-json.mjs';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const SCHEMA='owned-download-effect/v2';
const identity=s=>[s.dev.toString(),s.ino.toString()];
const stamp=s=>[...identity(s),s.size.toString(),s.mtimeNs.toString(),s.ctimeNs.toString()].join(':');
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function lstat(p){try{return await fs.lstat(p,{bigint:true});}catch(e){if(e.code==='ENOENT')return null;throw e;}}
const partialPaths=target=>['.crdownload','.part'].map(s=>target+s);
async function anyPartial(target){return (await Promise.all(partialPaths(target).map(lstat))).some(Boolean);}
const shaValid=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);

export async function prepare(receipt,file,{sha256=null,size=null}={}){
 receipt=path.resolve(receipt);file=path.resolve(file);
 const parent=path.dirname(file),parentStat=await lstat(parent);
 if(!parentStat?.isDirectory()||parentStat.isSymbolicLink())throw new Error('Existing ordinary output directory required; no symlink/junction parent');
 const target=path.join(await fs.realpath(parent),path.basename(file));
 const canonicalReceipt=path.join(await fs.realpath(path.dirname(receipt)),path.basename(receipt));
 if([target,...partialPaths(target)].some(p=>p===canonicalReceipt))throw new Error('Receipt must differ from target and its partial paths');
 if(sha256!==null){if(typeof sha256!=='string')throw new Error('Invalid expected SHA-256');sha256=sha256.toLowerCase();if(!shaValid(sha256))throw new Error('Invalid expected SHA-256');}
 if(size!==null&&(!Number.isSafeInteger(size)||size<0))throw new Error('Invalid expected size');
 if(await lstat(target)||await anyPartial(target))throw new Error('Destination/known partial exists; no new action authorized');
 const record={schema:SCHEMA,state:'prepared',platform:process.platform,created_utc:new Date().toISOString(),target,
  parent_identity:identity(await fs.stat(path.dirname(target),{bigint:true})),baseline:'absent',expected_sha256:sha256,expected_size:size,
  limits:'No trigger/retry/delete; explicit owned path only. Unknown browser temporary names are not enumerated.'};
 // Exclusive creation tests the filesystem's own name equivalence. The second
 // existence check detects aliases of the newly reserved receipt, as well as
 // destinations created concurrently. This is not an atomic multi-path lock.
 const reserved=await fs.open(receipt,'wx',0o600);let reservedIdentity,success=false;
 try {
  reservedIdentity=identity(await reserved.stat({bigint:true}));
  if(await lstat(target)||await anyPartial(target))throw new Error('Destination/known partial exists after receipt reservation; no new action authorized');
  await reserved.writeFile(JSON.stringify(record,null,2)+'\n',{encoding:'utf8'});
  success=true;
 } finally {
  await reserved.close();
  if(!success&&reservedIdentity) {
   // Identity check limits accidental cleanup, but is not atomic with unlink.
   const current=await lstat(receipt);
   if(current?.isFile()&&!current.isSymbolicLink()&&equal(identity(current),reservedIdentity))await fs.unlink(receipt);
  }
 }
 return record;
}

export async function loadReceipt(receipt){
 const s=await lstat(receipt);
 if(!s?.isFile()||s.isSymbolicLink()||s.size>16384n)throw new Error('Invalid receipt file');
 const r=await readBoundedJSON(receipt,{maxBytes:16384,maxNodes:50,maxDepth:5});
 if(r.schema!==SCHEMA||r.baseline!=='absent'||r.platform!==process.platform||!path.isAbsolute(r.target))throw new Error('Unsupported receipt schema/host platform/baseline');
 if(!Array.isArray(r.parent_identity)||r.parent_identity.length!==2||!r.parent_identity.every(v=>typeof v==='string'))throw new Error('Invalid parent identity');
 if(r.expected_sha256!==null&&!shaValid(r.expected_sha256))throw new Error('Invalid receipt hash');
 if(r.expected_size!==null&&(!Number.isSafeInteger(r.expected_size)||r.expected_size<0))throw new Error('Invalid receipt size');
 return r;
}

export async function inspect(record,{maxBytes=64*1024*1024,timeoutMs=10000}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||!Number.isFinite(timeoutMs)||timeoutMs<0||timeoutMs>60000)throw Error('Invalid observation budget');
 const deadline=performance.now()+timeoutMs;
 const target=record.target,base={target,verified:false,retry_automatically:false};
 const parent=await lstat(path.dirname(target));
 if(!parent?.isDirectory()||parent.isSymbolicLink()||!equal(identity(parent),record.parent_identity))return {...base,state:'parent_changed'};
 const before=await lstat(target);
 if(before?.isSymbolicLink())return {...base,state:'symlink_or_junction_target'};
 if(await anyPartial(target))return {...base,state:'partial_observed'};
 if(!before)return {...base,state:'missing'};
 if(!before.isFile())return {...base,state:'not_regular_file'};
 if(before.size>BigInt(maxBytes))return {...base,state:'exceeds_read_budget',bytes:before.size.toString()};
 if(record.expected_size!==null&&before.size!==BigInt(record.expected_size))return {...base,state:'size_mismatch',bytes:before.size.toString()};
 if(!record.expected_sha256)return {...base,state:'observed_unverified',bytes:before.size.toString(),reason:'No expected hash; file presence/size do not establish completion or correct content'};
 if(performance.now()>=deadline)return {...base,state:'read_deadline'};
 const file=await fs.open(target,constants.O_RDONLY|(constants.O_NONBLOCK??0));let bytes=0;const hash=crypto.createHash('sha256');
 try{
  if(stamp(await file.stat({bigint:true}))!==stamp(before))return {...base,state:'changing'};
  const buffer=Buffer.alloc(1024*1024);
  while(true){if(performance.now()>=deadline)return {...base,state:'read_deadline'};const r=await file.read(buffer,0,buffer.length,null);if(!r.bytesRead)break;bytes+=r.bytesRead;
   if(bytes>maxBytes)return {...base,state:'exceeds_read_budget'};hash.update(buffer.subarray(0,r.bytesRead));}
  if(stamp(await file.stat({bigint:true}))!==stamp(before))return {...base,state:'changing'};
 }finally{await file.close();}
 const after=await lstat(target);
 if(!after||after.isSymbolicLink()||stamp(after)!==stamp(before))return {...base,state:'changing'};
 // Recheck known partials after hashing as well; this is bounded observation,
 // not an atomic filesystem guarantee against concurrent/malicious writers.
 if(await anyPartial(target))return {...base,state:'partial_observed'};
 if(performance.now()>=deadline)return {...base,state:'read_deadline'};
 const actual=hash.digest('hex'),verified=actual===record.expected_sha256;
 return {...base,state:verified?'verified_expected_bytes':'hash_mismatch',verified,bytes,sha256:actual,
  limits:'Equality to predeclared bytes only. Browser download event, completion, provenance and hostile-writer isolation are not asserted.'};
}

export async function reconcile(receipt,{timeoutMs=5000,intervalMs=250,maxBytes=64*1024*1024}={}){
 if(!Number.isFinite(timeoutMs)||timeoutMs<0||timeoutMs>60000||!Number.isFinite(intervalMs)||intervalMs<50||intervalMs>5000||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw new Error('Invalid observation budget');
 const r=await loadReceipt(receipt),deadline=performance.now()+timeoutMs;
 while(true){let out;try{out=await inspect(r,{maxBytes,timeoutMs:timeoutMs===0?250:Math.max(0,deadline-performance.now())});}catch(e){out={state:'inaccessible_or_changed',verified:false,retry_automatically:false,error_type:e.code||e.name};}
  if(out.verified||['parent_changed','symlink_or_junction_target','not_regular_file','exceeds_read_budget','observed_unverified','read_deadline'].includes(out.state)||performance.now()>=deadline)return out;
  await new Promise(resolve=>setTimeout(resolve,Math.min(intervalMs,Math.max(0,deadline-performance.now()))));}
}

async function main(){
 const [command,...args]=process.argv.slice(2),options={};
 for(let i=0;i<args.length;i+=2){if(!args[i]?.startsWith('--')||args[i+1]===undefined)throw new Error('Use --name value pairs');const key=args[i].slice(2);if(key in options)throw new Error('Duplicate option');options[key]=args[i+1];}
 if(!options.receipt)throw new Error('--receipt required');
 const allowed=command==='prepare'?['receipt','file','sha256','size']:command==='reconcile'?['receipt','timeout-ms','max-bytes']:[];
 if(!allowed.length||Object.keys(options).some(k=>!allowed.includes(k)))throw new Error('Use prepare --receipt PATH --file PATH [--sha256 HEX] [--size N], or reconcile --receipt PATH [--timeout-ms N] [--max-bytes N]');
 let out;
 if(command==='prepare'){if(!options.file)throw new Error('--file required');out=await prepare(options.receipt,options.file,{sha256:options.sha256??null,size:options.size===undefined?null:Number(options.size)});}
 else out=await reconcile(options.receipt,{timeoutMs:options['timeout-ms']===undefined?5000:Number(options['timeout-ms']),maxBytes:options['max-bytes']===undefined?64*1024*1024:Number(options['max-bytes'])});
 process.stdout.write(JSON.stringify(out,null,2)+'\n');process.exitCode=command==='prepare'||out.verified?0:2;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{process.stdout.write(JSON.stringify({state:'refused_or_invalid',verified:false,retry_automatically:false,error_type:e.code||e.name,reason:e.message})+'\n');process.exitCode=3;});
