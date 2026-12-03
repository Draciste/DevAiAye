import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {accessSurface081Methods} from '../tools/access-surface081.mjs';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {openBrowserAsset} from '../tools/browser-asset-transfer.mjs';
import {browserAudit064Methods} from '../tools/browser-audit064.mjs';
import {frameSummaryMethods} from '../tools/browser-frame-summary050.mjs';
import {offline071Methods} from '../tools/browser-offline071.mjs';
import {subtreeMethods} from '../tools/browser-subtrees.mjs';
import {readArtifact,writeArtifact,queryArtifact,diffArtifacts} from '../tools/local-artifacts.mjs';
import {lookupSourceMap} from '../tools/profile-analysis.mjs';
import {discoverDataCandidates} from '../tools/source-adapters.mjs';
import {inlineMappedLocations061} from '../tools/source-map061-identity.mjs';
import {observationLines,observationLimits} from '../tools/observation-source.mjs';

test('bounded observation line framing preserves CRLF, Unicode and exact limits',()=>{
 assert.deepEqual(observationLines('Čau\r\n🏹\n'),['Čau','🏹','']);
 const first='x'.repeat(999)+'🏹';
 assert.deepEqual(observationLines(first+'!'),[first,'!']);
 assert.equal(observationLines('\n'.repeat(observationLimits.items-1)).length,observationLimits.items);
 assert.throws(()=>observationLines('\n'.repeat(observationLimits.items)),{code:'OBSERVATION_SOURCE_LIMIT'});
});

test('recon compares complete metadata and reads only complete source-map directives',()=>{
 const baseURL='https://example.com/',url=baseURL+'data.json';
 const prefix='x'.repeat(512),head='//# sourceMappingURL=/maps/';
 const shared={observed:[{url,version:prefix+'a',mime:prefix+'z'},{url,version:prefix+'b',mime:prefix+'w'}],baseURL};
 const partial=discoverDataCandidates({...shared,scriptText:head+'sample.map',maxScriptChars:head.length+2});
 const [record]=partial.candidates;
 assert.equal(partial.candidates.length,1);
 assert.deepEqual(record.conflictDetails,{mime:{distinctObserved:2,valuesTruncated:true},version:{distinctObserved:2,valuesTruncated:true}});
 assert.equal(record.evidence[0].version,prefix);
 const complete=discoverDataCandidates({...shared,scriptText:head+'sample.map'});
 assert.equal(complete.candidates[1].url,baseURL+'maps/sample.map');
 const oversized=discoverDataCandidates({baseURL,scriptText:head+'x'.repeat(2048)+'.map'});
 assert.equal(oversized.candidates.length,0);
 assert.equal(oversized.coverage.sourceMapDirective,'directive-over-budget');
});

test('source-map lookup and exact mapping preserve distinct line and column semantics',()=>{
 const map={version:3,sources:['a.js'],names:[],mappings:'AAAA,CAAC;AACA'};
 const script='const value=1;\n//# sourceMappingURL=out.map';
 const exact=inlineMappedLocations061(script,{map,source:'a.js',line:0});
 assert.deepEqual(exact.positions,[{lineNumber:0,columnNumber:0,originalColumn:0},{lineNumber:0,columnNumber:1,originalColumn:1}]);
 assert.equal(lookupSourceMap(map,{line:1,column:0}).match.original.line,1);
 assert.throws(()=>lookupSourceMap(map,{line:1,column:0,maxSegments:2}),/segment limit/i);
});

test('CSV distinguishes spreadsheet-oriented and exact data at the writer and reader',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-092-artifact-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const metadata={kind:'original',source:'local fixture',method:'capture',fidelity:'text',identity:{},schema:{},query:{},capturedAt:'2026-11-29T00:00:00Z',transformations:[]};
 const input={format:'csv',fields:['amount'],records:[{amount:'-42'}],maxBytes:4096,metadata};
 const raw=path.join(dir,'raw.csv');
 await assert.rejects(writeArtifact({...input,path:raw}),{code:'WARNING_ACK_REQUIRED'});
 await writeArtifact({...input,path:raw,spreadsheetSafe:false});
 const exact=await readArtifact({path:raw,maxBytes:4096});
 assert.equal(exact.manifest.csvInterpretation.mode,'exact-data');
 assert.deepEqual(exact.records,input.records);
 const derived=await writeArtifact({...input,path:path.join(dir,'derived.csv'),metadata:{...metadata,kind:'derived'}});
 assert.equal(derived.manifest.csvInterpretation.mode,'spreadsheet-oriented');
 const stored=await readArtifact({path:derived.path,maxBytes:4096});
 assert.equal(stored.records[0].amount,"'-42");
 const comparison=diffArtifacts(exact,stored,{key:'amount'});
 assert.equal(comparison.comparisonBasis,'stored-values');
 assert.equal(comparison.interpretation.after.csvInterpretation.mode,'spreadsheet-oriented');
 assert.ok(comparison.interpretation.after.transformations.length);
 const queried=queryArtifact(stored,{where:{amount:'-42'}});
 assert.equal(queried.total,0);
 assert.equal(queried.matchBasis,'stored-values');
 assert.equal(queried.interpretation.csvInterpretation.mode,'spreadsheet-oriented');
});

test('browser media reports pre-dispatch trust requirements before evaluation',async()=>{
 const binding='connection',url='https://example.com/media';
 const client={session:'fixture',leases:new Map([[1,{tabId:1,connectionDocument:binding,claimGeneration:'fixture'}]]),
  identity:async()=>({url,document:'fixture'}),targetCode:()=>assert.fail('Unexpected page evaluation')};
 await assert.rejects(openBrowserAsset(client,1,url),{code:'WARNING_ACK_REQUIRED',dispatch:'not-attempted'});
});

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
test('owned Chrome reads keep bounded values distinct from exact source and intent',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1'},async t=>{
 const server=createServer((_req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<main>Owned fixture</main>');});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>closeHttpFixture(server));
 const base='http://127.0.0.1:'+server.address().port;
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({channel:'chrome',headless:true});t.after(()=>browser.close());
 const page=await browser.newPage();await page.goto(base+'/');
 await page.evaluate(async()=>{
  const main=document.querySelector('main');
  const frame=document.createElement('iframe');frame.name='x'.repeat(127)+'🐎';main.append(frame);
  for(const [id,value] of [['exact','Reject all'],['clipped','Reject all'.padEnd(32)+' continued']]){
   const button=document.createElement('button');button.id=id;button.textContent=value;main.append(button);
  }
  for(const href of [null,'','/agent/'+ 'x'.repeat(600),'/agent/short']){
   const anchor=document.createElement('a');anchor.rel='agent';if(href!==null)anchor.href=href;main.append(anchor);
  }
  await caches.open('x'.repeat(2047)+'🐎');
 });
 const binding='fixture',lease={tabId:1,connectionDocument:binding,claimGeneration:'generation'};
 const client={session:'fixture',leases:new Map([[1,lease]]),
  pageProviderBinding092:async()=>binding,
  identity:()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href})),
  targetCode:(_id,code)=>code,run:code=>new AsyncFunction('target',code)(page)};
 const a=await accessSurface081Methods.inspectAccessSurface081.call(client,1,{includeHeuristics:true,maxTextChars:32});
 assert.equal(a.candidates.find(x=>x.id==='exact').suggestedIntent,'opt-out-candidate');
 assert.equal(a.candidates.find(x=>x.id==='clipped').category,'control-label-incomplete');
 assert.equal(a.candidates.find(x=>x.id==='clipped').suggestedIntent,undefined);
 const audit=await browserAudit064Methods.auditAgentReadiness.call(client,1,{});
 const links=audit.scan.advertisedLinks.items;
 assert.deepEqual(links.map(x=>x.destinationState),['absent','empty','truncated','observed']);
 assert.deepEqual(links.map(x=>x.destination),[null,null,null,base+'/agent/short']);
 const offline=await offline071Methods.offlineSnapshot071.call(client,1,{includeCacheNames:true,acknowledgeSensitiveNames:true});
 assert.deepEqual(offline.caches.entries,[{value:'x'.repeat(2047),truncated:true}]);
 const prefix='/'+ 'z'.repeat(1100), observations=[];
 for(const suffix of ['a','b']){
  await page.evaluate(url=>history.replaceState(null,'',url),prefix+suffix);
  const frames=await frameSummaryMethods.frameSummary.call(client,1);
  const routes=await BrowserAccess.prototype.discoverRoutes.call(client,1);
  const controls=await subtreeMethods.controlCandidates.call(client,1,{selector:'main'});
  assert.deepEqual(frames.frames[1].name,'x'.repeat(127));
  assert.equal(frames.frames[1].nameTruncated,true);
  assert.equal(frames.identity.url,null);
  assert.equal(routes.identity.redactedURLKey,frames.identity.redactedURLKey);
  assert.equal(controls.source.redactedURLKey,frames.identity.redactedURLKey);
  observations.push(frames.identity);
 }
 assert.equal(observations[0].urlPreview,observations[1].urlPreview);
 assert.notEqual(observations[0].redactedURLKey,observations[1].redactedURLKey);
});

test('reader measures actual JSON bytes for multilingual and escape-heavy text', async t => {
 const {extractionRuntime}=await import('../tools/extraction-runtime.mjs');
 let source;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{querySelector:()=>({nodeType:3,nodeValue:source})}});
 t.after(()=>delete globalThis.document);
 const read=maxBytes=>extractionRuntime({maxBytes,maxMs:1000,maxVisited:100,maxChars:95000,maxFieldChars:95000,items:[{type:'reader',options:{}}]});
 source='Příliš 🐉 '.repeat(9000);
 const full=read(262144);
 assert.equal(full.results[0].result.text,source);
 assert.equal(full.coverage.endReason,'end');
 source=('\u0000"\\🐉').repeat(18000);
 const partial=read(32768);
 assert.equal(partial.coverage.endReason,'maxBytes');
 assert.ok(partial.results[0]?.result.text.length>1000);
 assert.ok(Buffer.byteLength(JSON.stringify(partial))<=32768);
 assert.ok(partial.results[0].result.text.isWellFormed());
});

test('a late large table row cannot discard the already captured short row', async t => {
 const {extractionRuntime}=await import('../tools/extraction-runtime.mjs');
 const root={nodeType:1,tagName:'TABLE',matches:s=>s==='html'};
 function row(text) {
  const node={nodeType:1,tagName:'TR',matches:s=>s==='tr',parentNode:root};
  node.firstChild={nodeType:3,nodeValue:text,parentNode:node};
  return node;
 }
 const short=row('First row'),long=row(('český " \\ 🐉 ').repeat(9000));
 root.firstChild=short;short.nextSibling=long;
 Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:root,
  querySelector:()=>({nodeType:3,nodeValue:'Second item'})}});
 t.after(()=>delete globalThis.document);
 const result=extractionRuntime({maxBytes:32768,maxMs:2500,maxVisited:100,maxChars:150000,maxFieldChars:150000,
  items:[{type:'extract',recipe:{rowSelector:'tr',maxRows:50,fields:{text:{kind:'text'}}}},{type:'reader',options:{}}]});
 assert.equal(result.results[0].result.rows[0].text,'First row');
 assert.equal(result.itemStatuses[0].status,'partial');
 assert.equal(result.results[1].result.text,'Second item');
 assert.equal(result.coverage.encodedBytes,Buffer.byteLength(JSON.stringify(result)));
 assert.ok(result.coverage.encodedBytes<=32768);
});
