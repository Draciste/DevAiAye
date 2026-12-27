import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {describeParityContract} from '../tools/parity-contract.mjs';
import {inspectBrowserArtifact} from '../tools/artifact-inspect059.mjs';
import {readGuide} from '../tools/guide-resources.mjs';
import {mediaFeatures} from '../tools/environment-media.mjs';
import {additionalOptions} from '../tools/developer-schemas.mjs';
import index from '../docs/guide-index.json' with {type:'json'};

test('Operating guide references resolve two hops including bare filenames and actual recovery instructions',async()=>{
 const hops=new Map();
 for(const file of Object.keys(index.files)){
  const guide=await readGuide({id:file});
  for(const line of guide.text.split('\n')){
   for(const hit of line.matchAll(/(?:^|[\s`(<"'])([A-Za-z][\w.-]*\.md)\b/g))hops.set(hit[1],file);
  }
 }
 for(const [id,file] of hops)assert.ok((await readGuide({id})).bytes,file+' -> '+id);
 for(const [id,text] of [['IDENTITY061.md','coordinateSpace'],['WORKFLOW061.md','validationGuard'],['DIAGNOSTIC061.md','acknowledgeCost'],
  ['DISPLAY051.md','acknowledgeUnknownReset'],['REFINEMENTS058.md','1,000 items']]){
  assert.ok(hops.has(id),id);
  assert.ok((await readGuide({id})).text.includes(text),id);
 }
 const bindings=[
  ['browser.listDirectoryUploads','DIRECTORY_UPLOAD_LIFETIME','releaseDirectoryUpload(handle, {acknowledge:true})'],
  ['browser.configureMetrics','COMMUNITY030_WORKFLOWS','configureMetrics({enabled:true})'],
  ['browser.finishMeasurement','COMMUNITY030_WORKFLOWS','acceptedOutput,accepted:true'],
  ['browser.openDiagnostics','ACCESS_WORKFLOWS','recoveryHandle'],
  ['local.compareWorkflow061','WORKFLOW061','currentDirectory']
 ];
 for(const [id,file,indicator] of bindings){
  const found=await readGuide({id});
  assert.equal(found.guide,'docs/'+file+'.md',id);
  assert.ok(found.text.includes(indicator),id);
  const other=await readGuide({id:'docs/BATCH047_WORKFLOWS.md'});
  assert.equal(other.text.includes(indicator),false,id);
 }
 await assert.rejects(readGuide({id:'missing_000.md'}),{code:'GUIDE_UNKNOWN'});

 // The seven forwarding documents are shipped on their own. A valid anchor
 // can still scroll to the title of the collection instead of the chapter.
 for(const [name,heading] of [
  ['CAPTURE058','Capture constraint hints'],['PRINT059','Print-media comparison'],
  ['MEDIA040_NOTES','Media diagnostics v0.4.0'],['MEDIA083','Media fixes 083'],
  ['OBSERVATION059','Observation and capture preparation'],
  ['OBSERVATION082','Reuse the original acquired observation'],
  ['EVIDENCE059','Local browser evidence assessment']
 ]){
  const redirect=await readFile(new URL('../docs/'+name+'.md',import.meta.url),'utf8');
  const link=redirect.match(/\[Read the current guide\]\((guides\/[\w-]+\.md)#([\w-]+)\)/);
  assert.ok(link,name);
  const file='docs/'+link[1], anchor=link[2];
  const chapter=await readGuide({id:file+'#'+anchor});
  const alias=await readGuide({id:name});
  assert.equal(chapter.guideId,name);
  assert.equal(chapter.scope,'section');
  assert.equal(alias.text,chapter.text);
  assert.ok(chapter.text.startsWith('# '+heading),name);
  const whole=await readGuide({id:file});
  const marker='<a name="'+anchor+'"></a>\n<!-- guide: '+name+' -->\n\n';
  assert.equal(whole.text.split(marker).length,2,name);
  assert.ok(whole.text.includes(marker+chapter.text),name);
  // These collections have a plain ATX title. Guard its generated fragment
  // independently of the explicit guide markers in the package index.
  const title=whole.text.split('\n',1)[0];
  assert.match(title,/^# \S/u);
  const fragment=title.slice(2).trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu,'').replaceAll(' ','-');
  assert.notEqual(fragment,anchor,
    name+' shares a fragment with the collection title');
 }
});

test('Discovery separates growing lists, browser and panel selection, current URL and reading PDF pages',()=>{
 const intent=(query,ids,recipe,next)=>{
  const response=describeCatalogue({query});
  const found=response.items.map(x=>x.id);
  for(const id of ids)assert.ok(found.includes(id),query+' '+id);
  assert.match(response.queryNext,next);
  if(!recipe)return;
  assert.ok(response.relatedRecipes.items.some(r=>r.id===recipe),query);
  const route=describeCatalogue({recipe});
  assert.ok(route.steps.length>0&&route.steps.every(x=>x.availableInCatalogue),recipe);
 };
 intent('Nekonečný seznam',['browser.traverse','browser.traverseVirtualList'],'scan-growing-list',/recycled/);
 intent('přepnutí záložky',['browser.tabs','browser.claim','browser.controlCandidates'],'choose-tab',/bookmark/);
 intent('current URL',['browser.identity','browser.tabs'],null,/document URL/);
 for(const q of ['přečti PDF','precti pdf','přečti prosím PDF','přečti PDF soubor','Read PDF'])
  intent(q,['local.inspectBrowserArtifact','browser.navigationStatus072'],'read-pdf-text',/kind:pdf-text/);
 const pdf=describeCatalogue({recipe:'read-pdf-text'});
 assert.equal(pdf.steps.at(-1).options.kind,'pdf-text');
 assert.ok(pdf.steps.at(-1).requiredFields.includes('expectedSha256'));
 for(const query of ['nesmyslzzr','žádnáTakováVěc','zxQ992_😀','不存在的函數992']){
  const r=describeCatalogue({query});
  assert.equal(r.matched,0);assert.equal(r.suggestions,undefined);assert.equal(r.relatedRecipes.matched,0);
 }
});

const temp=async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-pages-'));
 t.after(()=>rm(dir,{force:true,recursive:true}));return dir;
};
const hash=data=>createHash('sha256').update(data).digest('hex');
function doc(messages,fontSize=20){
 const parts=['<</Type /Catalog /Pages 2 0 R>>','<</Type /Pages /Count '+messages.length+
  ' /Kids ['+messages.map((x,i)=>(4+2*i)+' 0 R').join(' ')+']>>','<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>'];
 for(const text of messages){
  const body=text?'BT /F1 '+fontSize+' Tf 56 700 Td ('+text+') Tj ET':'q Q';
  parts.push('<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <</Font <</F1 3 0 R>>>> /Contents '+(parts.length+2)+' 0 R>>',
   '<</Length '+body.length+'>>\nstream\n'+body+'\nendstream');
 }
 let pdf='%PDF-1.4\n',table='xref\n0 '+(parts.length+1)+'\n0000000000 65535 f \n';
 for(const [i,p] of parts.entries()){
  table+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
  pdf+=(i+1)+' 0 obj\n'+p+'\nendobj\n';
 }
 return Buffer.from(pdf+table+'trailer\n<</Size '+(parts.length+1)+' /Root 1 0 R>>\nstartxref\n'+pdf.length+'\n%%EOF\n');
}

import {copyPdf,printOnlyPdf,protectedPdf} from './fixtures/pdf-permissions.mjs';
async function permissionPage(t,bytes){
 const file=path.join(await temp(t),'permissions.pdf');
 await writeFile(file,bytes);
 return (await inspectBrowserArtifact({path:file,kind:'pdf-text',page:1,expectedSha256:hash(bytes)})).analysis;
}

test('A PDF with explicit copy permission yields the selected text through the worker',async t=>{
 const page=await permissionPage(t,copyPdf);
 assert.equal(page.state,'text-observed');
 assert.equal(page.text.trim(),'PERMISSION 714');
 assert.equal(page.page,1);
});

test('A print-only PDF returns a permission decision and no extracted text',async t=>{
 const page=await permissionPage(t,printOnlyPdf);
 assert.equal(page.state,'unread');
 assert.equal(page.text,null);
 assert.equal(page.reason,'copy-permission-unavailable');
 assert.doesNotMatch(JSON.stringify(page),/PERMISSION 714/);
});

test('A PDF that needs a password remains unread even if it would otherwise allow copying',async t=>{
 const page=await permissionPage(t,protectedPdf);
 assert.equal(page.state,'unread');
 assert.equal(page.text,null);
 assert.equal(page.reason,'password-required');
 assert.doesNotMatch(JSON.stringify(page),/PERMISSION 714/);
});

test('PDF text enforces the byte cap on its entire response including the path and escaped text',async t=>{
 const dir=await temp(t),file=path.join(dir,'Žluťoučký kůň 💡 '+('é'.repeat(38))+'.pdf');
 const text='Data "A" #'.repeat(31), bytes=doc([text],2);
 await writeFile(file,bytes);
 const read=maxOutputBytes=>inspectBrowserArtifact({path:file,kind:'pdf-text',expectedSha256:hash(bytes),maxOutputBytes});
 const full=await read(8192),size=r=>Buffer.byteLength(JSON.stringify(r)),exact=size(full);
 assert.ok(exact>1024);
 assert.equal(full.analysis.text.trim(),text);
 assert.equal(full.analysis.items,1);
 assert.deepEqual(await read(exact),full);
 for(const max of [exact-1,1024]){
  const limited=await read(max);
  assert.ok(size(limited)<=max);
  assert.equal(limited.source.sha256,hash(bytes));
  assert.equal(limited.analysis.state,'partial');
  assert.equal(limited.analysis.limit,'maxOutputBytes');
  assert.equal(limited.analysis.text,null);
  assert.equal(limited.analysis.items,0);
 }
});

test('Cold PDF text has its own budget and an explicit shorter limit still wins',async t=>{
 const file=path.join(await temp(t),'first-read.pdf'), bytes=doc(['REPORT 810']);
 await writeFile(file,bytes);
 const read=async(kind,timeoutMs)=>{
  let origin=true;
  const timer=t.mock.method(performance,'now',()=>{if(origin){origin=false;return 0;}return 6100;});
  try {return await inspectBrowserArtifact({path:file,kind,timeoutMs,expectedSha256:hash(bytes)});}
  finally {timer.mock.restore();}
 };
 await assert.rejects(read('pdf',undefined),{code:'ANALYSIS_DEADLINE'});
 await assert.rejects(read('pdf-text',5000),{code:'ANALYSIS_DEADLINE'});
 assert.equal((await read('pdf-text',undefined)).analysis.text.trim(),'REPORT 810');
});
test('Worker replies received at or after the inspection deadline cannot certify a page',async t=>{
 const file=path.join(await temp(t),'late-read.pdf'), bytes=doc(['REPORT 421']);
 await writeFile(file,bytes);
 let replied=false,at;
 const original=Worker.prototype.once;
 t.mock.method(Worker.prototype,'once',function(name,f){
  if(name!=='message')return original.call(this,name,f);
  return original.call(this,name,function(value){replied=true;return f.call(this,value);});
 });
 const timer=t.mock.method(performance,'now',()=>replied?at:0);
 try {
  for(const end of [24000,24001,23999]){
   at=end;replied=false;
   const request=inspectBrowserArtifact({path:file,kind:'pdf-text',page:1,expectedSha256:hash(bytes),timeoutMs:24000});
   if(end<24000)assert.equal((await request).analysis.text.trim(),'REPORT 421');
   else await assert.rejects(request,{code:'ANALYSIS_DEADLINE'});
   assert.equal(replied,true);
  }
 }finally{timer.mock.restore();}
});
test('PDF text is derived from the exact digest and selected page even under equal technical summaries',async t=>{
 const file=path.join(await temp(t),'report Ω.pdf');
 const a=doc(['REPORT 421','REPORT 810','']),b=doc(['REPORT 810','REPORT 421','']);
 assert.equal(a.length,b.length);
 const read=(kind,page,expectedSha256)=>inspectBrowserArtifact({path:file,kind,page,expectedSha256,timeoutMs:24000});
 await writeFile(file,a);
 const original=await read('pdf');
 assert.equal(original.analysis.state,'lexical-scan');
 assert.match(original.analysis.next,/pdf-text/);
 const page=await read('pdf-text',1,hash(a));
 assert.equal(page.analysis.state,'text-observed');assert.equal(page.analysis.text.trim(),'REPORT 421');
 assert.equal((await read('pdf-text',2,hash(a))).analysis.text.trim(),'REPORT 810');
 const blank=(await read('pdf-text',3)).analysis;
 assert.equal(blank.state,'unread');assert.equal(blank.text,null);assert.match(blank.next,/OCR/);
 assert.equal((await read('pdf-text',4)).analysis.reason,'page-out-of-range');
 await assert.rejects(read('pdf',1),/Invalid PDF page/);
 await assert.rejects(read('pdf-text',0),/Invalid PDF page/);
 await writeFile(file,b);
 assert.deepEqual((await read('pdf')).analysis,original.analysis);
 await assert.rejects(read('pdf-text',1,hash(a)),{code:'ARTIFACT_IDENTITY_MISMATCH'});
 assert.equal((await read('pdf-text',1,hash(b))).analysis.text.trim(),'REPORT 810');
 await writeFile(file,'REPORT 421');assert.equal((await read('pdf-text')).analysis.state,'unread');
});

test('Every registered developer entry has a usable options or handle shape and conditional fields',()=>{
 const require=createRequire(new URL('../runtime/package.json',import.meta.url));
 const Ajv=require('ajv'),ajv=new Ajv({strict:false});
 const extended=additionalOptions({inspectFrames:describeParityContract('browser.inspectFrames').inputSchema,editorText:describeParityContract('browser.editorText').inputSchema});
 const checks=new Map();
 for(const key of Object.keys(extended)){
  const id='browser.'+key;
  const {inputSchema,schemaArgument}=describeParityContract(id);
  assert.equal(schemaArgument,'options',id);
  const validate=ajv.compile(inputSchema);checks.set(key,validate);
  assert.equal(validate({badKey123:true}),false,id);
 }
 assert.equal(checks.get('startCPUProfile')({}),false);
 assert.equal(checks.get('startCPUProfile')({backend:'profiler',acknowledgeExclusive:true}),true);
 assert.equal(checks.get('restoreEnvironment')({reconcileTo:{document:'1',connectionDocument:'2'}}),false);
 assert.equal(checks.get('richAppAction')({acknowledgeAction:true}),false);
 assert.equal(checks.get('verifyBrowserJob')({selector:'div',text:'Approved'}),true);
 assert.equal(checks.get('observeEvidence')({selector:'main',query:'actual',markerMode:'attached'}),true);
 assert.equal(checks.get('sampleMedia')({selector:'video',durationMs:99}),false);
 assert.equal(checks.get('sampleMedia')({selector:'video',durationMs:100}),true);
 assert.equal(checks.get('readMediaObserver')({cursor:0,limit:2000}),true);
 assert.equal(checks.get('readMediaObserver')({cursor:0,limit:2001}),false);
 const change=changes=>checks.get('environmentScenario')({acknowledge:true,expectedDocument:'D',acknowledgeReset:true,changes});
 assert.equal(change({}),false);
 assert.equal(change({viewport:{width:1024,height:768,dpr:1},timezone:'Europe/Prague',locale:'cs-CZ'}),true);
 assert.equal(change({viewport:{width:1024,height:768}}),false);
 assert.equal(change({network:{offline:false,latency:0,downloadThroughput:-2,uploadThroughput:-1}}),false);
 assert.equal(change({network:{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:0}}),true);
 assert.equal(change({userAgent:'Test\nSecond'}),false);
 for(const media of [{},{inherited:true},{colorScheme:'blue'},{colorScheme:'dark','prefers-color-scheme':'dark'},{constructor:'more'}]){
  assert.equal(change({media}),false);assert.throws(()=>mediaFeatures(media),/media feature/);
 }
 for(const media of [{colorScheme:'dark'},{'prefers-color-scheme':'dark'}]){
  assert.equal(change({media}),true);
  assert.deepEqual(mediaFeatures(media),[{name:'prefers-color-scheme',value:'dark'}]);
 }
 const observation=versions=>checks.get('observeEvidence')({selector:'article',query:'test',previous:{kind:'ai-observation',dependencyVersions:versions}});
 assert.equal(observation({content:'bad-hash'}),false);assert.equal(observation({content:'a'.repeat(64),locale:null}),true);
 const graph=options=>checks.get('richAppSnapshot')({kind:'plotly',path:['app'],acknowledgeData:true,...options});
 assert.equal(graph({limit:10001}),false);assert.equal(graph({maxNodes:5001}),false);
 const file={output:'snapshot.dat',maxBytes:10240,acknowledgeCost:true};
 assert.equal(graph({...file,maxNodes:5001}),true);assert.equal(graph({...file,limit:10001}),true);
 assert.equal(graph({...file,limit:10001,kind:'model'}),false);
});

test('Real MCP tools/call returns the exact method and matching schema for every guided request', {timeout:180000}, async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-contracts-'));
 const child=spawn(process.execPath,[fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url))],{
  cwd:dir,env:{...process.env,DEVAIAYE_STATE_DIR:dir,DEVAIAYE_UPDATE_DIR:dir,DEVAIAYE_UPDATE_MODE:'manual',NO_UPDATE_NOTIFIER:'1'},stdio:['pipe','pipe','inherit']});
 const input=createInterface({input:child.stdout,crlfDelay:Infinity});
 const finished=once(child,'close');
 t.after(async()=>{
  input.close();
  if(child.exitCode===null&&child.signalCode===null)child.kill();
  await finished;
  await rm(dir,{recursive:true,force:true,maxRetries:3});
 });
 const read=input[Symbol.asyncIterator]();
 let id=0;
 const send=async(method,params,notify=false)=>{
  const request={jsonrpc:'2.0',method,params,...(notify?{}:{id:++id})};
  child.stdin.write(JSON.stringify(request)+'\n');if(notify)return;
  const {value}=await read.next();assert.ok(value,method);
  const msg=JSON.parse(value);assert.equal(msg.id,id);
  assert.equal(msg.error,undefined,JSON.stringify(msg.error));return msg.result;
 };
 const call=async(name,args)=>{
  const msg=await send('tools/call',{name,arguments:args});
  assert.ok(!msg.isError,name+' '+JSON.stringify(args));
  return JSON.parse(msg.content[0].text);
 };
 await send('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qualification',version:'1'}});
 await send('notifications/initialized',{},true);
 const rows=describeCatalogue({full:true}).items;
 for(const row of rows){
  const {item}=await call('devaiaye_catalog',{id:row.id});
  assert.equal(item.id,row.id);
  if(row.surface==='dev')assert.ok(item.schemaAvailable,row.id);
  if(!item.schemaAvailable) {
   assert.doesNotMatch(JSON.stringify(item.invoke),/Fill required options from inputSchema/);continue;
  }
  const exact=await call('devaiaye_schema',{method:row.id});
  const expected={'browser.developerFeature':'browser.dev','browser.discover':'browser.tabs'}[row.id]??row.id;
  assert.equal(exact.id,expected);assert.ok(exact.inputSchema,row.id);
  assert.deepEqual(exact.inputSchema,item.inputSchema,row.id);
  const target=item.invoke.mcp?.schemaId;
  if(target&&target!==row.id){
   assert.equal(target,row.id==='browser.attach'?'mcp.browser.attach':expected);
   const wrapper=await call('devaiaye_schema',{method:target});assert.equal(wrapper.id,target);
   assert.equal(wrapper.schemaArgument,'arguments');assert.ok(wrapper.inputSchema);
  }
 }
 const file=path.join(dir,'sample.pdf');const bytes=doc(['REPORT 810']);await writeFile(file,bytes);
 const {analysis}=await call('devaiaye_artifact',{method:'inspectBrowserArtifact',request:{path:file,expectedSha256:hash(bytes),kind:'pdf-text',page:1,timeoutMs:24000}});
 assert.equal(analysis.text.trim(),'REPORT 810');
 child.stdin.end();assert.equal((await finished)[0],0);
});

test('Every catalogue guide names the requested operation on the public read route',async()=>{
 const entries=describeCatalogue({full:true}).items;
 const missing=[];
 for(const item of entries){
  const found=await readGuide({id:item.id});
  if(!found.text.toLowerCase().includes(item.name.toLowerCase()))missing.push(item.id);
 }
 assert.deepEqual(missing,[]);
});

test('Published first-run example records the selected record, reuses it and rejects a different signed-in account',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<div class=user>Účet <b>Eva</b></div><div class=ready></div><section><b>B1</b><em>věc</em></section><p id=data>Data Eva B1 věc</p>');
 const {text}=await readGuide({id:'WORKFLOW061.md'});
 const body=text.split('```js\n')[1].split('```')[0];
 const client=Object.fromEntries(['batchPreflight','runWorkflow','saveValidatedPlan'].map(k=>[k,(tab,o)=>c[k](tab,structuredClone(o))]));
 const runId='example-one',checkpointDirectory=path.join(c.dir,'batches',runId);
 const cache=await runInNewContext('(async()=>{'+body+'\nreturn cache;})()',{client,tabId:1,runId,checkpointDirectory});
 const reused=await c.runValidatedPlan(1,{cache,runId:'second-run'});
 assert.equal(reused.status,'completed');
 await page.locator('.user b').evaluate(b=>{b.textContent='Pavel';});
 let dispatched=0;
 const read=c.readPage.bind(c);
 c.readPage=(...args)=>{dispatched++;return read(...args);};
 await assert.rejects(c.runValidatedPlan(1,{cache,runId:'third-run'}),{code:'WORKFLOW_CACHE_STALE'});
 assert.equal(dispatched,0);
});
