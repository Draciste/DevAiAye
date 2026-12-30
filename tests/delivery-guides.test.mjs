import assert from 'node:assert/strict';
import test from 'node:test';
import { readGuide } from '../tools/guide-resources.mjs';
import { describeCatalogue } from '../tools/function-catalogue.mjs';
import { describeParityContract } from '../tools/parity-contract.mjs';

// Resolve what the agent receives from the method ID, including any section
// boundary. A keyword elsewhere in the guide pack cannot satisfy this check.
async function checkGuide(id,keys,fields=[]) {
 const {item}=describeCatalogue({id,minimal:true});
 assert.equal(item.id,id);
 const r=await readGuide({id});
 assert.equal(r.guide,item.guide);
 assert.equal(r.requestedId,id);
 const missing=keys.filter(k=>!r.text.includes(k));
 assert.deepEqual(missing,[],id+' missing guide terms: '+missing.join(', '));
 if(fields.length){
  const schema=describeParityContract(id).inputSchema;
  for(const key of fields)assert.ok(Object.hasOwn(schema.properties,key),id+' option '+key);
 }
 return r.text;
}

test('B03 the drag guide and contract expose a full ordered witness',async()=>{
 const id='browser.pointerGesture';
 await checkGuide(id,['orderCheck','before','after','pointerProgress'],['orderCheck']);
 const check=describeParityContract(id).inputSchema.properties.orderCheck;
 assert.equal(check.additionalProperties,false);
 assert.deepEqual(new Set(check.required),new Set(['selector','before','after']));
 for(const k of ['before','after']){
  const list=check.properties[k];
  assert.equal(list.minItems,2);assert.equal(list.maxItems,32);
  assert.equal(list.uniqueItems,true);
 }
});

test('A06 the close and verification guides distinguish provider and native state',async()=>{
 for(const method of ['closeOwned','verifyOwnedTabClosure070'])
  await checkGuide('browser.'+method,['closureDecision','nativeClosed','requiresReview']);
});

test('A07 A14 B04 the method guides identify the actual result and scope control',async()=>{
 await checkGuide('browser.captureParityVisual',['maskPolicy','require-covered','maskCheck'],['maskPolicy']);
 await checkGuide('browser.fillForm',['finalVerification','finalRead','require-match'],['finalVerification']);
 await checkGuide('browser.controlCandidates',['includeOpenShadow','selectorPath','maxRows'],['includeOpenShadow','maxRows']);
});

test('B02 the responsive and media method guides separate completion from the requested outcome',async()=>{
 await checkGuide('browser.testResponsive',['assessment.landmarks','measuredAll']);
 await checkGuide('browser.mediaInfo',['assessment.source','source-not-supported']);
});

test('A05 A15 D63 the local artifact guide covers continuation, archive evidence and attachment identity',async()=>{
 await checkGuide('local.inspectBrowserArtifact',['continuation','oai-pmh','attachment','unexpected-type']);
});
