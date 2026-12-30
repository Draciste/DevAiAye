import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setup,disposable} from './fixtures/isolated-page.mjs';
import {describeCliCommand082} from '../tools/cli/validation.mjs';
import contract from '../tools/cli/contract.json' with {type:'json'};

test('A13 all command help has syntax and both version spellings work without a session',()=>{
 const run=(...args)=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../bin/devaiaye.mjs',import.meta.url)),...args],
  {encoding:'utf8',env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual'},timeout:60000,maxBuffer:2097152}));
 const commands=Object.keys(contract);
 for(const command of commands){
  const help=describeCliCommand082(command);
  assert.ok(help.usage.some(s=>s.split(' | ').some(part=>part.split(' ')[0]===command)),command);
 }
 const full=run('--help','--full');
 assert.match(full.notes.join(' '),/optional companion extension/i);
 for(const args of [['version','--help'],['help','version'],['--version','--help']]){
  const h=run(...args);
  assert.equal(h.command,'version');
  assert.match(h.usage[0],/^version \| --version/);
  assert.ok(full.commands.includes(h.usage[0]));
 }
 assert.deepEqual(run('--version'),run('version'));
});
test('B01 revisiting observed windows exposes drift even with identical keys and revision',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const expectedRows=Array.from({length:16},(_,i)=>({id:String(i),text:'T'+i,value:'V'+i}));
 const source=await client.identity();
 async function run(change,recheckWindows=3,more={}){
  await set('<div id="grid" style="overflow:auto;height:80px;width:210px"><div style="height:320px;position:relative"></div></div>');
  await page.evaluate(({change})=>{
   window.revision=0;
   const box=document.querySelector('#grid');
   let previous=false;
   function render(){
    const n=Math.floor(box.scrollTop/20);
    if(n>=6)previous=true;
    const c=box.firstElementChild;c.replaceChildren();
    for(let i=n;i<n+4;i++){
     const drift=i===0&&previous,row=document.createElement('span');
     row.style.cssText='position:absolute;top:'+(i*20)+'px;height:20px;';
     row.dataset.id=String(i);
     row.dataset.v=drift&&change==='value'?'V9':'V'+i;
     row.textContent=drift&&change==='text'?'T9':'T'+i;
     c.append(row);
    }
    if(previous&&n===0&&change==='revision')window.revision++;
   }
   render();box.onscroll=render;
  },{change});
  const r=await client.traverseVirtualList(1,{containerSelector:'#grid',rowSelector:'span',idAttribute:'data-id',valueAttribute:'data-v',
   versionPath:['revision'],expectedVersion:0,expectedDocument:source.document,
   expectedRows,requireOrder:true,acknowledgeScroll:true,maxWindows:18,stepFraction:0.5,settleMs:20,recheckWindows,...more});
  assert.equal(await page.locator('#grid').evaluate(e=>e.scrollTop),0);
  return r.result;
 }
 const stable=await run('none');
 assert.equal(stable.complete,true);
 assert.equal(stable.recheck.state,'matched');
 assert.equal(stable.recheck.samples.at(-1).window,0);
 assert.equal(stable.totalWindows,stable.windows+3);
 for(const mode of ['text','value','revision']){
  const changed=await run(mode);
  assert.equal(changed.complete,false);
  assert.equal(changed.stop,mode==='revision'?'version-changed':'recheck-changed');
  assert.equal(changed.recheck.simultaneousSnapshot,'unverified');
 }
 const limited=await run('none',3,{maxWindows:stable.windows});
 assert.equal(limited.complete,false);
 assert.equal(limited.stop,'recheck-window-limit');
 assert.equal(limited.totalWindows,stable.windows);
 await assert.rejects(run('none',null),/recheckWindows/);
});

test('B01 distinguish a stale start from losing a generation after the first actual scroll',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const expectedDocument=(await client.identity()).document;
 const fixture=async drop=>{
  await set('<form id="grid" style="overflow:auto;height:60px;width:200px">'+
   ['scrollTop','addEventListener','removeEventListener','clientTop','querySelectorAll','scrollHeight'].map(name=>'<input type="hidden" name="'+name+'">').join('')+
   '<span data-id=a>One</span><div style="height:200px"></div><span data-id=b>Two</span></form>');
  await page.evaluate(drop=>{window.versionTest=13;window.events=0;document.querySelector('#grid').onscroll=()=>{
   window.events++;if(drop)delete window.versionTest;
  };},drop);
 };
 const invoke=extra=>client.developerFeature(1,{method:'traverseVirtualList',options:{expectedDocument,expectedVersion:13,
  versionPath:['versionTest'],containerSelector:'#grid',rowSelector:'span',idAttribute:'data-id',expectedCount:2,
  expectedIds:["a","b"],recheckWindows:2,maxWindows:16,settleMs:30,acknowledgeScroll:true,...extra}});
 await fixture(false);
 for(const [opts,reason] of [[{expectedVersion:14},'version-changed'],[{versionPath:['absentRevision']},'version-unavailable'],
  [{expectedDocument:'prior'},'source-changed'],[{containerSelector:'.absent'},'container-not-found'],
  [{containerSelector:'span'},'container-ambiguous'],[{rowSelector:'['},'invalid-selector']]){
  await assert.rejects(invoke(opts),e=>e.code==='SCROLL_PRECONDITION_FAILED'&&e.dispatch==='not-attempted'&&e.effectUnknown===false&&e.targetDiagnostic.reason===reason,reason);
 }
 assert.equal(await page.evaluate(()=>window.events),0);
 const done=await invoke({});
 assert.equal(done.result.complete,true);
 assert.ok(done.result.scrollEvidence.requested>0);assert.ok(await page.evaluate(()=>window.events>0));
 assert.equal(await page.evaluate(()=>Object.getOwnPropertyDescriptor(Element.prototype,'scrollTop').get.call(document.querySelector('#grid'))),0);
 await fixture(true);
 const changed=await invoke({});
 assert.equal(changed.result.stop,'version-unavailable');assert.equal(changed.result.complete,false);
 assert.equal(changed.result.restoration,'skipped-source-or-position-changed');
 assert.equal(await page.evaluate(()=>window.events),1);
});
