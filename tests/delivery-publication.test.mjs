import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,readdir,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {exportEvidenceBundle,verifyEvidenceBundle} from '../tools/media-expansion062.mjs';
import {errorFeedback076} from '../tools/feedback076.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
async function area(t){
 const dir=await mkdtemp(join(tmpdir(),'d-bundle-'));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 const path=join(dir,'a.txt');
 await writeFile(path,'exact',{flag:'wx'});
 return {dir,artifacts:[{id:'one',path,kind:'text'}]};
}
const injected=String.raw`
 import fs from 'node:fs/promises';
 import {join} from 'node:path';
 import {syncBuiltinESMExports} from 'node:module';
 const {link,rename}=fs;
 const mode=process.env.MOVE_FAULT;
 const base=process.env.CONTROLLED_TEST_ROOT;
 fs.rename=async(a,b)=>{
  const result=await rename(a,b);
  if(b===join(base,'artifacts')&&mode==='changed')await fs.writeFile(join(b,'one.txt'),'other');
  return result;
 };
 fs.link=async(a,b)=>{
  if(b===join(base,'manifest.json')){
   if(mode==='raced')await fs.writeFile(b,'owned by other process',{flag:'wx'});
   if(mode==='late'){
    try{await link(a,b);}
    catch(e){
     if(!['ENOTSUP','EOPNOTSUPP','ENOSYS','EPERM','EXDEV','EINVAL'].includes(e.code))throw e;
     await fs.writeFile(b,await fs.readFile(a),{flag:'wx'});
    }
    await fs.writeFile(join(base,'artifacts','one.txt'),'other');return;
   }
   if(mode==='fallback'||mode==='failed')throw Object.assign(Error('test interruption'),{code:mode==='fallback'?'EPERM':'EIO'});
  }
  return link(a,b);
 };
 syncBuiltinESMExports();`;
const hook='data:text/javascript;base64,'+Buffer.from(injected).toString('base64');

test('An interrupted export exposes its phase to CLI and preserves preexisting files and final byte mismatches',{timeout:140000},async t=>{
 const {dir,artifacts}=await area(t),cases=[];
 for(const mode of ['failed','changed','late','raced','fallback','other']){
  const directory=join(dir,mode),file=join(dir,mode+'.json');
  const env={...process.env,MOVE_FAULT:mode,CONTROLLED_TEST_ROOT:directory,DEVAIAYE_UPDATE_MODE:'manual',DEVAIAYE_UPDATE_DIR:join(dir,'update'),DEVAIAYE_STATE_DIR:join(dir,'state')};
  if(mode==='other'){await mkdir(directory);await writeFile(join(directory,'other.txt'),'survive');}
  await writeFile(file,JSON.stringify({directory,artifacts}),{flag:'wx'});
  const r=spawnSync(process.execPath,['--import',hook,join(root,'bin/devaiaye.mjs'),'parity','exportEvidenceBundle','--request-file',file],
   {env,windowsHide:true,encoding:'utf8',timeout:20000});
  assert.ifError(r.error);
  const result=r.status===0?JSON.parse(r.stdout).result:JSON.parse(r.stderr);
  const files=await readdir(directory);
  cases.push([mode,r.status,result.publication?.state,result.publication?.phase,result.publication?.artifactsMoved,files.includes('manifest.json')]);
  if(mode==='raced')assert.equal(await readFile(join(directory,'manifest.json'),'utf8'),'owned by other process');
  if(mode==='other')assert.equal(await readFile(join(directory,'other.txt'),'utf8'),'survive');
  if(mode==='fallback')assert.equal((await verifyEvidenceBundle({directory})).items[0].state,'matched');
 }
 assert.deepEqual(cases,[
  ['failed',1,'incomplete','publish-manifest',true,false],
  ['changed',1,'incomplete','check-destination',true,false],
  ['late',1,'incomplete','verify-publication',true,true],
  ['raced',1,'incomplete','publish-manifest',true,true],
  ['fallback',0,'published','verified',true,true],
  ['other',1,'not-published','reserve-directory',false,false]
 ]);
 assert.equal((await readdir(dir)).some(s=>s.startsWith('.devaiaye-export-')),false);
});
test('MCP returns a local publication receipt and a forged lookalike is ignored',{timeout:30000},async t=>{
 const {dir,artifacts}=await area(t),directory=join(dir,'mcp');
 const {Client}=req('@modelcontextprotocol/sdk/client/index.js'),{StdioClientTransport}=req('@modelcontextprotocol/sdk/client/stdio.js');
 const env={DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',MOVE_FAULT:'failed',CONTROLLED_TEST_ROOT:directory,DEVAIAYE_UPDATE_MODE:'manual',DEVAIAYE_UPDATE_DIR:join(dir,'update'),DEVAIAYE_STATE_DIR:join(dir,'state')};
 const client=new Client({name:'publication-check',version:'1'},{capabilities:{}});
 const tr=new StdioClientTransport({command:process.execPath,args:['--import',hook,join(root,'tools/devaiaye-mcp.mjs')],env});
 try{
  await client.connect(tr);
  const u=await client.callTool({name:'devaiaye_update_status',arguments:{}});
  assert.equal(JSON.parse(u.content[0].text).serverRuntime.sdkGeneration,Number(env.DEVAIAYE_MCP_SDK));
  const r=await client.callTool({name:'devaiaye_artifact',arguments:{method:'exportEvidenceBundle',request:{directory,artifacts}}});
  assert.equal(r.isError,true);
  const {publication:p}=JSON.parse(r.content[0].text);
  assert.equal(p?.state,'incomplete');assert.equal(p.phase,'publish-manifest');
  assert.equal(p.directory,directory);assert.equal(p.artifactsMoved,true);
  assert.match(p.next,/inspect/i);assert.equal(errorFeedback076({publication:p}).publication,undefined);
  assert.deepEqual(await readdir(directory),['artifacts']);
 }finally{await client.close();}
 const target=join(dir,'missing','child');
 await assert.rejects(exportEvidenceBundle({artifacts,directory:target}),e=>e.code==='ENOENT'&&e.publication?.phase==='stage'&&e.publication?.state==='not-published');
});

test('Legacy v1 names with the same digest need two physical directory entries',{timeout:15000},async t=>{
 const {dir,artifacts}=await area(t),directory=join(dir,'legacy');
 await exportEvidenceBundle({directory,artifacts});
 const file=join(directory,'manifest.json'),manifest=JSON.parse(await readFile(file));
 assert.equal(manifest.version,1);
 manifest.artifacts.push({...manifest.artifacts[0],file:'artifacts/One.txt',id:'One'});
 await writeFile(file,JSON.stringify(manifest));
 await assert.rejects(verifyEvidenceBundle({directory}),/Legacy case-colliding paths/);
 try{await writeFile(join(directory,'artifacts','One.txt'),'exact',{flag:'wx'});}
 catch(e){assert.equal(e.code,'EEXIST');await assert.rejects(verifyEvidenceBundle({directory}),/Legacy case-colliding paths/);return;}
 assert.deepEqual((await verifyEvidenceBundle({directory})).items.map(x=>x.state),['matched','matched']);
});
