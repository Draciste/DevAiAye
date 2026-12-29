import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm, realpath} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {qualifyOptions} from '../tools/update/process.mjs';

test('optional installations follow a managed upgrade without promoting absence to a requirement',async t=>{
  const dir=await realpath(await mkdtemp(join(tmpdir(),'devaiaye-optional-')));
  const previous=join(dir,'before'), next=join(dir,'after');
  const current=process.env.DEVAIAYE_MCP_SDK;
  t.after(async()=>{
    if(current===undefined)delete process.env.DEVAIAYE_MCP_SDK;
    else process.env.DEVAIAYE_MCP_SDK=current;
    await rm(dir,{recursive:true,force:true,maxRetries:3});
  });
  delete process.env.DEVAIAYE_MCP_SDK;
  const root=join(next,'runtime','readers');
  await mkdir(root,{recursive:true});
  assert.deepEqual(await qualifyOptions(next,{previous}),[]);
  process.env.DEVAIAYE_MCP_SDK='2';
  await assert.rejects(qualifyOptions(next),{code:'OPTIONAL_GROUP_MISSING'});
  process.env.DEVAIAYE_MCP_SDK='1';
  await mkdir(join(previous,'runtime','readers','node_modules'),{recursive:true});
  await assert.rejects(qualifyOptions(next,{previous}),{code:'OPTIONAL_GROUP_MISSING'});

  const dependencies={'@mozilla/readability':'0.6.0','tesseract.js':'7.0.0'};
  const packages={'':{dependencies}};
  for(const [name,version] of Object.entries(dependencies)){
    const lib=join(root,'node_modules',name);
    await mkdir(lib,{recursive:true});
    const manifest={name,version,main:'index.js'};
    packages['node_modules/'+name]={version};
    await writeFile(join(lib,'package.json'),JSON.stringify(manifest));
    await writeFile(join(lib,'index.js'),'module.exports = { Readability() {}, createWorker() {} };');
  }
  await writeFile(join(root,'package.json'),JSON.stringify({dependencies}));
  await writeFile(join(root,'package-lock.json'),JSON.stringify({packages}));
  assert.deepEqual(await qualifyOptions(next,{previous}),['readers']);
  await writeFile(join(root,'node_modules','tesseract.js','index.js'),'module.exports = {};');
  await assert.rejects(qualifyOptions(next,{previous}),{code:'SUBPROCESS_FAILED'});
  await rm(join(root,'node_modules'),{recursive:true,force:true,maxRetries:3});
  await writeFile(join(root,'node_modules'),'partial');
  await assert.rejects(qualifyOptions(next,{previous}),{code:'OPTIONAL_PATH_INVALID'});
});
