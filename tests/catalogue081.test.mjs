import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {describeCatalogue,catalogueInputSchema} from '../tools/function-catalogue.mjs';
import {developerRegistry,dispatchDeveloperFeature} from '../tools/developer-features.mjs';
import {fieldRecipes069} from '../tools/field-recipes069.mjs';

const recipeIds=['access-surface','verification-outcome','access-diagnostics-full','cancel-owned-work'];
const detail=id=>describeCatalogue({id}).item;
const recipe=id=>describeCatalogue({recipe:id});
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const Ajv=req('ajv'),ajv=new Ajv({strict:false});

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
  const r=recipe(id);assert.equal(r.guide,'CATALOGUE081.md');assert.ok(existsSync(new URL('../'+r.guide,import.meta.url)));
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
 assert.equal(row.guide,'SURFACES081.md');assert.equal(row.invoke.mcp.requestMethod,row.name);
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
