import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,access} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {auditConformance073,saveEvidenceHandoff073,loadEvidenceHandoff073} from '../tools/opencli-workflows073.mjs';
test('exact conformance detects projection/ignored option while preserving legitimate false and zero',async()=>{
 const r=await auditConformance073({includeRegistry:false,samples:[{id:'projection',actual:{zero:0,flag:false},expectations:[{path:['zero'],equals:0},{path:['flag'],equals:false},{path:['commandObservation'],required:true}],passedOptions:['output'],consumedOptions:[]}]});
 assert.deepEqual(r.findings.map(x=>x.rule),['missing-projected-field','option-not-consumed']);assert.equal(r.matchedSuppliedContracts,false);
 const h=await auditConformance073({includeRegistry:false,sources:[{name:'snippet',text:'const legitimate = Math.min(2, n); const x = count || 0;'}]});assert.ok(h.findings.length===2&&h.findings.every(x=>x.certainty==='review-needed'));assert.equal(h.heuristics.mayBeInaccurate,true);
});
test('conformance rejects accessors/unknown options without invocation',async()=>{let calls=0;await assert.rejects(auditConformance073({get samples(){calls++;return [];}}));assert.equal(calls,0);await assert.rejects(auditConformance073({includRegistry:true}));});
test('retained handoff survives restart with exact identity, values, scope and quality',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'devaiaye-handoff073-'));
 try{const value={items:[{id:'001',count:0,flag:false,label:'Příliš žluťoučký 漢字'}]},identity={account:'example-account',document:'original-document'},quality={kind:'observed',method:'fixture capture',scope:'supplied document rows',limits:['Not independent server truth']};
 const saved=await saveEvidenceHandoff073({directory:dir,id:'first',source:'fixture',identity,value,quality,capturedAtUTC:'2026-11-15T10:00:00.000Z'});
 const got=await loadEvidenceHandoff073({path:saved.path,expectedIdentity:identity,expectedSource:'fixture',nowUTC:'2026-11-15T10:00:01.000Z',includeValue:true});assert.deepEqual(got.value,value);assert.deepEqual(got.quality,quality);assert.equal(got.coverage.browserCurrentState,'not-observed');
 await assert.rejects(saveEvidenceHandoff073({directory:dir,id:'first',source:'fixture',identity,value:{changed:true},quality}),{code:'EEXIST'});
 await assert.rejects(loadEvidenceHandoff073({path:saved.path,expectedIdentity:{account:'different'},expectedSource:'fixture',nowUTC:'2026-11-15T10:00:01.000Z'}),{code:'HANDOFF073_MISMATCH'});
 await assert.rejects(loadEvidenceHandoff073({path:saved.path,expectedIdentity:identity,expectedSource:'fixture',nowUTC:'2026-11-15T09:00:00.000Z'}),/future/);
 const selected=await loadEvidenceHandoff073({path:saved.path,expectedIdentity:identity,expectedSource:'fixture',nowUTC:'2026-11-15T10:00:01.000Z',query:{path:['items'],fields:['id','count']}});assert.equal(Object.hasOwn(selected,'value'),false);assert.equal(selected.selection.rows[0].value.id,'001');
 await writeFile(saved.path,'[]');await assert.rejects(loadEvidenceHandoff073({path:saved.path,expectedIdentity:identity,expectedSource:'fixture',nowUTC:'2026-11-15T10:00:01.000Z'}),/integrity/);
 }finally{assert.ok(path.resolve(dir).startsWith(path.resolve(os.tmpdir())+path.sep));await rm(dir,{recursive:true,force:true});}
});
test('estimated handoff must disclose method/scope/uncertainty before any filesystem output',async()=>{
 const base=await mkdtemp(path.join(os.tmpdir(),'devaiaye-handoffinvalid073-')),dir=path.join(base,'not-created');
 try{const req={directory:dir,id:'estimate',source:'fixture',identity:{document:'d'},value:3,quality:{kind:'estimated',method:'small-sample extrapolation',scope:'sample only',limits:['Small sample']}};
 await assert.rejects(saveEvidenceHandoff073(req),{code:'HANDOFF073_INVALID'});await assert.rejects(access(dir),{code:'ENOENT'});
 await assert.rejects(saveEvidenceHandoff073({...req,quality:{...req.quality,uncertainty:'Unknown'},value:{x:undefined}}));await assert.rejects(access(dir),{code:'ENOENT'});
 const saved=await saveEvidenceHandoff073({...req,quality:{...req.quality,uncertainty:'May be inaccurate; no measured error bound'}});assert.equal(saved.quality.kind,'estimated');
 await assert.rejects(saveEvidenceHandoff073({...req,id:'bad-date',capturedAtUTC:'2026-02-30T00:00:00.000Z',quality:{...req.quality,uncertainty:'Unknown'}}),/timestamp/);
 }finally{assert.ok(path.resolve(base).startsWith(path.resolve(os.tmpdir())+path.sep));await rm(base,{recursive:true,force:true});}
});
