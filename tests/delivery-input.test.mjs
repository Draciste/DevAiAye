import {browserActionResultShape} from '../tools/workflow-result-contract.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { setup, disposable } from './fixtures/isolated-page.mjs';
import { validateLighthouseSteps064 } from '../tools/lighthouse/provider.mjs';
import { beforeCondition, sampleCondition } from '../tools/condition-sample.mjs';
import { visibleTextSource } from '../tools/field-runtime.mjs';
import { runInNewContext } from 'node:vm';

async function files(t){
 const {client,page,set}=await setup(t);
 // Mirror native transport across the fixture VM boundary. Never relax the library data guard.
 const invoke=client.effect.bind(client);
 client.effect=async(...args)=>JSON.parse(JSON.stringify(await invoke(...args)));
 const f=join(client.dir,'žluť.txt');
 await mkdir(client.dir,{recursive:true});
 await writeFile(f,'1257',{flag:'wx'});
 const request={acknowledge:true,selector:'#input',expectedDocument:(await client.identity()).document,files:[f]};
 const dev=(method,q)=>client.developerFeature(1,{method,options:{...request,...q}});
 return {client,page,set,dev};
}

test('A03 Lighthouse and page tools reject missing or incoherent observation budgets before execution',()=>{
 const steps=(postcondition,timeoutMs=500)=>[{type:'action',action:{kind:'wait',postcondition,timeoutMs}},{type:'snapshot'}];
 for(const p of [{selector:'#a',text:''},{selector:'#a',textMode:'dom-contains'},{stabilityMs:0},{selector:'#a',requireChange:1},{selector:'#a',text:'Hi',stabilityMs:500},{selector:'#a',text:'Hi',textMode:null}]){
  assert.throws(()=>validateLighthouseSteps064(steps(p)));
 }
 for(const v of [null,'raw',true])assert.throws(()=>beforeCondition({selector:'#p',text:'Hello',textMode:v},'x'));
 validateLighthouseSteps064(steps({selector:'#a',text:'Hi',requireChange:true,stabilityMs:499}));
});

test('A03 a raw substring cannot approve a negative, hidden or transient result. A delayed result needs only one drop',disposable,async t=>{
 const {page,set,dev}=await files(t);
 for(const [k,expected] of [['clean',true],['delayed',true],['not',false],['hidden',false],['faint',false],['transient',false],['explicit',true],['already',null]]){
  await set('<div id="input"></div><p id="s">'+(k==='already'?'Hotovo':'Čeká')+'</p>');
  await page.evaluate(k=>{
   window.calls=0;
   const state=document.querySelector('#s');
   document.querySelector('#input').ondrop=e=>{
    window.calls+=e.dataTransfer.files.length;
    state.innerHTML=k==='not'||k==='explicit'?'Není Hotovo':k==='hidden'?'Chyba<span hidden>Hotovo</span>':k==='delayed'?'Čekej':'Hotovo';
    if(k==='faint')state.parentElement.style.opacity='0';
    if(k==='delayed')setTimeout(()=>state.textContent='Hotovo',100);
    if(k==='transient')setTimeout(()=>state.textContent='Chyba',50);
   };
   document.body.style.opacity='1';
  },k);
  const postcondition={selector:'#s',text:'Hotovo',stabilityMs:100,timeoutMs:650,...(k==='explicit'?{textMode:'dom-contains'}:{})};
  const action=dev('dropFiles',{postcondition});
  if(expected){
   const {result}=await action;
   assert.equal(result.verified,true,k);
   assert.ok(result.confirmation.samples>=2);
  }else await assert.rejects(action,{dispatch:expected===null?'not-attempted':'completed',effectUnknown:false});
  assert.equal(await page.evaluate(()=>window.calls),expected===null?0:1,k);
  const sampled=await page.locator('#s').evaluateAll(runInNewContext('((nodes,q)=>('+sampleCondition.toString()+')(nodes,q,'+visibleTextSource+'))'),postcondition);
  assert.equal(sampled.matched,expected??true,k);
 }
});

test('A04 prevent hidden target dispatch and recheck the selected control after preflight',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const request={kind:'click',selector:'#b',postcondition:{selector:'#s',text:'Yes'},requireUnsatisfiedBaseline:true,timeoutMs:1200};
 for(const [wrapper,attr,skip,reason] of [['style="opacity:0"','',true,'transparent'],['aria-disabled="TRUE"','',true,'aria'],['','aria-disabled="TRUE"',true,'aria'],['','',true,'late'],['style="opacity:0"','',false,'deliberate'],['','',false,'visible']]){
  await set('<section '+wrapper+'><button id=b '+attr+'>Save<span hidden>NO</span></button></section><div id=s>Wait</div>');
  await page.evaluate(()=>{window.calls=0;document.querySelector('#b').onclick=()=>{window.calls++;document.querySelector('#s').textContent='Yes';};});
  const candidates=await client.developerFeature(1,{method:'controlCandidates',options:{selector:'body',controlSelector:'#b',detail:'evidence',visibleOnly:false,includeAssociatedLabels:true}});
  const found=candidates.subtrees.flatMap(b=>b.controls)[0];
  assert.equal(found.label,'Save');
  assert.equal(found.state.ariaDisabled,reason==='aria');
  const diagnosis=(await client.preflight(1,{selector:'#b'})).candidates[0];
  if(reason==='transparent'){assert.equal(diagnosis.providerVisible,true);assert.equal(diagnosis.visible,false);}
  if(reason==='aria')assert.equal(diagnosis.enabled,false);
  const original=client.preflight;
  if(reason==='late')client.preflight=async function(...args){
   const v=await original.apply(this,args);await page.locator('section').evaluate(n=>n.style.opacity='0');return v;
  };
  const action=client.actOn(1,{...request,allowTransparentTarget:reason==='deliberate'});
  if(skip)await assert.rejects(action,{dispatch:'not-attempted',effectUnknown:false});
  else assert.equal((await action).result.verified,true);
  client.preflight=original;
  assert.equal(await page.evaluate(()=>window.calls),skip?0:1,reason);
 }
});

test('A07 disabled file inputs never receive bytes. A different file with equal length does not establish a match',disposable,async t=>{
 const {page,set,dev}=await files(t);
 for(const k of ['plain','blocked','ancestor','substituted','metadata','cleared']){
  await set('<form><fieldset '+(k==='ancestor'?'disabled':'')+'><input name=f id=input type=file '+(k==='blocked'?'disabled':'')+'></fieldset></form>');
  await page.evaluate(k=>{
   window.calls=0;
   const input=document.querySelector('#input');
   input.onchange=()=>{
    window.calls++;
    if(k==='substituted'||k==='metadata'){
     const d=new DataTransfer();d.items.add(new File(['8888'],input.files[0].name));input.files=d.files;
    }
    if(k==='cleared')setTimeout(()=>input.value='',45);
   };
  },k);
  const blocked=['blocked','ancestor'].includes(k);
  const attempt=dev('uploadFiles',k==='metadata'?{verification:'metadata'}:{});
  if(blocked)await assert.rejects(attempt,{code:'ACTION_INPUT_BLOCKED',dispatch:'not-attempted'});
  else if(['substituted','cleared'].includes(k)){
   await assert.rejects(attempt,e=>e.code==='ACTION_POSTCONDITION_NOT_OBSERVED'&&e.dispatch==='completed'&&
    e.targetDiagnostic.metadataMatched===(k==='substituted')&&e.targetDiagnostic.bytesMatched===(k==='substituted'?false:null));
  }else{
   const {result}=await attempt;assert.equal(result.bytesMatched,k==='metadata'?null:true);
   assert.equal(result.metadataMatched,true);
   assert.equal(result.serverReceipt,'not-checked');
  }
  assert.deepEqual(await page.evaluate(async()=>[window.calls,await new FormData(document.forms[0]).get('f')?.text()??null]),
   blocked?[0,null]:[1,k==='plain'?'1257':k==='cleared'?'':'8888']);
 }
});

test('A07 batch reconciliation reads all current values together without additional input or exposing values',disposable,async t=>{
 const {client,page,set}=await setup(t);
 for(const k of ['ok','mutate','owner','repeat','outside']){
  await set('<form id=f><input id=a><input id=b><select id=s><option>1</option><option>2</option></select></form><form id=g></form>');
  await page.evaluate(k=>{
   window.count=0;document.querySelector('#f').addEventListener('input',e=>{
    window.count++;
    if(e.target.id!=='b')return;
    if(k==='owner')document.querySelector('#a').setAttribute('form','g');
    if(k==='mutate')document.querySelector('#a').value='changed again';
   });
   if(k==='outside')document.querySelector('#b').setAttribute('form','g');
  },k);
  const f=(selector,value)=>({target:{selector},kind:'fill',value});
  const x=await client.fillForm(1,{scope:'#f',scopeMode:k==='outside'?'subtree':'form-associated',valueVerification:'require-match',
   stages:[[f('#a','Brno ě')],[{kind:'select',target:{selector:'#s'},by:'label',value:'2'},f('#b','závěr')],...(k==='repeat'?[[f('#a','again')]]:[])]});
  assert.equal(x.status,k==='outside'?'partial':['owner','mutate'].includes(k)?'uncertain':'completed');
  assert.equal(x.finalRead.state,({outside:'not-reached',owner:'unavailable',mutate:'mismatch'})[k]??'match');
  assert.equal(x.results[0].valueMatch,'match');
  assert.equal(await page.evaluate(()=>window.count),k==='outside'?2:k==='repeat'?4:3);
  assert.doesNotMatch(JSON.stringify(x.finalRead),/Brno|závěr|again/);
 }
});

test('A03 A07 A14 a form with named fields still exposes its status, input, ancestry and mask geometry',disposable,async t=>{
 const {client,page,set,dev}=await files(t);
 const names=['getAttribute','hasAttribute','getBoundingClientRect','matches','firstChild','shadowRoot',
  'parentElement','assignedSlot','getRootNode','nextSibling','nodeType','innerText','textContent'];
 const fields=names.map(n=>'<input type=hidden name="'+n+'" value="private-fixture">').join('');
 const form='<form id="f" style="width:200px;height:80px"><span id=s>Hotovo</span>'+fields+
  '<input style="display:none" type=file id=input name=upload></form>';
 await set('<section id="wrapper" style="width:200px;height:80px">'+form+'</section>');
 const {result}=await dev('uploadFiles',{settleMs:0});
 assert.equal(result.bytesMatched,true);
 assert.equal(result.formContribution,'eligible-not-confirmed');
 const predicate=runInNewContext('((nodes,q)=>('+sampleCondition.toString()+')(nodes,q,'+visibleTextSource+'))');
 const read=selector=>page.locator(selector).evaluateAll(predicate,{selector,text:'Hotovo'});
 for(const p of ['#s','#f'])assert.equal((await read(p)).matched,true,p);
 // The Playwright overlay itself requires an unshadowed instance method.
 // Keep the entire check strict. Verify the alternative, then the original
 // selector after restoring only the property required by the provider.
 const output=join(client.dir,'covered.png');
 const take=selector=>client.captureParityVisual(1,{output,mask:[selector],maskCounts:[1],maskPolicy:'require-covered',scale:'css'});
 await assert.rejects(take('#f'),e=>e.code==='CAPTURE_MASK_UNVERIFIED'&&
  e.diagnostic.reason==='mask-provider-name-collision'&&e.diagnostic.output==='not-published');
 const other=await take('#wrapper');
 assert.equal(other.maskCheck.selectors[0].pixelsChecked,16000);
 await page.locator('input[name=getBoundingClientRect]').evaluate(n=>n.remove());
 const capture=await client.captureParityVisual(1,{output:join(client.dir,'original.png'),mask:['#f'],maskCounts:[1],maskPolicy:'require-covered',scale:'css'});
 assert.equal(capture.maskCheck.verified,true);
 await page.evaluate(()=>{const form=document.querySelector('#f');form.style.opacity='0';form.setAttribute('aria-disabled','true');});
 for(const p of ['#s','#f'])assert.equal((await read(p)).matched,false,p);
 await assert.rejects(dev('uploadFiles',{settleMs:0}),{dispatch:'not-attempted'});
 assert.equal(await page.locator('#input').evaluate(n=>n.files.length),1);
});

test('A07 distinguish a provider name collision before input and exercise explicit native form recovery',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const firefox=page.context().browser().browserType().name()==='firefox';
 const aliases=['getAttribute','parentElement','hasAttribute','getBoundingClientRect','assignedSlot','getRootNode','isConnected'];
 const reset=async (names,mutate=false,blocked=false)=>{
  await set('<form id=f'+(blocked?' aria-disabled="true"':'')+'><input id=x name="a"><input id=y name="b">'+
   names.map(k=>'<input type=hidden name="'+k+'">').join('')+'</form>');
  await page.evaluate(mutate=>{
   window.events=[];
   document.querySelector('#f').oninput=e=>{
    window.events.push(e.target.id);
    if(mutate&&e.target.id==='y')document.querySelector('#x').value='changed';
   };
  },mutate);
 };
 const events=()=>page.evaluate(()=>window.events);
 const run=(fillMethod,scopeMode='form-associated')=>client.fillForm(1,{scope:'#f',scopeMode,valueVerification:'require-match',
  finalDelayMs:0,stages:['x','y'].map(id=>[{kind:'fill',target:{selector:'#'+id},fillMethod,value:'ěšč '+id}])});
 for(const name of aliases.slice(0,4)){
  await reset([name]);
  const result=await run('playwright');
  if(firefox||name==='getBoundingClientRect'){
   assert.equal(result.finalRead.state,'match',name);
   assert.deepEqual(await events(),['x','y']);
  }else{
   assert.equal(result.status,'not-attempted');
   assert.equal(result.stopCode,'FIELD_PROVIDER_NAME_COLLISION',name);
   assert.equal(result.providerRecovery.automaticReplay,false);
   assert.equal(result.results[0].failureReason,'provider-name-collision');
   assert.deepEqual(await events(),[]);
  }
 }
 for(const scope of ['form-associated','subtree']){
  for(const mutate of [true,false]){
   await reset(aliases,mutate);
   const result=await run('native-dom',scope);
   assert.equal(result.finalRead.state,mutate?'mismatch':'match',scope);
   assert.deepEqual(await events(),['x','y']);
   assert.doesNotMatch(JSON.stringify(result),/ěšč|changed again/);
  }
  await reset(aliases,false,true);
  assert.equal((await run('native-dom',scope)).status,'not-attempted');
  assert.deepEqual(await events(),[]);
 }
});

test('Drop preflight keeps one recipient across the baseline and reports zero events on an invalid source or target',disposable,async t=>{
 const {client,page,set,dev}=await files(t);
 const call=(options={})=>dev('dropFiles',{postcondition:{selector:'#s',text:'Done',timeoutMs:350},...options});
 const expected=reason=>e=>{
  for (const result of [e,mcpErrorResult(e)]){
   assert.equal(result.code,'ACTION_INPUT_BLOCKED');
   assert.equal(result.dispatch,'not-attempted');
   assert.equal(result.effectUnknown,false);
   assert.equal(result.targetDiagnostic.reason,reason);
  }
  return true;
 };
 const state=async(html)=>{
  await set(html+'<p id="s">Ready</p>');
  await page.evaluate(()=>{
   window.calls=0;
   document.ondrop=e=>{e.preventDefault();window.calls++;document.querySelector('#s').textContent='Done';};
  });
 };
 const count=()=>page.evaluate(()=>window.calls);
 for(const [html,reason]of [
  ['<div id="input"></div><div id="input"></div>','input-not-unique'],
  ['<div></div>','input-not-unique'],
  ['<section inert><div id="input"></div></section>','input-disabled'],
  ['<button id="input" disabled></button>','input-disabled'],
  ['<div aria-disabled="true" id="input"></div>','input-disabled']
 ]){
  await state(html);
  await assert.rejects(call(),expected(reason));
  assert.equal(await count(),0);
 }
 await state('<div id="input"></div>');
 for(const [opts,reason] of [[{files:[join(client.dir,'absent.txt')]},'file-not-found'],[{maxBytes:3},'file-byte-budget']]){
  await assert.rejects(call(opts),expected(reason));
  await assert.rejects(dev('uploadFiles',opts),expected(reason));
  assert.equal(await count(),0);
 }
 const locate=page.locator.bind(page);
 let changed=false;
 page.locator=(selector,...args)=>{
  const loc=locate(selector,...args);
  if(selector==='#s'){
   const observe=loc.evaluateAll.bind(loc);
   loc.evaluateAll=async (...callArgs)=>{
    const seen=await observe(...callArgs);
    if(!changed){
     await page.evaluate(()=>{const a=document.querySelector('#input');a.replaceWith(a.cloneNode());});
     changed=true;
    }
    return seen;
   };
  }
  return loc;
 };
 await assert.rejects(call(),expected('input-replaced'));
 assert.equal(changed,true);assert.equal(await count(),0);
 await state('<form id="input"><input name="dispatchEvent"><input name="isConnected"></form>');
 const {result}=await call();
 assert.equal(result.verified,true);assert.equal(await count(),1);
});

test('A07 scoped Playwright selects the entire staged folder once and retains copies through confirmed or uncertain effects',disposable,async t=>{
 const {client,page,set}=await files(t);
 const directory=join(client.dir,'Vzorky'),sub=join(directory,'Soubory');
 await mkdir(sub,{recursive:true});
 await writeFile(join(directory,'a.txt'),'první');await writeFile(join(sub,'b.txt'),'druhý');
 const request={acknowledge:true,selector:'#input',directory,expectedDocument:(await client.identity()).document,directoryTimeoutMs:5000};
 for(const mode of ['ordinary','metadata','changed','disabled']){
  await set('<form><input type=file name=folder id=input webkitdirectory '+(mode==='disabled'?'disabled':'')+'></form>');
  await page.evaluate(mode=>{
   const el=document.querySelector('#input');
   window.sent=0;
   el.onchange=()=>{
    window.sent++;
    if(mode==='changed'){const copy=el.cloneNode();copy.files=el.files;el.replaceWith(copy);}
   };
  },mode);
  const attempt=client.developerFeature(1,{method:'uploadFiles',options:{...request,...(mode==='metadata'?{verification:'metadata'}:{})}});
  let handle;
  if(mode==='disabled'){
   await assert.rejects(attempt,e=>e.code==='ACTION_INPUT_BLOCKED'&&e.dispatch==='not-attempted');
  }else if(mode==='changed'){
   await assert.rejects(attempt,e=>{
    assert.equal(e.code,'ACTION_POSTCONDITION_NOT_OBSERVED');assert.equal(e.dispatch,'completed');
    assert.equal(e.targetDiagnostic.reason,'input-replaced');handle=e.uploadHandle;assert.ok(handle);return true;
   });
  }else{
   const reply=await attempt;handle=reply.uploadHandle;
   assert.equal(reply.result.verified,true);
   assert.equal(reply.result.method,'Playwright setInputFiles');assert.equal(reply.result.serverReceipt,'not-checked');
   assert.equal(reply.result.bytesMatched,mode==='metadata'?null:true);
  }
  assert.equal(await page.evaluate(()=>window.sent),handle?1:0);
  assert.equal((await client.listDirectoryUploads()).uploads.length,handle?1:0);
  if(handle){
   const bytes=await page.evaluate(async()=>Promise.all([...document.querySelector('#input').files].map(async f=>[f.webkitRelativePath,await f.text()])));
   assert.deepEqual(bytes.sort(),[['Vzorky/a.txt','první'],['Vzorky/Soubory/b.txt','druhý']].sort());
   const released=await client.releaseDirectoryUpload(handle,{acknowledge:true});assert.equal(released.state,'released');
   assert.equal((await client.listDirectoryUploads()).uploads.length,0);
  }
 }
});

test('A04 the source read just before delivery cannot substitute a different control under the same selector',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const effect=client.effect.bind(client),identity=client.identity.bind(client);
 let armed=false,reads=0,intervene=0,scenario,sampled=false;
 client.effect=async(...args)=>{armed=true;try{return await effect(...args);}finally{armed=false;}};
 client.identity=async(...args)=>{
  const reply=await identity(...args);
  if(armed&&++reads===intervene){
   sampled=true;
   await page.evaluate(mode=>{
    const button=document.querySelector('#b'),copy=button.cloneNode(true);
    copy.dataset.origin='other';
    if(mode==='transparent')button.style.opacity='0';
    if(mode==='duplicate')button.after(copy);
    if(mode==='removed')button.remove();
    if(mode==='replace'||mode==='invisible'){if(mode==='invisible')copy.style.opacity='0';button.replaceWith(copy);}
    if(mode==='route')history.replaceState(null,'','#changed');
   },scenario);
  }
  return reply;
 };
 const bodies={click:'<button type=button>Continue</button>',check:'<input type=checkbox>',fill:'<input>',select:'<select><option value=0>zero</option><option value=1>one</option></select>'};
 for(const [kind,body]of Object.entries(bodies)){
  for(const mode of ['ordinary','invisible','replace','transparent','duplicate','removed','route']){
   await set(body.replace('>',' id=b data-origin="first">')+'<output id=s>start</output>');
   await page.evaluate(kind=>{
    window.probes?.abort();window.probes=new AbortController();window.observed=[];
    history.replaceState(null,'',location.pathname);
    document.addEventListener(kind==='click'?'click':'input',e=>{
     if(e.target.id!=='b')return;
     window.observed.push([e.target.dataset.origin,getComputedStyle(e.target).opacity]);
     document.querySelector('#s').textContent='done';
    },{signal:window.probes.signal});
   },kind);
   scenario=mode;reads=0;sampled=false;intervene=['fill','select'].includes(kind)?3:2;
   const opts={kind,selector:'#b',postcondition:{selector:'#s',text:'done',textMode:'rendered-equals'},timeoutMs:2600,postconditionTimeoutMs:1100,
    requireUnsatisfiedBaseline:true,...(['select','fill'].includes(kind)?{value:'1'}:{})};
   const attempt=client.actOn(1,opts),note=kind+' '+mode;
   if(mode==='ordinary')assert.equal((await attempt).result.verified,true,note);
   else await assert.rejects(attempt,e=>e.code==='ACTION_TARGET_CHANGED'&&e.dispatch==='not-attempted'&&e.effectUnknown===false,note);
   assert.equal(sampled,true,note);
   assert.deepEqual(await page.evaluate(()=>window.observed),mode==='ordinary'?[['first','1']]:[],note);
  }
 }
});

test('A04 A07 batch and native field writes respect the actual control and a narrowly scoped transparent proxy',disposable,async t=>{
 const {client,page,set}=await setup(t);
 // Match the actual transport boundary for the VM fixture.
 const invoke=client.effect.bind(client);
 client.effect=async(...args)=>JSON.parse(JSON.stringify(await invoke(...args)));
 for(const [kind,body] of [['fill','<input>'],['native','<input>'],['check','<input type=checkbox>'],['uncheck','<input type=checkbox checked>'],['select','<select><option>1</option><option>2</option></select>']]){
  for(const [attr,permit,expected]of [['style="opacity:0"',false,'FIELD_TRANSPARENT'],['style="opacity:0"',true,null],['inert',true,'FIELD_INERT'],['style="display:none"',true,'FIELD_HIDDEN'],['aria-disabled="true"',true,'FIELD_ARIA_DISABLED'],['',false,'FIELD_READ_ONLY']]){
   const leaf=body.replace('>',' id=leaf'+(attr?'':' aria-readonly="true"')+'>');
   await set('<form id=f><fieldset '+attr+'>'+leaf+'</fieldset></form>');
   await page.evaluate(()=>{window.count=0;document.getElementById('leaf').oninput=()=>window.count++;});
   const op={target:{selector:'#leaf'},kind:kind==='native'?'fill':kind,...(kind==='native'?{fillMethod:'native-dom'}:{}),
    ...(['fill','native','select'].includes(kind)?{value:'2'}:{}),...(permit?{allowTransparentTarget:true}:{})};
   const result=await client.developerFeature(1,{method:'fillForm',options:{scope:'#f',scopeMode:'form-associated',stages:[[op]],valueVerification:'require-match',finalVerification:true,finalDelayMs:0}});
   const hint=kind+' '+attr;
   assert.equal(await page.evaluate(()=>window.count),expected?0:1,hint);
   assert.equal(result.stopCode,expected,hint);
   assert.equal(result.status,expected?'not-attempted':'completed',hint);
   assert.equal(result.results[0].commandState,expected?'not-attempted':'completed',hint);
   if(expected==='FIELD_TRANSPARENT')assert.equal(result.recovery.automaticReplay,false);
  }
 }
});

test('A07 a form budget ending between writes or at the last read must never authorize replay or completion',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const f=selector=>({kind:'fill',target:{selector},value:'česká část'});
 const now=performance.now.bind(performance);let shift=0;
 t.mock.method(performance,'now',()=>now()+shift);
 const effect=client.effect.bind(client),run=client.run.bind(client);
 for(const when of ['between','before-read','late-response','normal']){
  await set('<form id=f><input id=a><input id=b></form>');
  await page.evaluate(()=>{window.changes=[];document.forms[0].oninput=e=>window.changes.push(e.target.id);});
  let sent=0;
  client.effect=async(...args)=>{
   const v=await effect(...args);sent++;
   if(when==='between'&&sent===1||when==='before-read'&&sent===2)shift+=12000;
   return v;
  };
  client.run=async(...args)=>{const v=await run(...args);if(when==='late-response')shift+=12000;return v;};
  const v=await client.fillForm(1,{scope:'#f',stages:[[f('#a')],[f('#b')]],valueVerification:'require-match',finalDelayMs:0});
  assert.deepEqual(await page.evaluate(()=>window.changes),when==='between'?['a']:['a','b']);
  assert.equal(v.results[0].commandState,'completed');
  assert.equal(v.status,when==='between'?'partial':when==='normal'?'completed':'uncertain');
  assert.equal(v.finalRead.state,when==='between'?'not-reached':when==='normal'?'match':'unavailable');
  if(when==='normal'){assert.equal(v.recovery,undefined);continue;}
  assert.equal(v.recovery.automaticReplay,false);
  assert.equal(v.recovery.firstNeverDispatchedIndex,when==='between'?1:null);
  assert.equal(v.recovery.commandsCompleted,when==='between'?1:2);
  assert.equal(v.recovery.state,when==='between'?'partial-input':'verify-final-values');
  assert.doesNotMatch(JSON.stringify(v.recovery),/česká/);
  if(when!=='between')assert.equal(v.finalRead.reason,'deadline');
 }
});

test('A07 only complete, owned final values can authorize work, including repeated targets and explicit observation modes',disposable,async t=>{
 const {client,page,set}=await setup(t);
 for(const mode of ['require','observe','observe-and-check','single','override']){
  await set('<form id=f><input id=a><input id=b></form>');
  const f=(selector,value)=>({target:{selector},kind:'fill',value});
  const args={scope:'#f',finalDelayMs:0,stages:[[f('#a','A')],[f('#b','B'),f('#a','C')]],valueVerification:'require-match'};
  if(mode.startsWith('observe'))delete args.valueVerification;
  if(mode==='observe-and-check')args.finalVerification=true;
  if(mode==='single')args.stages.pop();
  if(mode==='override')args.finalVerification=false;
  const final=['require','observe-and-check'].includes(mode);
  if(!final)delete args.finalDelayMs;
  const receipt=await client.fillForm(1,args);
  const allow=(v,request)=>browserActionResultShape('fillForm',JSON.parse(JSON.stringify(v)),request,receipt.batchId);
  assert.equal(allow(receipt,args),true,mode);
  assert.equal(allow(receipt,undefined),true,mode);
  assert.equal(receipt.finalVerification,final);
  assert.equal(allow(receipt,{...args,finalVerification:!final}),false);
  assert.deepEqual(await page.locator('input').evaluateAll(nodes=>nodes.map(x=>x.value)),mode==='single'?['A','']:['C','B']);
  if(!final)continue;
  assert.deepEqual(receipt.finalRead.rows.map(r=>r.index),[2,1]);
  const different=structuredClone(args);different.stages[1][1].target.selector='#c';
  assert.equal(allow(receipt,different),false);
  receipt.finalRead.rows[0].index=0;
  assert.equal(allow(receipt,args),false);
 }
});

test('A07 compaction and resume preserve partial form evidence without replay or hidden dependent reads',disposable,async t=>{
 const {client,page,set}=await setup(t);
 const original=client.fillForm,read=client.formSummary;
 const invoke=client.effect.bind(client);
 client.effect=async(...args)=>JSON.parse(JSON.stringify(await invoke(...args)));
 for(const k of ['plain','change','partial','mutated-evidence','repeated','disabled']){
  const trace=[];
  await set('<form id=f><input id=a '+(k==='disabled'?'disabled':'')+'><input id=b '+(k==='partial'?'style="opacity:0"':'')+'><output id=s>start</output></form>');
  await page.evaluate(k=>{
   window.changes=[];document.forms[0].oninput=e=>{
    window.changes.push(e.target.id);
    if(k==='change'&&e.target.id==='b')document.querySelector('#a').value='overwritten';
    document.querySelector('#s').textContent='OK';
   };
  },k);
  client.fillForm=async function(...args){
   trace.push('form');const result=await original.apply(this,args);
   if(k==='mutated-evidence')result.finalRead.rows[0].ownership='unverified';
   return result;
  };
  client.formSummary=async function(...args){trace.push('dependent');return read.apply(this,args);};
  const item=(selector,value)=>({kind:'fill',target:{selector},value});
  const args={scope:'#f',stages:[[item('#a','first'),item('#b','second')]],valueVerification:'require-match'};
  if(k==='repeated')args.stages.push([item('#a','third')]);
  const q={runId:'form-'+k,persist:true,full:true,plan:{preset:'durable',steps:[
   {id:'write',kind:'action',method:'fillForm',args,postcondition:{selector:'#s',text:'OK',timeoutMs:1000}},
   {id:'read',kind:'read',method:'formSummary',dependsOn:['write']}
  ]}};
  const initial=await client.runWorkflow(1,q),resumed=await client.runWorkflow(1,{...q,resume:true});
  const ok=k==='plain'||k==='repeated';
  // Explicit resume revisits a paused preflight only when no field was attempted.
  assert.deepEqual(trace,ok?['form','dependent']:k==='disabled'?['form','form']:['form'],k);
  assert.deepEqual(await page.evaluate(()=>window.changes),k==='disabled'?[]:k==='partial'?['a']:k==='repeated'?['a','b','a']:['a','b'],k);
  for(const r of [initial,resumed]){
   const [action,next]=r.steps;
   assert.equal(next.status,ok?'completed':'skipped-dependency',k);
   if(ok){assert.equal(r.status,'completed');continue;}
   if(k==='mutated-evidence'){assert.equal(action.errorCode,'BATCH_RESULT_UNVERIFIED');continue;}
   assert.equal(action.errorCode,'BATCH_FORM_UNRESOLVED');
   assert.equal(action.stepDiagnostic.reason,({change:'FORM_FINAL_VALUES_MISMATCH',partial:'FIELD_TRANSPARENT',disabled:'FIELD_DISABLED'})[k]);
   assert.equal(action.finalRead.state,k==='change'?'mismatch':'not-reached');
   assert.equal(Object.values(action.fieldSummary).reduce((a,b)=>a+b),2);
   assert.equal(r.full.steps[0].result.automaticReplay,false);
   assert.doesNotMatch(JSON.stringify(r.full.steps[0].result),/first|second|overwritten/);
  }
  if(k==='disabled'){
   for(const r of [initial,resumed]){
    assert.equal(r.steps[0].status,'paused');
    assert.equal(r.steps[0].dispatch,'not-attempted');
   }
   assert.notEqual(initial.steps[0].operationId,resumed.steps[0].operationId);
   assert.deepEqual(resumed.delta.map(row=>row.id),['write']);
   await page.locator('#a').evaluate(n=>n.disabled=false);
   assert.deepEqual(await page.evaluate(()=>window.changes),[]);
   const enabled=await client.runWorkflow(1,{...q,resume:true});
   assert.equal(enabled.status,'completed');
   assert.deepEqual(trace,['form','form','form','dependent']);
   assert.deepEqual(await page.evaluate(()=>window.changes),['a','b']);
  }else assert.deepEqual(resumed.delta,[]);
 }
});
