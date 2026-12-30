import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {inspectBrowserArtifact as inspect} from '../tools/artifact-inspect059.mjs';
import {inspectOaiPmh} from '../tools/oai-pmh-evidence.mjs';
async function temp(t){
 const dir=await mkdtemp(join(tmpdir(),'d-arch-'));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 return dir;
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const ns='http://www.openarchives.org/OAI/2.0/',dc=ns+'oai_dc/';
const xml=(verb,attrs,content,base='https://example.test/a')=>'<OAI-PMH xmlns="'+ns+'"><responseDate>2026-03-01T10:00:00Z</responseDate><request verb="'+verb+'" '+attrs+'>'+base+'</request><'+verb+'>'+content+'</'+verb+'></OAI-PMH>';
const record=(value='One',space=dc,when='2026-03-01')=>'<record><header><identifier>id:1</identifier><datestamp>'+when+'</datestamp></header><metadata><dc xmlns="'+space+'"><title>'+value+'</title></dc></metadata></record>';

test('A15 same labels, changed namespace, revision, datestamp and continuation scope at the record consumer',()=>{
 for(const verb of ['ListRecords','GetRecord']){
  const read=r=>inspectOaiPmh(xml(verb,(verb==='GetRecord'?'identifier="id:1" ':'')+'metadataPrefix="oai_dc"',r));
  assert.equal(read(record()).recordEvidence.usableActive,1);
  for(const payload of [record('One','urn:other'),record().replace('<dc ','<x ').replace('</dc>','</x>'),record('One',dc,'2026-03-01T10:00:01Z')]){
   const r=read(payload);
   assert.equal(r.selection.envelopeCandidates,1);
   assert.equal(r.recordEvidence.usableActive,0);
  }
  assert.equal(read(record().replace('<metadata>','<metadata>extra')).recordEvidence.usableActive,0);
 }
 const read=body=>inspectOaiPmh(xml('ListRecords','metadataPrefix="oai_dc"',body));
 const moved=read(record()+record('Dvě'));
 assert.equal(moved.recordEvidence.conflictingIds,1);
 assert.equal(moved.selection.conflictingMetadata,1);
 assert.equal(moved.recordEvidence.usableActive,0);
 assert.equal(read(record()+record()).recordEvidence.usableActive,1);
 const resumed=inspectOaiPmh(xml('ListRecords','resumptionToken="private-token"',record()));
 assert.equal(resumed.selection.format.state,'continuation-scope-unverified');
 assert.equal(resumed.recordEvidence.usableActive,0);
 assert.doesNotMatch(JSON.stringify(resumed),/private-token/);
});

test('A15 pinned format evidence must bind to the same endpoint, item and prefix through the worker',async t=>{
 const dir=await temp(t),path=join(dir,'record.xml'),list=join(dir,'list.xml');
 const data=xml('GetRecord','identifier="id:1" metadataPrefix="item"',record('Údaj','urn:format'));
 const fmt='<metadataFormat><metadataPrefix>item</metadataPrefix><schema>https://example.test/f.xsd</schema><metadataNamespace>urn:format</metadataNamespace></metadataFormat>';
 const formats=xml('ListMetadataFormats','',fmt);
 await writeFile(path,data);
 const run=async(body,hash)=>{
  if(body)await writeFile(list,body);
  const x=await inspect({kind:'oai-pmh',path,expectedSha256:digest(data),...body?{formatList:{path:list,sha256:hash??digest(body)}}:{}});
  return x.analysis;
 };
 for(const [doc,state] of [[undefined,'list-required'],[formats,'list-bound'],[formats.replace('urn:format','urn:other'),'list-bound'],
  [formats.replace('example.test/a','example.test/b'),'endpoint-mismatch'],[formats.replace(fmt,fmt+fmt),'list-ambiguous'],
  [xml('ListMetadataFormats','identifier="id:2"',fmt),'item-scope-mismatch'],[formats.replace('item','other'),'not-listed']]){
  const r=await run(doc);
  assert.equal(r.selection.format.state,state);
  assert.equal(r.recordEvidence.usableActive,doc===formats?1:0);
 }
 await assert.rejects(run(formats+' ',digest(formats)),{code:'ARTIFACT_IDENTITY_MISMATCH'});
 await assert.rejects(inspect({kind:'fingerprint',path,formatList:{path:list,sha256:digest(formats)}}));
});

test('D63 HTML with a successful status is not a PDF, and lookup uses only a public parent reference',async t=>{
 const path=join(await temp(t),'5.pdf');
 const a={expected:'pdf',parent:'https://example.test',record:'Ř 519/2026',document:'5.pdf',status:200};
 const read=async(bytes,change={})=>{
  await writeFile(path,bytes);
  const r=await inspect({path,kind:'fingerprint',attachment:{...a,...change},expectedSha256:digest(bytes)});
  assert.equal(r.source.bytes,Buffer.byteLength(bytes));
  return r.analysis.attachment;
 };
 for(const bytes of ['\uFEFF <!-- cached --><!doctype HTML><html>secret-token',Buffer.from('\uFEFF<html>secret-token','utf16le')]){
  const x=await read(bytes);
  assert.equal(x.state,'unexpected-type');
  assert.equal(x.observed,'html');
  assert.equal(x.reportedStatus,200);
  assert.equal(x.expiry,'unverified');
  assert.equal(x.lookup.record,a.record);
  assert.doesNotMatch(JSON.stringify(x),/secret-token/);
 }
 assert.equal((await read('%PDF-1.6\n'+'.'.repeat(65520)+'\n%%EOF\n')).state,'type-hint-matches');
 assert.equal((await read('%PDF-1.6\nfragment')).state,'end-marker-not-observed');
 for(const change of [{parent:'https://example.test/?session=private'},{parent:'https://name@example.test'},{document:'5.pdf?id=token'},{status:null}])
  await assert.rejects(read('x',change));
});
