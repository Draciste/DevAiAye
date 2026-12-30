import {withDOMReader} from '../tools/dom-native057.mjs';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {BrowserAccess,nativeCommand} from '../tools/browser-access.mjs';
import {accessSurface081Methods} from '../tools/access-surface081.mjs';
import {agentReadinessRuntime064,browserAudit064Methods} from '../tools/browser-audit064.mjs';
import {inspectData066} from '../tools/data-boundary066.mjs';
import {analyzeEncodedArtifact} from '../tools/artifact-analysis057.mjs';
import {receiptAssessment} from '../tools/navigation-assessment072.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {sampleReadiness084,validateReadinessOptions084} from '../tools/readiness-signals084.mjs';
import {prefixUTF16} from '../tools/utf16-slice.mjs';
import {verificationControl081} from '../tools/verification-control081.mjs';
import {verificationFactorySource107} from '../tools/verification-signals107.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const exec=promisify(execFile);
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const bin=name=>fileURLToPath(new URL('../bin/'+name+'.mjs',import.meta.url));
function isolated(root){
 const env={...process.env,DEVAIAYE_STATE_DIR:path.join(root,'state-091'),PWTEST_DAEMON_SESSION_DIR:path.join(root,'daemon-091')};
 for(const key of ['DEVAIAYE_PREVIOUS_INSTALLATION','DEVAIAYE_MANAGED_ROOT'])delete env[key];
 return env;
}
async function temp(t){
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-091-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}

test('HTML preview preserves duplicate identity, stored bytes, CLI and stdio MCP delivery',async t=>{
 const root=await temp(t),source=path.join(root,'example.html'),request=path.join(root,'request.json');
 const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'html-preview-test',version:'1.0.0'});
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[bin('devaiaye-mcp')]});
 t.after(()=>client.close());
 await client.connect(transport);
 for(const n of [126,127,128]){
  const id='a'.repeat(n)+'🐎';
  await writeFile(source,`<div id="${id}"></div><p id="${id}"></p>`);
  const options={path:source,analyze:'html'};
  const without=await analyzeEncodedArtifact(options);
  assert.equal(without.analysis.duplicateIDs[0].preview,undefined);
  const expected={sha256:createHash('sha256').update(id).digest('hex'),count:2,
   preview:n===126?id:'a'.repeat(n),previewTruncated:n!==126};
  await writeFile(request,JSON.stringify({...options,includePreviews:true}));
  const artifactPath=path.join(root,`result-${n}.json`);
  const saved=await analyzeEncodedArtifact({...options,includePreviews:true,output:artifactPath});
  assert.deepEqual(saved.analysis.duplicateIDs,[expected]);
  assert.deepEqual(JSON.parse(await readFile(artifactPath,'utf8')).duplicateIDs,[expected]);
  const result=await exec(process.execPath,[bin('devaiaye'),'parity','analyzeEncodedArtifact','--request-file',request]);
  assert.deepEqual(JSON.parse(result.stdout).result.analysis.duplicateIDs,[expected]);
  const mcp=await client.callTool({name:'devaiaye_artifact',arguments:{method:'analyzeEncodedArtifact',request:{...options,includePreviews:true}}});
  assert.notEqual(mcp.isError,true);
  const resultText=mcp.content.find(item=>item.type==='text'&&JSON.parse(item.text).analysis);
  assert.deepEqual(JSON.parse(resultText.text).analysis.duplicateIDs,[expected]);
 }
});

test('distinct test states stay independent but real cross-root and provider-registry collisions are refused',async t=>{
 const first=await temp(t),second=await temp(t);
 const session='fixture091',env=isolated(first);
 const attach=(root,env)=>new BrowserAccess(session,{root,env}).ensureSessionOrigin();
 await attach(first,env);
 await attach(first,env);
 await assert.rejects(attach(second,env),{code:'LEGACY_SESSION_REQUIRES_RECONCILIATION'});
 await assert.rejects(attach(first,{...env,PWTEST_DAEMON_SESSION_DIR:path.join(first,'changed')}),{code:'LEGACY_SESSION_REQUIRES_RECONCILIATION'});
 await attach(second,isolated(second));
 await attach(first,env);
});

test('transport distinguishes failed preparation and OS start from uncertainty after actual start',async t=>{
 const root=await temp(t),cli=path.join(root,'runtime','node_modules','@playwright','cli');
 await mkdir(cli,{recursive:true});
 const marker=path.join(root,'started');
 await writeFile(path.join(cli,'playwright-cli.js'),`
  require('node:fs').writeFileSync(${JSON.stringify(marker)},'started');
  if(process.argv.includes('--nonzero'))process.exit(12);
  process.stdout.write(JSON.stringify({result:42}));
 `);
 const blocked=path.join(root,'not-a-directory');
 await writeFile(blocked,'fixture');
 const envKeys=['TEMP','TMP','TMPDIR'],previous=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
 try{
  for(const key of envKeys)process.env[key]=blocked;
  for(const size of [16,9000]){
   const args=['run-code','x'.repeat(size)];
   for(const call of [()=>nativeCommand('fixture091',args,{root}),()=>new BrowserAccess('fixture091',{root,env:isolated(root)}).call(args)]){
    await assert.rejects(call(),error=>{
     assert.equal(error.code,'TRANSPORT_PREPARATION_FAILED');assert.equal(error.dispatch,'not-attempted');assert.equal(error.effectUnknown,false);
     assert.equal(mcpErrorResult(error).diagnostic.reason,'temporary-directory');
     return true;
    });
   }
  }
  await assert.rejects(readFile(marker),{code:'ENOENT'});
 }finally{for(const key of envKeys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}}
 await assert.rejects(nativeCommand('fixture091',['run-code','async()=>42'],{root,cwd:path.join(root,'absent')}),
  {code:'TRANSPORT_START_FAILED',dispatch:'not-attempted',effectUnknown:false});
 let checks=0;
 await assert.rejects(nativeCommand('fixture091',['run-code','async()=>42'],{root,admissionGuard(){checks++;throw Error('fixture cancelled');}}),
  {dispatch:'not-attempted',effectUnknown:false});
 assert.equal(checks,1);
 await assert.rejects(readFile(marker),{code:'ENOENT'});
 await assert.rejects(nativeCommand('fixture091',['run-code','async()=>42','--nonzero'],{root}),
  {dispatch:'attempted-effect-unknown',effectUnknown:true});
 assert.equal(await readFile(marker,'utf8'),'started');
 assert.equal(await nativeCommand('fixture091',['run-code','async()=>42'],{root}),42);
});

test('native dialog CLI preserves a bounded reply without claiming that the modal closed',async t=>{
 const root=await temp(t),cli=path.join(root,'runtime','node_modules','@playwright','cli');
 await mkdir(cli,{recursive:true});
 await writeFile(path.join(cli,'playwright-cli.js'),`
  const raw=process.argv.includes('--report-text')?{text:"Fixture page content"}:{};
  if(process.argv.includes('--error'))Object.assign(raw,{isError:true,error:"No dialog visible"});
  process.stdout.write(JSON.stringify(raw));
  if(process.argv.includes('--nonzero'))process.exitCode=1;
 `);
 for(const args of [['dialog-dismiss'],['dialog-accept','--report-text']]){
  const reply=await nativeCommand('dialog-envelope',args,{root});
  assert.equal(reply.kind,'playwright-dialog-command');
  assert.equal(reply.dialogEffect,'unverified');
  assert.ok(!JSON.stringify(reply).includes('Fixture page content'));
 }
 for(const args of [['dialog-dismiss','--error'],['dialog-dismiss','--nonzero'],['run-code','async()=>42']])
  await assert.rejects(nativeCommand('dialog-envelope',args,{root}),{code:'TRANSPORT_RESULT_UNAVAILABLE'});
});

test('an owned tab survives verified non-dispatch of its navigation',async t=>{
 const root=await temp(t),client=new BrowserAccess('open-fixture091',{root,env:isolated(root)});
 let creations=0,navigation=0;
 client.info=async()=>({connectionDocument:'fixture-document'});
 client.bridgeCall=async action=>{
  assert.equal(action,'tab.create');creations++;
  return {tabId:2,state:'enrolled'};
 };
 client.targetCode=async(_id,code)=>code;
 client.run=async code=>{
  navigation++;
  return nativeCommand('open-fixture091',['run-code',code],{root,cwd:path.join(root,'absent')});
 };
 await assert.rejects(client.open('https://example.invalid/'),error=>{
  assert.equal(error.code,'OPEN_NAVIGATION_NOT_DISPATCHED');
  assert.equal(error.navigationDispatch,'not-attempted');assert.equal(error.effectUnknown,false);
  assert.equal(error.diagnostic.reason,'process-start');
  assert.equal(error.navigationReceipt.commandOutcome,'not-dispatched');
  assert.equal(mcpErrorResult(error).navigationReceipt.commandOutcome,'not-dispatched');
  return true;
 });
 assert.equal(creations,1);assert.equal(navigation,1);
 assert.equal(client.leases.get(2).owned,true);
 const receipt=JSON.parse(await readFile(path.join(client.dir,'navigation-2.json'),'utf8'));
 const context={session:client.session,tabId:2,connectionDocument:receipt.connectionDocument,attemptId:receipt.attemptId};
 const assess=input=>receiptAssessment(input,context,null,null,'https://example.invalid/','fixture');
 assert.equal(assess(receipt).commandOutcome,'not-dispatched');
 assert.equal(assess({...receipt,commandOutcome:'unknown'}).commandOutcome,'unknown');
 assert.equal(assess({...receipt,committedDocument:'contradictory'}).state,'invalid');
});

test('disposable Chrome preserves each title, form field, label and refresh declaration at its own boundary',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1'},async t=>{
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({channel:'chrome',headless:true});
 t.after(()=>browser.close());
 const context=await browser.newContext(),page=await context.newPage(),other=await context.newPage();
 const binding='d'.repeat(64),provider=new BrowserAccess('disposable-provider091');
 provider.run=code=>new AsyncFunction('page','return ('+code+')(page)')(page);
 await provider.pageProviderCall092('bind',binding);
 await other.evaluate(()=>{document.title='Unaffected title';});
 let originalId;
 for(const n of [298,299,300]){
  await page.evaluate(value=>{document.title=value;},'x'.repeat(n)+'🐎');
  const result=await provider.pageProviderCall092('tabs',binding);
  inspectData066(result);assert.equal(result.tabs.length,2);assert.equal(result.tabs[1].title,'Unaffected title');
  const [row]=result.tabs;
  originalId??=row.id;assert.equal(row.id,originalId);
  assert.equal(row.title,'x'.repeat(n)+(n===298?'🐎':''));assert.equal(row.titleTruncated,n!==298);
 }
 const dir=await temp(t);
 const client={leases:new Map([[2,{}]]),identity:()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href})),
  targetCode:(_id,code)=>code,run:code=>new AsyncFunction('target',code)(page)};
 for(const n of [198,199,200]){
  const value='x'.repeat(n)+'🐎';
  await page.setContent(`<form id="${value}" name="${value}" toolname="${value}" tooldescription="${value}"></form>`);
  const raw=await page.evaluate(({source,prefix})=>new Function('return ('+source+')')()({maxNodes:100,maxFindings:5},new Function('return ('+prefix+')')()),
   {source:withDOMReader(agentReadinessRuntime064,2),prefix:prefixUTF16.toString()});
  const output=path.join(dir,`audit-${n}.json`);
  const report=await browserAudit064Methods.auditAgentReadiness.call(client,2,{output});
  const [row]=report.scan.forms.items;
  const keys=['id','name','toolName','toolDescription'];
  for(const key of keys)assert.equal(row[key],n===198?value:'x'.repeat(n));
  assert.deepEqual(row.truncatedFields,n===198?[]:keys);
  assert.equal(report.coverage.complete,n===198);
  assert.deepEqual(raw.forms,report.scan.forms);
  assert.deepEqual(JSON.parse(await readFile(output,'utf8')).scan.forms,report.scan.forms);
  inspectData066(report);
 }
 await page.setContent('<main></main>');
 await page.evaluate(()=>{
  const main=document.querySelector('main');
  const add=(id,label)=>{const e=document.createElement('button');e.id=id;e.textContent=label;main.append(e);return e;};
  for(const n of [31,32,33])add('length-'+n,'Reject all'.padEnd(n));
  const comment=add('ignored','Reject all'.padEnd(32));comment.append(document.createComment('ignored'),document.createTextNode(''));
  const clipped=add('scan-limit','Reject all'.padEnd(32));for(let i=0;i<70;i++)clipped.append(document.createComment('ignored'));
  const attr=add('attribute','Wrong text');attr.setAttribute('aria-label','Reject all  ');
 });
 const result=await accessSurface081Methods.inspectAccessSurface081.call(client,2,{maxTextChars:32,includeHeuristics:true,frameBudgetMs:500,frameWaitMs:4000});
 const ids=result.candidates.map(c=>c.id).sort();
 const diagnosis=JSON.stringify({state:result.state,ids,frames:result.frames.map(({state,reason,coverage})=>({state,reason,coverage}))});
 assert.equal(result.state,'observed',diagnosis);
 assert.deepEqual(ids,['attribute','ignored','length-31','length-32','length-33','scan-limit'],diagnosis);
 const rows=Object.fromEntries(result.candidates.map(row=>[row.id,row.label]));
 assert.deepEqual([31,32,33].map(n=>rows['length-'+n].truncated),[false,false,true]);
 assert.equal(rows.ignored.truncated,false);assert.equal(rows['scan-limit'].limitReason,'node-limit');
 assert.deepEqual(rows.attribute,{text:'Reject all',source:'aria-label',truncated:false});
 await page.evaluate(()=>{
  const meta=document.createElement('meta');meta.httpEquiv='refresh';meta.content='99999;url=/'+'x'.repeat(500)+'🐎';document.head.append(meta);
 });
 const sample=await page.evaluate(({source,verification,prefix,signals,options})=>new Function('return ('+source+')')()(options,()=>({visible:true}),new Function('return ('+verification+')')(),new Function('return ('+prefix+')')(),new Function('return ('+signals+')')()()),
  {source:sampleReadiness084.toString(),verification:verificationControl081.toString(),prefix:prefixUTF16.toString(),signals:verificationFactorySource107,options:validateReadinessOptions084({budgetMs:300})});
 assert.equal(sample.refresh[0].truncated,true);inspectData066(sample);
});

test('access inspection retains distinct budget and deadline evidence',async()=>{
 const source={url:'https://example.test/',document:'1'};
 const frame={parentFrame:()=>null};
 const target={evaluate:()=>source,mainFrame:()=>frame,frames:()=>[frame]};
 const client={leases:new Map([[2,{}]]),identity:()=>source,targetCode:(_id,code)=>code,
  run:code=>new AsyncFunction('target',code)(target)};
 const inspect=()=>accessSurface081Methods.inspectAccessSurface081.call(client,2,{frameBudgetMs:1,frameWaitMs:50});
 frame.evaluate=(_fn,p)=>({before:source,after:source,candidates:[],coverage:{truncated:true,endReason:'frameBudgetMs',budget:p.frameBudgetMs}});
 const partial=await inspect();
 assert.equal(partial.state,'partial');
 assert.equal(partial.frames[0].coverage.endReason,'frameBudgetMs');
 assert.equal(partial.frames[0].coverage.budget,1);
 for(const [reason,read] of [['frame-read-deadline',()=>new Promise(()=>{})],['frame-read-failed',()=>Promise.reject(Error('offline'))]]){
  frame.evaluate=read;
  const result=await inspect();
  assert.equal(result.state,'partial');
  assert.equal(result.frames[0].reason,reason);
  assert.deepEqual(result.candidates,[]);
 }
});
