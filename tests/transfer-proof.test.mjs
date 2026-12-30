import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {EventEmitter} from 'node:events';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {openResponse072} from '../tools/open-response072.mjs';
import {makeNavigationReceipt072,projectNavigationReceipt072} from '../tools/navigation-receipt072.mjs';
import {receiptAssessment,downloadHandoff072,pdfHandoff072} from '../tools/navigation-assessment072.mjs';
import {inspectBrowserArtifact} from '../tools/artifact-inspect059.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';

const lease={creationId:'original',tabId:1,connectionDocument:'source'};
const context={...lease,attemptId:lease.creationId,session:'probe'};
const requested='https://observation.invalid/download?secret-marker';
const dest='https://observation.invalid/content.aspx?id=secret-marker';
function receipt(result,url=requested){
 const error=result.navigated?null:{commandObservation:{kind:'command-observation072',resultEnvelopeReceived:true,
  commandErrorObserved:true,cancellationUnknown:true,navigationErrorCode:null,downloadCandidate:result.downloadCandidate===true}};
 const value=makeNavigationReceipt072({session:'probe',lease,requestedUrl:url,startedAtUTC:'2026-12-01T10:00:00.000Z',
  finishedAtUTC:'2026-12-01T10:00:00.050Z',result,error});
 const projected=error?mcpErrorResult({...error,code:'OPEN_NAVIGATION_UNCERTAIN',effectUnknown:true,navigationReceipt:value}).navigationReceipt:projectNavigationReceipt072(value);
 assert.deepEqual(projected.transfer,value.transfer);
 assert.doesNotMatch(JSON.stringify(value),/secret-marker|private-filename/);
 return projected;
}
test('D09 D12 D13 D14 D17 one response, redirect and Page download event, no bytes or native closure inferred',async()=>{
 for(const [type,disposition,count,match,lost] of [
  ['application/pdf','inline',1,true,false],['application/pdf','attachment',0,true,true],
  ['application/octet-stream','attachment',1,true,true],['application/pdf','attachment',2,true,false],
  ['image/jpeg','attachment',1,false,false],['application/pdf','inline',0,true,false]
 ]){
  const page=new EventEmitter(),frame={};
  const request=(u,from)=>({isNavigationRequest:()=>true,frame:()=>frame,method:()=> 'GET',url:()=>u,redirectedFrom:()=>from});
  const response={request:()=>request(dest,request(requested,null)),status:()=>200,headers:()=>({
   'content-type':type+';value=secret-marker','content-disposition':disposition+'; filename="private-filename.pdf"'
  }),url:()=>dest,fromServiceWorker:()=>false};
  let calls=0;
  Object.assign(page,{mainFrame:()=>frame,isClosed:()=>lost,goto:async()=>{
   calls++;page.emit('response',response);page.emit('popup',{opener(){}});
   page.emit('download',{url:()=>dest,page:()=>new EventEmitter()});
   for(let i=0;i<count;i++)page.emit('download',{url:()=>match?dest:dest+'-other',page:()=>page});
   throw Error('navigation interrupted');
  }});
  const raw=await openResponse072(page,requested,{});
  assert.equal(calls,1);assert.deepEqual(page.eventNames(),[]);
  const r=receipt(raw),attempt=receiptAssessment(r,context,null,null,requested);
  assert.equal(attempt.state,'attempt-only');assert.equal(attempt.recordedAttemptStatus,200);
  const x=attempt.transfer;
  assert.equal(x.correlation,count===0?'not-observed':count>1?'ambiguous':match?'response-url-match':'unmatched');
  assert.equal(x.disposition,disposition);assert.equal(x.mediaType,type);
  assert.equal(x.destination,'changed');assert.equal(x.redirects,1);
  assert.equal(x.downloadCount,count);assert.equal(x.popupCount,1);assert.equal(x.bytes,'unverified');
  assert.equal(!!downloadHandoff072(attempt,r),count===1&&match);
  assert.equal(!!pdfHandoff072(attempt,r),type==='application/pdf');
  assert.equal(attempt.targetAccess,lost?'provider-page-lost':undefined);
  const changed=structuredClone(r);changed.transfer.correlation='response-url-match';changed.transfer.downloadCount=0;
  assert.equal(receiptAssessment(changed,context,null,null,requested).state,'invalid');
  assert.equal(projectNavigationReceipt072(changed).transfer,undefined);
 }
});
test('D12 real Chromium attachment without suffix and HTML behind .pdf, original bytes verified separately',disposable,async t=>{
 const {page,dir,set}=await fixture(t);
 await set('<h1>Transfer proof</h1>');
 const bytes=await page.pdf();
 await page.route(requested,r=>r.fulfill({contentType:'application/pdf',headers:{'content-disposition':'attachment; filename="private-filename.pdf"'},body:bytes}));
 const actual=page.waitForEvent('download',{timeout:6000}).catch(()=>null);
 const raw=await openResponse072(page,requested,{timeout:5000});
 const value=receipt(raw);
 const event=await actual;
 assert.ok(event);assert.equal(value.transfer.downloadCount,1);
 assert.ok(['request-url-match','response-url-match'].includes(value.transfer.correlation));
 const path=join(dir,'received');await event.saveAs(path);
 assert.deepEqual(await readFile(path),bytes);
 const expectedSha256=createHash('sha256').update(bytes).digest('hex');
 const read=await inspectBrowserArtifact({path,kind:'pdf-text',expectedSha256});
 assert.match(JSON.stringify(read),/Transfer proof/);
 const counter='https://observation.invalid/false.pdf';
 await page.route(counter,r=>r.fulfill({contentType:'text/html',body:'<p>Sign in</p>'}));
 const r=receipt(await openResponse072(page,counter,{timeout:5000}),counter);
 assert.equal(r.transfer.mediaType,'text/html');assert.equal(r.transfer.downloadCount,0);
 assert.equal(pdfHandoff072(r,r),null);assert.equal(downloadHandoff072(r,r),null);
});

test('D11 D41 Q5 an HTTP 200 attempt is not a readable document. Recover on the original tab without repeating navigation',disposable,async t=>{
 const {c,page}=await fixture(t);
 const url='https://observation.invalid/weather';
 let visits=0,calls=0;
 await page.route(url,r=>{visits++;return r.fulfill({contentType:'text/html; charset=utf-8',body:'<h1>Četnost srážek</h1>'});});
 const raw=await openResponse072(page,url,{timeout:5000}),r=receipt(raw,url);
 const attempt=receiptAssessment(r,context,null,null,url);
 assert.deepEqual([attempt.commandOutcome,attempt.recordedAttemptStatus,attempt.state],['completed',200,'attempt-only']);
 const probe={url:()=>page.url(),isClosed:()=>page.isClosed(),evaluate:()=>new Promise(()=>{})};
 const binding={binding:'source',ids:new WeakMap([[probe,1]]),creations:new Map([['original',{page:probe,tabId:1}]]),released:new WeakSet()};
 const controller={context:()=>({[Symbol.for('DevAiAye.extension-page-provider092')]:binding,pages:()=>[probe]})};
 delete c.run;delete c.targetCode;
 c.command=async(_s,args,{timeoutMs})=>{
  calls++;
  assert.ok(timeoutMs>0&&timeoutMs<=1400);
  const program=runInNewContext('('+args[1]+')',{URL,setTimeout,clearTimeout,performance});
  return JSON.parse(JSON.stringify(await program(controller)));
 };
 c.transportGraceMs=35000;
 const opts={budgetMs:1400,settleMs:0,marker:{selector:'h1',text:'Četnost srážek'}};
 const a=await c.reconcileTab(1,opts);
 assert.deepEqual([a.stage,a.page,a.document,a.readUsability,a.marker,a.automaticReplay],
  ['provider-read','present','deadline','unverified','not-checked',false]);
 assert.ok(a.readMs>0&&a.timing.providerAndTransportMs>0&&a.timing.totalMs>=a.timing.preparationMs);
 assert.equal(a.siteOperation,'unverified');
 assert.equal(a.httpStatus,undefined);
 probe.evaluate=(...args)=>page.evaluate(...args);
 const b=await c.reconcileTab(1,opts);
 assert.deepEqual([b.document,b.readUsability,b.marker,b.siteOperation,b.automaticReplay],
  ['observed','sampled','observed','unverified',false]);
 assert.equal(visits,1);assert.equal(calls,2);
});

test('D17 D48 different public links can return one PDF and the same latest link can later serve a different issue',disposable,async t=>{
 const {c,page,dir,set}=await fixture(t);
 const site='https://observation.invalid';
 await set('<h1>Issue 1876</h1>');
 const first=await page.pdf();
 await set('<h1>Issue 1877</h1>');
 const second=await page.pdf();
 assert.notDeepEqual(first,second);
 await set('<main><section><h2>2005</h2>Empty year</section><section><h2>1876</h2>'+
  '<a href="/news/1876.pdf">Issue</a><a href="/latest">Issue</a></section></main>');
 const index=await c.observeCollection(1,{selector:'main',rows:'a',kind:'links',context:true});
 assert.equal(index.counts.distinctExactTargets,2);
 assert.deepEqual(index.items.map(i=>i.heading.value),['1876','1876']);
 let count=0;
 for(const path of ['/news/1876.pdf','/latest']){
  await page.route(site+path,r=>r.fulfill({contentType:'application/pdf',
   headers:{'content-disposition':'attachment; filename="newsletter.pdf"'},body:++count<3?first:second}));
 }
 const issue=async path=>{
  const event=page.waitForEvent('download',{timeout:6000}).catch(()=>null);
  const target=site+path;
  const r=receipt(await openResponse072(page,target,{timeout:5000}),target);
  assert.equal(r.transfer.downloadCount,1);
  const transfer=await event;
  assert.ok(transfer);assert.equal(transfer.suggestedFilename(),'newsletter.pdf');
  const file=join(dir,'received-'+count);
  await transfer.saveAs(file);
  const bytes=await readFile(file),digest=createHash('sha256').update(bytes).digest('hex');
  const info=await inspectBrowserArtifact({path:file,kind:'pdf-text',expectedSha256:digest});
  return {digest,text:info.analysis.text};
 };
 const historical=await issue('/news/1876.pdf');
 assert.match(historical.text,/1876/);
 assert.deepEqual(await issue('/latest'),historical);
 const replacement=await issue('/latest');
 assert.notEqual(replacement.digest,historical.digest);assert.match(replacement.text,/1877/);
 assert.equal(count,3);
});

test('D12 D17 delayed same-page transfers survive goto rejection without counting unrelated downloads or replay',async()=>{
 // Exercise the original two-second allowance when goto has spent its full budget.
 let clock=0;
 const isolated=runInNewContext('('+openResponse072.toString()+')',{URL,performance:{now:()=>clock}});
 for(const mode of ['redirect','no-headers','aborted','overlap','duplicate-response','lost','missing','ordinary-error']){
  const page=new EventEmitter(),frame={};
  const request=(u,from)=>({isNavigationRequest:()=>true,frame:()=>frame,method:()=> 'GET',url:()=>u,redirectedFrom:()=>from});
  const response={request:()=>request(dest,request(requested,null)),status:()=>200,headers:()=>({
   'content-type':'application/pdf','content-disposition':'attachment; filename="private-filename.pdf"'
  }),url:()=>dest,fromServiceWorker:()=>false};
  const event=(u,p=page)=>({url:()=>u,page:()=>p});
  let lost=false,calls=0,waits=0,pending,watch;
  Object.assign(page,{mainFrame:()=>frame,isClosed:()=>lost,goto:async()=>{
   calls++;clock+=5000;
   if(mode==='ordinary-error')throw Error('page.goto: arbitrary error');
   if(mode==='overlap')page.emit('download',event(requested+'-foreign'));
   if(mode==='duplicate-response')page.emit('response',response);
   if(mode==='redirect')pending=setTimeout(()=>{page.emit('response',response);page.emit('download',event(dest));},230);
   throw Error(mode==='aborted'?'page.goto: net::ERR_ABORTED':'page.goto: Download is starting');
  },waitForEvent:async(name,options)=>{
   waits++;watch={name,timeout:options.timeout};
   if(mode==='lost'){lost=true;throw Error('Page closed');}
   if(mode==='missing')throw Error('Timeout');
   return new Promise((resolve,reject)=>{
    const stop=setTimeout(()=>{page.off(name,receive);reject(Error('Timeout'));},2600);
    function receive(e){
     if(!options.predicate||options.predicate(e)){page.off(name,receive);clearTimeout(stop);resolve(e);}
    }
    page.on(name,receive);
    page.emit('download',event(requested,{}));
    if(mode!=='redirect'){
     if(mode!=='no-headers'&&mode!=='aborted')page.emit('response',response);
     page.emit('download',event(mode==='no-headers'||mode==='aborted'?requested:dest));
    }
   });
  }});
  try{
   if(mode==='ordinary-error'){
    await assert.rejects(isolated(page,requested,{timeout:5000}),/arbitrary error/);
    assert.equal(waits,0);
   }else{
    const raw=await isolated(page,requested,{timeout:5000});
    assert.equal(waits,1,mode);assert.deepEqual(watch,{name:'download',timeout:2000});
    const r=receipt(structuredClone(raw));
    assert.equal(raw.navigated,false);
    assert.equal(raw.targetAccess,mode==='lost'?'provider-page-lost':undefined);
    assert.ok(r.transfer,mode+" "+JSON.stringify(raw.transfer));
    assert.equal(r.transfer.downloadCount,['lost','missing'].includes(mode)?0:mode==='overlap'?2:1,mode);
    assert.equal(r.transfer.correlation,({redirect:'response-url-match','no-headers':'request-url-match',aborted:'request-url-match',overlap:'ambiguous',
     'duplicate-response':'ambiguous',lost:'not-observed',missing:'not-observed'})[mode]);
    assert.equal(raw.mainResponse?.redirectCount,['redirect','overlap'].includes(mode)?1:undefined,mode);
    assert.equal(r.transfer.bytes,'unverified');
    const attempt=receiptAssessment(r,context,null,null,requested);
    assert.equal(attempt.state,'attempt-only',mode);
    assert.equal(downloadHandoff072(attempt,r)?.state==='event-observed',['redirect','no-headers','aborted'].includes(mode),mode);
   }
   assert.equal(calls,1);assert.deepEqual(page.eventNames(),[]);
  }finally{clearTimeout(pending);}
 }
});

test('D12 a delayed transfer can use time left by navigation without extending the command deadline',async()=>{
 for(const [budget,spent,expected] of [
  [5000,350,5000],[5000,2000,5000],[5000,3050.25,3949],[5000,5000,2000],
  [5000,5001,1999],[5000,6999,1],[5000,7000,null],[5000,8123,null],
  [5000,-32,2000],[5000,NaN,2000],[undefined,20,2000],[0,20,2000]
 ]){
  let clock=30,calls=0,waits=[];
  const isolated=runInNewContext('('+openResponse072.toString()+')',{URL,performance:{now:()=>clock}});
  const target=new EventEmitter();
  Object.assign(target,{isClosed:()=>false,goto:async()=>{
   calls++;clock+=spent;throw Error('page.goto: Download is starting');
  },waitForEvent:async(name,options)=>{
   waits.push([name,options.timeout]);
   if(options.timeout<2700)throw Error('deadline');
   const d={url:()=>requested,page:()=>target};
   if(options.predicate(d))target.emit(name,d);
   return d;
  }});
  const raw=await isolated(target,requested,{timeout:budget});
  const r=receipt(structuredClone(raw));
  assert.deepEqual(waits,expected===null?[]:[['download',expected]],String(spent));
  assert.equal(r.transfer.downloadCount,expected>=2700?1:0);
  assert.equal(r.transfer.correlation,expected>=2700?'request-url-match':'not-observed');
  assert.equal(r.transfer.bytes,'unverified');
  assert.equal(r.transfer.automaticReplay,false);
  assert.equal(calls,1);assert.deepEqual(target.eventNames(),[]);
 }
});

test('D12 residual time in a command realm without global timers cannot join a foreign download to this request',async()=>{
 for(const mode of ['unrelated','different-page','matched','ordinary-error','closed']){
  const target=new EventEmitter();
  let elapsed=0,waits=[],calls=0;
  const isolated=runInNewContext('('+openResponse072.toString()+')',{URL,Date:{now:()=>elapsed}});
  const item={url:()=>mode==='unrelated'?dest:requested,page:()=>mode==='different-page'?{}:target};
  Object.assign(target,{isClosed:()=>mode==='closed',goto:async()=>{
   calls++;elapsed=750;
   if(mode==='ordinary-error')throw Error('ordinary timeout');
   throw Error('page.goto: Download is starting');
  },waitForEvent:async(name,opts)=>{
   waits.push(opts.timeout);
   if(opts.timeout>=2200){
    target.emit(name,item);
    if(opts.predicate(item))return item;
   }
   throw Error('deadline');
  }});
  if(mode==='ordinary-error')await assert.rejects(isolated(target,requested,{timeout:1700}),/ordinary timeout/);
  else{
   const r=receipt(structuredClone(await isolated(target,requested,{timeout:1700})));
   assert.equal(r.transfer.correlation,mode==='matched'?'request-url-match':mode==='unrelated'?'unmatched':'not-observed',mode);
   const hint=downloadHandoff072(receiptAssessment(r,context,null,null,requested),r);
   assert.equal(hint.state,mode==='matched'?'event-observed':'start-reported',mode);
   assert.equal(hint.completion,'unobserved');
   assert.equal(hint.correlation,mode==='matched'?'request-url-match':undefined);
   assert.equal(r.transfer.bytes,'unverified');
  }
  assert.equal(calls,1);assert.deepEqual(target.eventNames(),[]);
  assert.deepEqual(waits,['closed','ordinary-error'].includes(mode)?[]:[2950]);
 }
});

test('D12 duplicate attachment notifications require one Request identity and identical bounded response evidence',async()=>{
 for(const mode of ['same','reordered','other-request','status','disposition','field','worker','unavailable','large','late-conflict','two-events']){
  const page=new EventEmitter(),frame={};
  const rq={isNavigationRequest:()=>true,frame:()=>frame,method:()=> 'GET',url:()=>requested,redirectedFrom:()=>null};
  const header={'content-type':'application/pdf','content-disposition':'attachment','x-example':'secret-marker'};
  const response={request:()=>rq,status:()=>200,headers:()=>({...header}),url:()=>requested,fromServiceWorker:()=>false};
  const replica={...response};
  if(mode==='reordered')replica.headers=()=>Object.fromEntries(Object.entries(header).reverse());
  if(mode==='other-request')replica.request=()=>({...rq});
  if(mode==='status')replica.status=()=>206;
  if(mode==='disposition')replica.headers=()=>({...header,'content-disposition':'inline'});
  if(mode==='field')replica.headers=()=>({...header,'x-example':'new'});
  if(mode==='worker')replica.fromServiceWorker=()=>true;
  if(mode==='unavailable')replica.headers=()=>{throw Error('missing');};
  if(mode==='large')replica.headers=response.headers=()=>({...header,large:'x'.repeat(70000)});
  let calls=0;
  Object.assign(page,{mainFrame:()=>frame,isClosed:()=>false,goto:async()=>{
   calls++;
   page.emit('response',response);page.emit('response',replica);
   if(mode==='late-conflict')page.emit('response',{...response,request:()=>({...rq})});
   page.emit('download',{url:()=>requested,page:()=>page});
   if(mode==='two-events')page.emit('download',{url:()=>requested,page:()=>page});
   throw Error('page.goto: Download is starting');
  }});
  const raw=await openResponse072(page,requested,{timeout:5000});
  const r=receipt(raw),hit=mode==='same'||mode==='reordered';
  assert.equal(r.transfer.downloadCount,mode==='two-events'?2:1,mode);
  assert.equal(r.transfer.correlation,hit?'response-url-match':'ambiguous',mode);
  assert.equal(r.transfer.bytes,'unverified');
  assert.equal(r.transfer.completion,'unobserved');
  assert.equal(downloadHandoff072(receiptAssessment(r,context,null,null,requested),r).state,hit?'event-observed':'start-reported',mode);
  assert.equal(calls,1);assert.deepEqual(page.eventNames(),[]);
 }
});
