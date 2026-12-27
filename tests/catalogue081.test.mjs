import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describeCatalogue,catalogueInputSchema} from '../tools/function-catalogue.mjs';
import {developerRegistry,dispatchDeveloperFeature} from '../tools/developer-features.mjs';
import {fieldRecipes069} from '../tools/field-recipes069.mjs';
import {describeParityContract} from '../tools/parity-contract.mjs';
import {browserMcpInputSchema085,validateBrowserAction085} from '../tools/browser-entry-contract085.mjs';
import {browserQuickStart} from '../tools/browser-adoption061.mjs';
import {observation082Methods} from '../tools/observation082.mjs';
import {mcpErrorResult} from '../tools/mcp-result.mjs';
import {responseMethods} from '../tools/browser-response.mjs';

const recipeIds=['access-surface','verification-outcome','access-diagnostics-full','cancel-owned-work'];
const detail=id=>describeCatalogue({id}).item;
const recipe=id=>describeCatalogue({recipe:id});
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=req('ajv'),ajv=new Ajv({strict:false});

test('compact MCP lifecycle discovery emits callable wrappers and preserves library routes',()=>{
 const index=describeCatalogue();
 const query=index.mcpEntrypoints.list;
 assert.equal(ajv.compile(catalogueInputSchema)(query),true);
 const page=describeCatalogue(query);
 for(const id of index.mcpEntrypoints.ids){
  const row=page.items.find(item=>item.id===id);
  assert.ok(row,id);
  const {schemaId,exampleArguments}=row.invoke.mcp;
  assert.equal(schemaId,id);
  assert.equal(ajv.compile(browserMcpInputSchema085())(exampleArguments),true,id);
  assert.equal(ajv.compile(describeParityContract(schemaId).inputSchema)(exampleArguments),true,id);
  assert.doesNotThrow(()=>validateBrowserAction085(exampleArguments),id);
 }
 assert.equal(detail('browser.open').surface,'library');
 assert.equal(detail('browser.attach').schemaArgument,'options');
 assert.equal(detail('mcp.browser.attach').schemaArgument,'arguments');
 assert.equal(detail('browser.discover').invoke.library,'BrowserAccess.discover');
 assert.equal(detail('browser.developerFeature').invoke.library,'BrowserAccess.developerFeature');
 const guide=readFileSync(new URL('../docs/FIELD100.md',import.meta.url),'utf8');
 const documentedAttach=JSON.parse(guide.match(/`(\{"session":"fieldwork"[^\n]+})`/)[1]);
 assert.equal(ajv.compile(describeParityContract('mcp.browser.attach').inputSchema)(documentedAttach),true);
 assert.equal(ajv.compile(describeParityContract('browser.attach').inputSchema)(documentedAttach),false);
 assert.doesNotThrow(()=>validateBrowserAction085(documentedAttach));
 const status=describeCatalogue({surface:'mcp',query:'sessionStatus'}).items[0];
 assert.equal(status.invoke.mcp.action,'sessionStatus');
 assert.ok(describeCatalogue({surface:'mcp',query:'readPage'}).items.some(item=>item.invoke?.mcp?.requestMethod==='readPage'));
 assert.ok(describeCatalogue({surface:'mcp',query:'discoverRoutes'}).items.every(item=>item.id!=='browser.discoverRoutes'));
 for(const query of ['open','open page','otevřít stránku'])
  assert.equal(describeCatalogue({query}).items[0].invoke.mcp.action,'open');
 for(const [query,id] of [['WebGL','browser.qualifyEnvironment'],['GIS','browser.map053State'],
  ['HAR','browser.openNetworkTrace'],['čekání na člověka','browser.pageReadiness'],['cena produktu v e-shopu','browser.readProductOffer']]){
  assert.equal(describeCatalogue({query}).items[0]?.id,id,query);
 }
 for(const task of ['read','interact','extract','diagnose']){
  const quick=browserQuickStart({task}).mcp;
  for(const id of [...quick.existingTab,quick.newTab,...quick.methods])
   assert.ok(detail(id).invoke.mcp,id);
  const schema=describeParityContract(quick.newTab).inputSchema;
  assert.equal(ajv.compile(schema)({session:'fieldwork',action:'open',url:'https://example.test/',...quick.scopedProvider.open}),true);
 }
});

test('recipe capture declarations supply every field required by each emitted branch',()=>{
 const validate=ajv.compile(describeParityContract('browser.captureParityVisual').inputSchema);
 const fixture={output:'/tmp/view.png',selector:'#selected-panel',clip:{x:1,y:2,width:120,height:80}};
 for(const id of ['visible-viewer-evidence','geospatial-fieldwork']){
  for(const provider of [undefined,'playwright-extension-pages']){
   const route=describeCatalogue({recipe:id,recipeSurface:'mcp',provider});
   const captures=route.steps.filter(step=>step.method==='browser.captureParityVisual');
   assert.deepEqual(captures.map(step=>step.options.mode),['element','clip']);
   for(const step of captures){
    const options={...step.options,...Object.fromEntries(step.requiredFields.map(key=>[key,fixture[key]]))};
    assert.equal(validate(options),true,JSON.stringify(validate.errors));
    const {output,...withoutOutput}=options;
    assert.equal(validate(withoutOutput),false);
    const target=step.options.mode==='element'?'selector':'clip';
    const {[target]:omitted,...withoutTarget}=options;
    assert.equal(validate(withoutTarget),false);
    assert.equal(validate({...options,[target==='selector'?'clip':'selector']:fixture[target==='selector'?'clip':'selector']}),false);
   }
   const embeddedRead=route.steps.find(step=>step.method==='browser.readFrame050');
   assert.equal(embeddedRead.options.viewportGeometry,true);
   assert.equal(embeddedRead.binding.field,'frames[].readTarget');
   assert.equal(captures[1].binding.from,embeddedRead.method);
   assert.equal(captures[1].binding.field,'geometry.clip');
   const diagnose=route.steps.find(step=>step.method==='browser.diagnoseRoutes');
   if(provider||id==='visible-viewer-evidence'){
    assert.equal(diagnose.binding.when,embeddedRead.branch);
    assert.equal(diagnose.binding.option,'frameTarget');
    assert.equal(diagnose.binding.field,embeddedRead.binding.field);
    assert.equal(diagnose.options.frameTarget,undefined);
   }
  }
 }
});

test('product offer comparison uses bounded read-only selectors and observed claims',()=>{
 const route=describeCatalogue({recipe:'compare-product-offers',recipeSurface:'mcp'});
 assert.equal(route.surfaceCoverage.complete,true);
 assert.equal(route.steps.length,3);
 for(const step of route.steps){
  const validate=ajv.compile(describeParityContract(step.method).inputSchema);
  const options={...step.options,selector:'#offer'};
  if(step.method==='browser.readProductOffer'){
   assert.deepEqual(step.requiredFields,['selector','fields']);
   assert.equal(step.invoke.mcp.requestMethod,'readProductOffer');
   options.fields=[{kind:'sku',selector:'.sku'}];
  }else{
   assert.equal(step.method,'browser.readPage');
   assert.equal(step.options.collectControls,false);
  }
  assert.equal(validate(options),true,JSON.stringify(validate.errors));
 }
 for(const query of ['branch stock','switch branch','pobočka'])
  assert.ok(describeCatalogue({query}).relatedRecipes.items.some(item=>item.id===route.id));
});

test('zero-match method suggestions stay within the requested surface and family',()=>{
 const query='openDOMWatch readPage fixturemissingword';
 const unrestricted=describeCatalogue({query});
 assert.equal(unrestricted.matched,0);
 assert.ok(unrestricted.suggestions.some(row=>row.id==='browser.openDOMWatch'));
 const mcp=describeCatalogue({query,surface:'mcp'});
 assert.equal(mcp.matched,0);
 assert.ok(mcp.suggestions.some(row=>row.id==='browser.readPage'));
 assert.ok(mcp.suggestions.every(row=>detail(row.id).invoke.mcp));
 const read=describeCatalogue({query,family:'read'});
 assert.ok(read.suggestions.some(row=>row.id==='browser.readPage'));
 assert.ok(read.suggestions.every(row=>detail(row.id).family==='read'));
 assert.equal(describeCatalogue({query:'openDOMWatch fixturemissingword',surface:'mcp'}).suggestions,undefined);
});

test('natural-language hints retain exact method and selected surface',()=>{
 for(const [query,id] of [
  ['číst rámec','browser.readFrame050'],['viditelné odkazy','browser.readPage'],
  ['zjisti cenu produktu a sklad pobočky','browser.readProductOffer'],
  ['Preis Produkt Händler Lagerbestand','browser.readProductOffer'],
  ['prix du produit et disponibilité en magasin','browser.readProductOffer'],
  ['dostupnosť podľa PSČ','browser.readProductOffer'],
  ['audit přístupnosti','browser.auditParityAccessibility'],['verify action outcome','browser.waitForState'],
 ]){
  const found=describeCatalogue({query,surface:'mcp'});
  assert.ok(found.items.some(row=>row.id===id),query);
  assert.ok(found.items.every(row=>row.invoke?.mcp),query);
 }
 assert.equal(describeCatalogue({query:'viditelné odkazy',family:'addons'}).matched,0);
 assert.deepEqual(detail('browser.readPage').invoke.mcp.exampleArguments.request.options,
  {selector:'main',collectControls:false,urlMode:'path'});
});

test('ARIA field rejection and typed-name guidance survive MCP error projection',async()=>{
 const client={leases:new Map([[7,{}]]),...observation082Methods,observe:async()=>assert.fail('Validation should precede acquisition')};
 const verify=error=>{
  const mcp=mcpErrorResult(error);
  assert.equal(mcp.code,'INVALID_ARGUMENT');
  assert.equal(mcp.dispatch,'not-attempted');
  assert.equal(mcp.effectUnknown,false);
  assert.equal(mcp.diagnostic.field,'maxItems');
  assert.match(mcp.diagnostic.next,/browser\.observeAria/);
  assert.deepEqual(mcp.validationErrors,[{keyword:'maximum',instancePath:'/maxItems',schemaPath:'#/properties/maxItems/maximum',limit:100}]);
  return true;
 };
 await assert.rejects(client.observeAria(7,{selector:'#offer',maxItems:130}),verify);
 await assert.rejects(dispatchDeveloperFeature(client,7,{method:'observeAria',options:{selector:'#offer',maxItems:130}}),verify);
 client.observe=async(tabId,options)=>({tabId,options});
 assert.equal((await client.observeAria(7,{selector:'#offer',maxItems:100})).options.maxItems,100);
 assert.equal((await client.observeRetained082(7,{selector:'#offer',maxItems:130})).options.maxItems,130);
 for(const [request,id] of [['browser.observAria','browser.observeAria'],['mcp.browser.attch','mcp.browser.attach'],['local.browserQuickstart','local.browserQuickStart'],['openPage','browser.open'],['openOwned','browser.open']]){
  assert.throws(()=>describeParityContract(request),error=>{
   const mcp=mcpErrorResult(error);
   assert.equal(mcp.code,'PARITY_SCHEMA_UNKNOWN');
   assert.equal(mcp.dispatch,'not-attempted');
   assert.equal(mcp.suggestedSchemaIds[0],id);
   assert.ok(mcp.suggestedSchemaIds.length<=3);
   for(const suggestion of mcp.suggestedSchemaIds)assert.ok(describeParityContract(suggestion).inputSchema);
   return true;
  });
 }
 assert.throws(()=>describeParityContract('snapshot'),error=>{
  assert.ok(error.suggestedSchemaIds.includes('browser.observeRetained082'));
  assert.ok(error.suggestedSchemaIds.includes('browser.captureParityVisual'));
  return true;
 });
 assert.throws(()=>describeParityContract('local.observAria'),{suggestedSchemaIds:[]});
});

test('public schema guide references resolve and lifecycle routes agree',()=>{
 for(const {id} of describeParityContract().methods){
  const schema=describeParityContract(id);
  if(schema.guide!==undefined)assert.ok(existsSync(new URL('../'+schema.guide,import.meta.url)),id+' '+schema.guide);
  if(schema.kind==='lifecycle'){
   assert.ok(schema.guide,id);
   assert.equal(detail(id).guide,schema.guide,id);
  }
 }
 const wrapper=describeParityContract('mcp.browser.attach');
 assert.ok(existsSync(new URL('../'+wrapper.guide,import.meta.url)));
});

test('all catalogue methods, families and recipes resolve their guides from the release root',()=>{
 const manifest=describeCatalogue({full:true});
 const index=describeCatalogue();
 assert.ok(manifest.matched>0);
 assert.equal(manifest.items.length,manifest.matched);
 assert.equal(new Set(manifest.items.map(item=>item.id)).size,manifest.matched);
 const rows=[
  ...manifest.items.map(item=>[item.id,item.guide]),
  ...Object.entries(manifest.depth).map(([id,family])=>[id,family.guide]),
  ...index.recipes.ids.map(id=>[id,recipe(id).guide]),
  ['index',index.guidance]
 ];
 for(const [id,guide] of rows){
  assert.ok(guide,id);
  assert.ok(existsSync(new URL('../'+guide,import.meta.url)),id+' '+guide);
 }
});

test('scoped extension catalogue marks native operations and gives bounded page alternatives',()=>{
 const provider='playwright-extension-pages';
 const describe=id=>describeCatalogue({id,provider,minimal:true}).item;
 for(const [id,firstCommand] of Object.entries({
  loadedResources:'Page.getResourceTree',searchLoadedResource:'Page.getResourceTree',
  exportLoadedResource:'Page.getResourceTree',captureDOM:'DOMSnapshot.captureSnapshot',
  captureArchive:'Page.captureSnapshot',capturePDF:'Page.printToPDF',
  retrieveResource:'Page.getFrameTree',exportBlob:'Runtime.evaluate'
 })){
  const exact=describe('browser.'+id);
  assert.equal(exact.requiredCapability,'cdp.send',id);
  assert.equal(exact.providerFit.state,'native-route-unavailable',id);
  assert.equal(exact.providerFit.commands[0],firstCommand,id);
 }
 for(const [id,expected] of [['browser.loadedResources','diagnoseRoutes'],['browser.captureDOM','readPage']]){
  const route=describe(id).providerFit.fallback;
  assert.equal(route.request.method,expected);
  assert.match(route.scope,/main.document/i);
  const target=detail('browser.'+expected);
  assert.equal(target.invoke.mcp.action,route.action);
  assert.ok(ajv.compile(target.inputSchema)(route.request.options));
  assert.equal(target.requiredCapability,undefined);
  route.request.options.injected=true;
  assert.equal(describe(id).providerFit.fallback.request.options.injected,undefined);
 }
 assert.deepEqual(describe('cli.capture').providerFit.operations,
  ['browser.captureArchive','browser.captureDOM','browser.capturePDF']);
 for(const id of ['resources','loaded-resource','resource-search','resource','blob']){
  assert.equal(describe('cli.'+id).providerFit.reason,'cdp.send',id);
 }
 assert.equal(describe('cli.response').providerFit.reason,'legacy-response-bridge');
 assert.equal(describe('browser.authenticatedFetch').providerFit.state,'not-qualified');
 const assets=describeCatalogue({family:'assets',limit:5});
 assert.equal(assets.depth.routeHints.small.find(r=>r.id==='browser.loadedResources').requiredCapability,'cdp.send');
});

test('legacy response observer rejects the scoped provider before running any Chrome command',async()=>{
 let runs=0;
 const client={
  pageProviderBinding092:async()=> 'scoped-binding',
  info:async()=>({connectionDocument:'legacy-connection'}),
  run:async()=>{runs++;return {ok:true,result:{ready:true}};}
 };
 await assert.rejects(responseMethods.responseCall.call(client,'response.check'),
  {code:'PROVIDER_CAPABILITY_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
 assert.equal(runs,0);
 client.pageProviderBinding092=async()=>null;
 assert.deepEqual(await responseMethods.responseCall.call(client,'response.check'),{ready:true});
 assert.equal(runs,1);
});

test('task aliases discover actual operations and optional recipes, including normalized Czech',()=>{
 for(const [query,expected] of [
  ['consent','browser.inspectAccessSurface081'],['cookie banner','browser.preflight'],
  ['captcha','browser.observeFormOutcome'],['human verification','browser.frameSummary'],
  ['expired verification','browser.sessionAuth'],['partial success','browser.observeFormOutcome'],
  ['cancellation scopes','browser.cancelBrowserJob'],['souhlas','browser.preflight'],['ověření','browser.waitForState']
 ]){
  const page=describeCatalogue({query,limit:40});
  assert.ok(page.items.some(r=>r.id===expected),query);
  assert.ok(page.relatedRecipes.matched>0,query);
  assert.ok(page.relatedRecipes.items.length<=5);
  for(const hit of page.relatedRecipes.items){assert.ok(catalogueInputSchema.properties.recipe.enum.includes(hit.id));assert.equal(hit.detail,'catalog --recipe '+hit.id);}
 }
 // Recipe discovery states its independence from optional method-surface filters.
 assert.ok(describeCatalogue({query:'consent',surface:'library'}).relatedRecipes.items.some(r=>r.id==='access-surface'));
 assert.throws(()=>detail('browser.solveCaptcha'));
 assert.throws(()=>detail('browser.acceptConsent'));
});

test('recipe routes and typed schema placement derive from the actual current registry',()=>{
 for(const id of recipeIds){
  assert.ok(catalogueInputSchema.properties.recipe.enum.includes(id),id);
  const r=recipe(id);assert.equal(r.guide,'docs/CATALOGUE081.md');assert.ok(existsSync(new URL('../'+r.guide,import.meta.url)));
  for(const step of r.steps){
   assert.equal(step.availableInCatalogue,true,step.method);
   const row=detail(step.method);assert.deepEqual(step.invoke,row.invoke,step.method);assert.equal(step.via,row.surface);assert.equal(step.typed,row.schemaAvailable);
   if(row.inputSchema){assert.equal(step.schemaArgument,row.schemaArgument);assert.deepEqual(step.inputFields,Object.keys(row.inputSchema.properties??{}));assert.deepEqual(step.requiredFields,row.inputSchema.required??[]);}
   else {assert.equal(step.inputFields,undefined);assert.equal(step.schemaArgument,undefined);}
  }
 }
 // Returned navigation remains detached from shared recipe/registry metadata.
 const r=recipe('verification-outcome'),step=r.steps.find(s=>s.method==='browser.observeFormOutcome');step.inputFields.push('invented');step.invoke.mcp.action='invented';
 assert.ok(!recipe('verification-outcome').steps.find(s=>s.method===step.method).inputFields.includes('invented'));
 assert.equal(detail(step.method).invoke.mcp.action,'dev');
 assert.ok(!Object.hasOwn(fieldRecipes069['verification-outcome'].steps.find(s=>s.method===step.method),'inputFields'));
});

test('compact and expanded access inspection retain the registered options surface',async()=>{
 const row=detail('browser.inspectAccessSurface081');assert.equal(row.family,'diagnostics');assert.equal(row.surface,'dev');assert.equal(row.schemaArgument,'options');
 assert.equal(row.guide,'docs/SURFACES081.md');assert.equal(row.invoke.mcp.requestMethod,row.name);
 assert.deepEqual(row.inputSchema,developerRegistry[row.name].inputSchema);
 const validate=ajv.compile(row.inputSchema),c={leases:new Map([[7,{}]])},seen=[];
 c.inspectAccessSurface081=async(tabId,options)=>{seen.push({tabId,options});return {action:'none',applicationVerification:'not-checked'};};
 for(const options of [{mode:'compact',includeFrames:false,includeHeuristics:false},{mode:'full',includeFrames:true,includeHeuristics:true,maxFrames:3,maxNodes:800,maxCandidates:20,maxBytes:32768}]){
  assert.equal(validate(options),true,JSON.stringify(validate.errors));
  const output=await dispatchDeveloperFeature(c,7,{method:row.invoke.mcp.requestMethod,[row.schemaArgument]:options});
  assert.deepEqual(seen.at(-1),{tabId:7,options});assert.equal(output.action,'none');
 }
 assert.equal(validate({mode:'solver'}),false);assert.equal(validate({click:true}),false);
 assert.equal(recipe('access-surface').steps.filter(s=>s.method===row.id).length,2);
});

test('full originals preserve their real library/handle routes rather than invent developer wrappers',async()=>{
 const r=recipe('access-diagnostics-full');
 const diagnostics=r.steps.find(s=>s.method==='browser.readDiagnostics');
 assert.equal(diagnostics.via,'library');assert.equal(diagnostics.invoke.mcp,null);assert.equal(diagnostics.typed,false);
 assert.match(diagnostics.why,/mode:full/);
 const trace=r.steps.find(s=>s.method==='browser.readNetworkTrace');assert.equal(trace.via,'dev');assert.equal(trace.schemaArgument,'options');
 assert.deepEqual(trace.inputFields,['after','limit','acknowledgeCost']);assert.ok(Object.hasOwn(trace.invoke.request,'handle'));
 const validate=ajv.compile(detail(trace.method).inputSchema);assert.equal(validate({acknowledgeCost:true,after:0,limit:10}),true);assert.equal(validate({mode:'full',acknowledgeCost:true}),false);
 const h={kind:'network-trace',tabId:7,watch:{id:'original'}},options={acknowledgeCost:true,after:0,limit:10},c={leases:new Map([[7,{}]])};let observed;
 c.readNetworkTrace=async(handle,o)=>{observed={handle,o};return {entries:[],next:null};};
 await dispatchDeveloperFeature(c,7,{method:trace.invoke.mcp.requestMethod,handle:h,options});assert.deepEqual(observed,{handle:h,o:options});
 const manifest=describeCatalogue({full:true});
 for(const id of ['browser.openDiagnostics','browser.readDiagnostics','browser.closeDiagnostics','browser.openNetworkTrace','browser.readNetworkTrace','browser.closeNetworkTrace'])assert.ok(manifest.items.some(x=>x.id===id),id);
});

test('cancellation scopes use original job handles and global session cleanup honestly',async()=>{
 const r=recipe('cancel-owned-work'),cancel=r.steps.find(s=>s.method==='browser.cancelBrowserJob'),recovery=r.steps.find(s=>s.method==='browser.recoverySummary');
 assert.equal(cancel.typed,true);assert.equal(cancel.schemaArgument,'options');assert.deepEqual(cancel.inputFields,[]);assert.ok(cancel.invoke.mcp.requiredRequestFields.includes('handle'));assert.ok(Object.hasOwn(cancel.invoke.request,'handle'));assert.ok(cancel.invoke.mcp.requiredWrapperFields.includes('tabId'));
 assert.ok(!recovery.invoke.mcp.requiredWrapperFields.includes('tabId'));assert.match(recovery.invoke.cli,/^dev --request-file/);
 const h={id:'original',tabId:7},c={leases:new Map([[7,{}]])};let observed;
 c.cancelBrowserJob=async handle=>{observed=handle;return {cancelRequested:true,state:'running',effect:'unknown'};};
 const out=await dispatchDeveloperFeature(c,7,{method:cancel.invoke.mcp.requestMethod,handle:h});assert.deepEqual(observed,h);assert.equal(out.state,'running');assert.equal(out.effect,'unknown');
 assert.match(r.limits,/does not prove execution stopped/);assert.match(r.limits,/separate scopes/);assert.match(recipe('verification-outcome').limits,/server success/);
});
