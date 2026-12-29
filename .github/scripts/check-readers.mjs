// Release-only. Standalone local OCR in a fresh data directory.
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdir,copyFile} from 'node:fs/promises';
import {qualifyOptions,qualify} from '../../tools/update/process.mjs';
import {mkdtemp,writeFile,readFile,rm,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {doc} from '../../tests/fixtures/labeled-pdf.mjs';
import {inspectBrowserArtifact} from '../../tools/artifact-inspect059.mjs';
import {ensureModel,readModel,modelSources} from '../../tools/ocr-models.mjs';

const dir=await realpath(await mkdtemp(join(tmpdir(),'devaiaye-observation-')));
process.env.DEVAIAYE_UPDATE_DIR=join(dir,'private');
process.env.DEVAIAYE_UPDATE_MODE='manual';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
try{
 const version=JSON.parse(await readFile('RELEASE.json','utf8')).version;
 const previous=await realpath(process.cwd());
 const target=join(dir,'candidate');
 for(const group of ['readers','mcp-v2']){
   const base=join('runtime',group);
   await mkdir(join(target,base),{recursive:true});
   for(const name of ['package.json','package-lock.json'])
     await copyFile(join(previous,base,name),join(target,base,name));
 }
 const groups=['readers','mcp-v2'];
 assert.deepEqual(await qualifyOptions(target,{previous,install:true}),groups);
 assert.deepEqual(await qualifyOptions(target,{previous}),groups);
 for(const sdk of [1,2]){
   process.env.DEVAIAYE_MCP_SDK=String(sdk);
   const report=await qualify(previous,version);
   assert.equal(report.ok,true);
   assert.equal(report.mcp.sdkGeneration,sdk);
   assert.deepEqual(report.optionalGroups,groups);
 }
 console.log(JSON.stringify({version,groups,servers:[1,2],retained:true}));
 const input=doc(['CONTROL 704','','ARCHIVE 981'],34);
 const file=join(dir,'Čtení.pdf');
 await writeFile(file,input);
 const region={x:50,y:50,width:800,height:240};
 const read=async opts=>(await inspectBrowserArtifact({path:file,kind:'pdf-image',page:1,scale:2,
   region,includeImage:true,languages:['ces','eng'],...opts})).analysis;
 const before=await read();
 assert.equal(before.ocr.state,'local-model-missing-or-unverified');
 assert.equal(before.handoff.ocrPerformed,false);
 const models=modelSources();
 for(const m of models)assert.equal((await ensureModel(m.language)).sha256,m.sha256);
 const crop=await read(),blank=await read({page:2});
 assert.equal(blank.ocr.state,'uniform-pixels');
 assert.equal(blank.handoff.ocrPerformed,false);
 assert.equal(crop.handoff.source.sha256,sha(input));
 assert.equal(crop.citation.physicalPage,1);
 assert.equal(crop.citation.embeddedLabel,'20');
 assert.equal(crop.handoff.ocrPerformed,true);
 assert.equal(crop.ocr.loadedModelsVerified,true);
 assert.equal(crop.ocr.verified,false);
 assert.equal(crop.ocr.containsDigits,true);
 assert.deepEqual(crop.ocr.words.map(w=>w.text),['CONTROL','704']);
 assert.deepEqual(crop.ocr.modelDigests,models.map(m=>m.sha256));
 const image=join(dir,'záběr.png'),bytes=Buffer.from(crop.pngBase64,'base64');
 assert.equal(sha(bytes),crop.handoff.provenance.cropSha256);
 await writeFile(image,bytes);
 const local=await read({path:image,kind:'local-image',page:undefined,scale:undefined,region:undefined});
 assert.deepEqual(local.ocr.words.map(w=>w.text),crop.ocr.words.map(w=>w.text));
 for(const [i,w] of local.ocr.words.entries()){
  const b=w.sourceBox;
  assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=region.width&&b.y+b.height<=region.height);
  assert.deepEqual(crop.ocr.words[i].sourceBox,{...b,x:b.x+region.x,y:b.y+region.y});
 }
 const model=join((await readModel('eng')).dir,'eng.traineddata');
 const damaged=await readFile(model);
 damaged[50]^=1;
 await writeFile(model,damaged);
 const after=await read();
 assert.equal(after.ocr.state,'local-model-missing-or-unverified');
 assert.equal(after.handoff.ocrPerformed,false);
 console.log(JSON.stringify({version:crop.ocr.version,verifiedModels:crop.ocr.modelDigests,observed:crop.ocr.words,
  aligned:true,uniform:blank.ocr.state,changed:after.ocr.state}));
}finally{await rm(dir,{recursive:true,force:true,maxRetries:4});}
