import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {copyFile,mkdir,mkdtemp,readFile,realpath,readdir,rm,writeFile,symlink} from 'node:fs/promises';
import {codeDir} from '../tools/update/process.mjs';
import {checkStagedLibraries,ensurePackage} from '../tools/update/verifier-cache.mjs';
import {digest} from '../tools/update/core.mjs';

const pins=JSON.parse(await readFile(path.join(codeDir,'verifier-files.json'),'utf8'));
const temp=async t=>{
 const dir=await realpath(await mkdtemp(path.join(tmpdir(),'devaiaye-verifier-')));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 return dir;
};
test('installer pins cover both private locks, every library and every portable platform',async()=>{
 for(const [key,root] of [['libraries',codeDir],['node',path.join(codeDir,'portable-node')]]){
  const pin=pins[key];
  const bytes=await readFile(path.join(root,'package-lock.json'));
  assert.equal(pin.lock,digest(bytes));
  assert.equal(pin.manifest,digest(await readFile(path.join(root,'package.json'))));
  assert.deepEqual(Object.keys(pin.packages).sort(),Object.keys(JSON.parse(bytes).packages).filter(Boolean)
    .map(name=>name.replace(/^node_modules\//,'')).sort());
  for(const entry of Object.values(pin.packages)){
   assert.ok(entry.files>=2&&entry.size>0);
   assert.match(entry.sha256,/^[a-f0-9]{64}$/);
  }
 }
 assert.equal(Object.keys(pins.node.packages).length,6);
});

test('marker alone never qualifies installed libraries or a missing optional Node. Restore stays possible',async t=>{
 const dir=await temp(t);
 for(const portable of [undefined,'node-linux-arm64']){
  const from=portable?path.join(codeDir,'portable-node'):codeDir;
  const dest=path.join(dir,portable??'library');
  const hash=(portable?pins.node:pins.libraries).lock;
  await mkdir(dest);
  for(const f of ['package.json','package-lock.json'])await copyFile(path.join(from,f),path.join(dest,f));
  await writeFile(path.join(dest,'.ready'),hash);
  if(!portable)await assert.rejects(checkStagedLibraries(dest),{code:'ENOENT'});
  let attempts=0;
  const ci=async (root,options)=>{
   assert.notEqual(root,dest);
   assert.equal(options.optional,!!portable);
   attempts++;
   await mkdir(path.join(root,'node_modules'));
  };
  await assert.rejects(ensurePackage({from,dest,hash,portable,ci,run:assert.fail}),{code:'VERIFIER_INCOMPLETE'});
  assert.equal(attempts,1);
  assert.equal(await readFile(path.join(dest,'.ready'),'utf8'),hash);
  assert.ok(!(await readdir(dir)).some(s=>s.startsWith('.npm-')));
 }
});

test('unexpected link in the private cache is never followed for repair',async t=>{
 const dir=await temp(t),dest=path.join(dir,'library'),foreign=await temp(t);
 await writeFile(path.join(foreign,'.ready'),'external');
 await symlink(foreign,dest,process.platform==='win32'?'junction':'dir');
 await assert.rejects(ensurePackage({from:codeDir,dest,hash:pins.libraries.lock,ci:assert.fail,run:assert.fail}),
  {code:'VERIFIER_UNSAFE_PATH'});
 assert.equal(await readFile(path.join(foreign,'.ready'),'utf8'),'external');
});
