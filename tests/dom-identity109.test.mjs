import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';
import {domNative057} from '../tools/dom-native057.mjs';
import {routineFindRuntime} from '../tools/browser-routine.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {projectFailedPreflight} from '../tools/error-redaction.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));

test('DOM naming diagnostics are discoverable and failed preflight feedback retains ambiguity',async()=>{
 const item=describeCatalogue({id:'browser.inspectDOMHazards'}).item;
 assert.equal(item.guide,'docs/DOM_HARDENING057.md');
 assert.equal(item.inputSchema.properties.shadowHost.maxLength,512);
 assert.equal(item.invoke.mcp.requestMethod,'inspectDOMHazards');
 assert.ok(describeCatalogue({recipe:'ambiguous-elements'}).steps.some(step=>step.method===item.id));
 const provider='playwright-extension-pages';
 const recipe=describeCatalogue({recipe:'ambiguous-elements',recipeSurface:'mcp',provider});
 assert.equal(recipe.surfaceCoverage.complete,true);
 assert.deepEqual(recipe.steps.slice(2).map(step=>step.method),['browser.observeAria','browser.observeRetained082']);
 assert.equal(recipe.steps[2].invoke.mcp.requestMethod,'observeAria');
 for(const name of ['inspectDOMHazards','inspectPageSafety','preflight','observeAria','observeRetained082'])
  assert.equal(describeCatalogue({id:'browser.'+name,provider}).item.providerFit.state,'scoped-page-route');
 assert.equal(describeCatalogue({id:'browser.findTargets',provider}).item.providerFit.state,'native-route-unavailable');
 const projection=projectFailedPreflight({count:2,url:'https://fixture.test/?context=hidden',candidates:[{index:0,visible:true,ariaLabel:'private'}]});
 assert.equal(projection.targetFeedback.state,'ambiguous');
 assert.doesNotMatch(JSON.stringify(projection),/context=hidden|private/);
 assert.equal(projectFailedPreflight({count:2,sourceChanged:true}).targetFeedback,undefined);
 assert.equal(projectFailedPreflight({count:1}).targetFeedback,undefined);
 const client=new BrowserAccess('naming-validation109');
 for(const options of [null,{budgetMs:0},{scanLimit:20001},{shadowHost:' '},{unknown:true}])
  await assert.rejects(client.inspectDOMHazards(1,options),{code:'DOM_HAZARDS_INVALID',dispatch:'not-attempted'});
 const Ajv=require('ajv'),schema=new Ajv({strict:false}).compile(item.inputSchema);
 const supplemental='#'+'𐐀'.repeat(511);
 for(const input of [{shadowHost:supplemental},{shadowPath:[supplemental,'#inner']}]){
  assert.equal(schema(input),true);
  await assert.rejects(client.inspectDOMHazards(1,input),{code:'CLAIM_CHANGED'});
 }
 for(const input of [{shadowHost:supplemental+'𐐀'},{shadowHost:'#a',shadowPath:['#a']},{shadowPath:[]}]){
  assert.equal(schema(input),false);
  await assert.rejects(client.inspectDOMHazards(1,input),{code:'DOM_HAZARDS_INVALID'});
 }
});

test('Chrome naming evidence separates real lookup conflicts, ordinary repeated labels and independent trees',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000},async t=>{
  const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent(
   '<label for="duplicate">Email</label><span id="duplicate">Earlier</span><input id="duplicate">'+
   '<label for="wrong">Name</label><input id="wrong" type="hidden">'+
   '<span id="label-a">First label</span><span id="label-a">Second label</span>'+
   '<button id="uses-ambiguous" aria-labelledby="label-a" aria-controls="menu" aria-label="Fallback">Button</button>'+
   '<div id="menu" role="menu"></div><div id="menu"></div>'+
   '<span id="word&nbsp;two">A labelled name</span><button id="nbsp" aria-labelledby="word&nbsp;two">Another button</button>'+
   '<p id="colon:dot.a">Punctuated ID</p><button id="punct" aria-describedby="colon:dot.a">Read me</button>'+
   '<span id="external">Document label</span><span id="same">Light</span><div id="host"></div><div id="no-shadow"></div>'+
   '<input form="not-form" list="missing-list"><span id="not-form"></span>'+
   '<label for="unique">Unique</label><button id="unique">Unique button</button>'+
   '<button id="missing" aria-labelledby="absent">Fallback only</button>'+
   '<div aria-owns="managed"></div><div aria-owns="managed"></div><div id="managed"></div>'+
   '<div id="self-own" aria-owns="self-own"></div>'+
   '<section id="first"><button>Save</button></section><section id="second" hidden><button>Save</button></section>'+
   '<form id="form"><input type="radio" name="delivery"><input type="radio" name="delivery">'+
   '<input name="getAttribute"><input name="elements"></form><input form="form" name="submit">'+
   '<div id="a b"></div><div id=""></div><div id="1:valid"></div>'+
   '<div id="Ａ"></div><div id="A"></div><button aria-label="Re\u200bview"></button>');
  await page.evaluate(()=>{
   const host=document.getElementById('host');
   host.attachShadow({mode:'open'}).innerHTML='<span id="same">Shadow</span><span id="external">Shadow label</span>'+
    '<button id="nested" aria-labelledby="external">Nested</button>';
  });
  const client=new BrowserAccess('dom-identity109');
  client.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
  client.targetCode=async(_tab,body)=>body;
  client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));
  client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
  const hazards=await client.inspectDOMHazards(1,{budgetMs:500});
  assert.deepEqual(hazards.duplicateIds.map(row=>row.id),['duplicate','label-a','menu']);
  assert.deepEqual(hazards.invalidIds.map(row=>row.kind),['ascii-whitespace-in-id','empty-id']);
  assert.deepEqual(hazards.labels.map(row=>[row.status,row.browserControl.state]),
   [['duplicate-target-id','none'],['single-id-observed','none'],['single-id-observed','bound']]);
  assert.ok(hazards.referenceIssues.some(row=>row.attribute==='form'&&row.kind==='unexpected-target-type'));
  assert.ok(hazards.referenceIssues.some(row=>row.attribute==='list'&&row.kind==='unresolved-id'));
  assert.ok(hazards.referenceIssues.some(row=>row.attribute==='for'&&row.kind==='first-target-not-labelable'));
  assert.ok(hazards.referenceIssues.some(row=>row.kind==='self-ownership-declaration'));
  assert.ok(hazards.referenceIssues.some(row=>row.kind==='multiple-ownership-declarations'));
  assert.ok(!hazards.referenceIssues.some(row=>row.target==='word'||row.target==='two'||row.target==='colon:dot.a'));
  assert.deepEqual(hazards.formNameCollisions.map(row=>row.identifier),['getAttribute','elements','submit']);
  assert.ok(hazards.repeatedLabels.some(row=>row.sample==='Save'&&row.count===2));
  assert.ok(hazards.unicodeCues.some(row=>row.kind==='distinct-ids-nfkc-equivalent'));
  assert.ok(hazards.unicodeCues.some(row=>row.label==='Re\\u200bview'));
  assert.equal(hazards.coverage.openShadowHostsOutsideScan,1);
  const shadow=await client.inspectDOMHazards(1,{shadowHost:'#host'});
  assert.deepEqual(shadow.duplicateIds,[]);
  assert.deepEqual(shadow.referenceIssues,[]);
  assert.equal(shadow.state,'observed');
  assert.equal((await client.inspectDOMHazards(1,{shadowHost:'#duplicate'})).state,'shadow-host-ambiguous');
  assert.equal((await client.inspectDOMHazards(1,{shadowHost:'#no-shadow'})).state,'open-shadow-root-unavailable');
  assert.equal((await client.inspectDOMHazards(1,{shadowHost:'['})).state,'invalid-shadow-host-selector');
  const partial=await client.inspectDOMHazards(1,{scanLimit:4,budgetMs:500});
  assert.equal(partial.state,'partial');
  assert.equal(partial.coverage.scanStop,'node-limit');
  assert.equal(partial.labels[0].status,'incomplete-scan');
  assert.equal(partial.referenceIssues.some(row=>row.kind==='unresolved-id'),false);
  const capped=await client.inspectDOMHazards(1,{maxItems:1,budgetMs:500});
  assert.equal(capped.state,'partial');
  assert.equal(capped.referenceIssues.length,1);
  assert.equal(capped.coverage.summariesTruncated,true);
  assert.equal(capped.coverage.duplicateIdsObserved,3);

  const form=await client.preflight(1,{selector:'#form',describe:true});
  assert.equal(form.candidates[0].description.candidates.some(row=>row.selector==='#form'&&row.uniqueForTarget),true);
  assert.equal(form.candidates[0].enabled,null);
  assert.equal(form.candidates[0].actionabilityFeedback.state,'provider-enabled-check-unavailable');
  const ambiguous=await client.preflight(1,{selector:'section button',describe:true});
  assert.equal(ambiguous.targetFeedback.matches,2);
  assert.equal((await client.preflight(1,{target:{role:'button',name:'Save',within:'#first'}})).count,1);
  const hints=(await client.preflight(1,{selector:'#uses-ambiguous'})).candidates[0].interactionHints;
  assert.deepEqual(hints.related,[]);
  assert.deepEqual(hints.referenceFeedback.issues.map(row=>[row.relation,row.state]),[['aria-controls','ambiguous'],['aria-labelledby','ambiguous']]);
  assert.equal(hints.popupHints,undefined);
  const nested=(await client.preflight(1,{selector:'#nested'})).candidates[0].interactionHints;
  assert.equal(nested.related[0].id,'external');
  const semantic=await client.semanticControls(1,{selector:'body',maxItems:40,selectorDetail:'hints'});
  const named=id=>semantic.controls.find(row=>row.selectorHints.id===id);
  assert.equal(named('uses-ambiguous').name,null);
  assert.equal(named('uses-ambiguous').nameEvidence.state,'ambiguous');
  assert.equal(named('missing').nameEvidence.state,'unresolved');
  assert.equal(named('nbsp').name,'A labelled name');
  const context=await client.readPage(1,{selector:'#nbsp',relatedContext:true});
  assert.match(JSON.stringify(context.relatedContext??context),/A labelled name/);
  const params={selector:null,scope:'body',role:'button',name:'First label',depth:20,boxes:false,maxItems:20,scanLimit:1000,maxMs:250,maxValueChars:2000,ttlMs:1000,includeName:true};
  const routine=await page.evaluate(runInNewContext('p=>('+routineFindRuntime.toString()+')(p,('+domNative057.toString()+')())'),params);
  assert.deepEqual(routine.rows,[]);
  assert.equal(routine.nameUncertain,1);
  const valid=await page.evaluate(runInNewContext('p=>('+routineFindRuntime.toString()+')(p,('+domNative057.toString()+')())'),{...params,name:'A labelled name'});
  assert.equal(valid.rows.length,1);
  assert.match(valid.rows[0].id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  const narrowed=await page.evaluate(runInNewContext('p=>('+routineFindRuntime.toString()+')(p,('+domNative057.toString()+')())'),
   {...params,selector:'#missing',name:'Fallback only'});
  assert.equal(narrowed.rows.length,1);
  assert.equal(narrowed.rows[0].name,'Fallback only');
  assert.equal(narrowed.nameUncertain,0);
  assert.equal(narrowed.truncated,false);

  await page.setContent(
   '<p id="rich" aria-label="Published label">Literal label</p><p id="other">Reflected label</p>'+
   '<button id="fallback" aria-labelledby="unknown" aria-label="Fallback label">Fallback</button>'+
   '<button id="partial" aria-labelledby="rich missing">Partial</button>'+
   '<button id="reflected">Local text</button><button id="plain">Plain</button>'+
   '<label for="plain-custom">Unbound label</label><x-plain id="plain-custom"></x-plain>'+
   '<label for="custom">Bound label</label><form id="custom-form"></form><x-choice id="custom" form="custom-form" name="submit"></x-choice>'+
   '<form id="image-form"><input type="image" name="submit"></form>'+
   '<table><tr><th id="same-table">Local</th><td headers="same-table foreign-table">Cell</td></tr></table>'+
   '<table><tr><th id="foreign-table">Foreign</th></tr></table>'+
   '<button type="button" popovertarget="inactive">Panel</button><div id="inactive"></div>'+
   '<button type="button" popovertarget="active">Panel</button><div id="active" popover></div>'+
   '<button class="repeated">Outside</button><div id="outer"></div>');
  await page.evaluate(()=>{
   customElements.define('x-choice',class extends HTMLElement{
    static formAssociated=true;
    constructor(){super();this.attachInternals();}
   });
   document.querySelector('#reflected').ariaLabelledByElements=[document.querySelector('#other')];
   const outer=document.querySelector('#outer').attachShadow({mode:'open'});
   outer.innerHTML='<button class="repeated">Inside</button><div id="inner"></div>';
   outer.querySelector('#inner').attachShadow({mode:'open'}).innerHTML=
    '<span id="'+'x'.repeat(4097)+'"></span><button aria-controls="missing">Nested</button>';
  });
  const observed=await client.semanticControls(1,{selector:'body',selectorDetail:'hints'});
  for(const [id,expected] of [['fallback','Fallback label'],['partial','Published label'],['reflected','Reflected label'],['plain','Plain']]){
   assert.equal(await page.getByRole('button',{name:expected,exact:true}).count(),1);
   assert.equal(observed.controls.find(row=>row.selectorHints.id===id).name,expected);
  }
  const viaAria=await client.observeAria(1,{selector:'#fallback',maxItems:5});
  assert.match(viaAria.items.join('\n'),/Fallback label/);
  assert.equal(viaAria.retainedOriginal,undefined);
  assert.equal(viaAria.contentTrust.representation,'aria');
  const current=await client.inspectDOMHazards(1,{budgetMs:500});
  assert.equal(current.coverage.reflectedNamesObserved,1);
  assert.deepEqual(current.formNameCollisions.map(row=>[row.formId,row.basis]),[['custom-form','current-form-collection']]);
  assert.equal(current.referenceIssues.some(row=>row.kind==='empty-reference'),false);
  for(const [target,kind] of [['plain-custom','first-target-not-labelable'],['foreign-table','target-outside-table'],['inactive','unexpected-target-type']]){
   assert.ok(current.referenceIssues.some(row=>row.target===target&&row.kind===kind));
  }
  for(const target of ['custom','same-table','active'])assert.equal(current.referenceIssues.some(row=>row.target===target),false);
  const {candidates}=await client.preflight(1,{selector:'.repeated'});
  assert.deepEqual(candidates.map(candidate=>candidate.domTree),['document','shadow-root']);
  const deep=await client.inspectDOMHazards(1,{shadowPath:['#outer','#inner']});
  assert.equal(deep.state,'partial');
  assert.equal(deep.coverage.overlongIdentifiers,1);
  assert.ok(deep.referenceIssues.some(row=>row.target==='missing'&&row.kind==='unresolved-id'));
  const pathError=await client.inspectDOMHazards(1,{shadowPath:['#outer','#not-a-host']});
  assert.equal(pathError.shadowPathIndex,1);
 });

test('passive form names and reflected relations preserve later Chrome state',
 {skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:45000},async t=>{
  const browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const control=await browser.newPage();
  const fixture='<form id="form"><input name="method"><input type="image" name="submit">'+
   '<img name="reset"><img name="action"><input name="action"></form>'+
   '<input form="form" name="elements"><div id="target" popover></div>'+
   '<button id="mirrored">Open</button><button aria-controls="">Legitimately empty</button>'+
   '<div id="visible">Visible <span style="display:none">hidden</span> label</div>'+
   '<p hidden id="hidden">Direct hidden label<script type="application/json">{"demo":"metadata"}</script><style>.unused{}</style></p>'+
   '<button aria-labelledby="visible">Wrong</button><button aria-labelledby="hidden">Wrong</button>'+
   '<button><img alt="Archive diagram"></button><button><span aria-label="Child name">DOM fallback</span></button>';
  await Promise.all([page.setContent(fixture),control.setContent(fixture)]);
  await page.evaluate(()=>{
   const button=document.querySelector('#mirrored'),target=document.querySelector('#target');
   button.ariaControlsElements=[target];
   button.ariaDescribedByElements=[target];
   button.ariaActiveDescendantElement=target;
   button.popoverTargetElement=target;
  });
  const client=new BrowserAccess('native-names-release');
  client.leases.set(1,{connectionDocument:'fixture'});
  client.targetCode=async(_tab,body)=>body;
  client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})')(page)));
  client.identity=()=>page.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));
  const result=await client.inspectDOMHazards(1,{budgetMs:500});
  assert.equal(result.coverage.reflectedReferencesObserved,4);
  assert.deepEqual(result.referenceIssues.filter(row=>row.kind==='empty-reference').map(row=>row.attribute),['aria-controls']);
  assert.deepEqual(result.formNameCollisions.map(row=>[row.identifier,row.basis]),
   [['method','current-form-owner'],['reset','legacy-image-ancestry'],['action','current-form-owner'],['elements','current-form-owner']]);
  const afterRename=p=>p.evaluate(()=>{
   document.querySelector('[name=method]').name='now-other';
   return document.querySelector('#form').method;
  });
  assert.equal(await afterRename(control),'get');
  assert.equal(await afterRename(page),'get');
  const semantic=await client.semanticControls(1);
  for(const name of ['Visible label','Direct hidden label','Archive diagram','Child name']){
   assert.equal(await page.getByRole('button',{name,exact:true}).count(),1);
   assert.equal(semantic.controls.filter(row=>row.name?.replace(/\s+/gu,' ')===name).length,1);
  }
 });
