import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describeCatalogue,catalogueInputSchema} from '../tools/function-catalogue.mjs';
import {developerRegistry,dispatchDeveloperFeature} from '../tools/developer-features.mjs';
import {fieldRecipes069} from '../tools/field-recipes069.mjs';
import {describeParityContract} from '../tools/parity-contract.mjs';
import {responseMethods} from '../tools/browser-response.mjs';

const recipeIds=['access-surface','verification-outcome','access-diagnostics-full','cancel-owned-work'];
const detail=id=>describeCatalogue({id}).item;
const recipe=id=>describeCatalogue({recipe:id});
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=req('ajv'),ajv=new Ajv({strict:false});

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
 assert.equal(cancel.typed,false);assert.ok(Object.hasOwn(cancel.invoke.request,'handle'));assert.ok(cancel.invoke.mcp.requiredWrapperFields.includes('tabId'));
 assert.ok(!recovery.invoke.mcp.requiredWrapperFields.includes('tabId'));assert.match(recovery.invoke.cli,/^dev --request-file/);
 const h={id:'original',tabId:7},c={leases:new Map([[7,{}]])};let observed;
 c.cancelBrowserJob=async handle=>{observed=handle;return {cancelRequested:true,state:'running',effect:'unknown'};};
 const out=await dispatchDeveloperFeature(c,7,{method:cancel.invoke.mcp.requestMethod,handle:h});assert.deepEqual(observed,h);assert.equal(out.state,'running');assert.equal(out.effect,'unknown');
 assert.match(r.limits,/does not prove execution stopped/);assert.match(r.limits,/separate scopes/);assert.match(recipe('verification-outcome').limits,/server success/);
});
