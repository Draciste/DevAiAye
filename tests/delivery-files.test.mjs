import {inspectPdfPage} from '../tools/pdf-text.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {inspectBrowserArtifact} from '../tools/artifact-inspect059.mjs';
import {exportEvidenceBundle,verifyEvidenceBundle,queryEvidenceBundle} from '../tools/media-expansion062.mjs';

async function temp(t){
 const dir=await mkdtemp(join(tmpdir(),'d-audit-'));
 t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
 return dir;
}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
// Generated ASCII content, no external PDF download.
function synthetic(n) {
  const ops=Array.from({length:n},(_,i)=>'BT /F1 8 Tf '+(25+130*Math.floor(i/75))+' '+(777-10*(i%75))+' Td (Test-'+i+') Tj ET\n').join('');
  let doc='%PDF-1.6\n', objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 5 0 R /Resources << /Font << /F1 4 0 R >> >> >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+ops.length+' >>\nstream\n'+ops+'endstream'],offsets=[];
  for(const [i,s] of objects.entries()){offsets.push(doc.length);doc+=(i+1)+' 0 obj\n'+s+'\nendobj\n';}
  const xref=doc.length;
  doc+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(n=>(''+n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
  return Buffer.from(doc,'ascii');
}
test('PDF item limits cancel cleanly and every resumed fragment reconstructs the original page',{timeout:120000},async t=>{
 const dir=await temp(t);
 for(const [count,maxItems] of [[4,1],[130,31]]){
  const pdf=synthetic(count),path=join(dir,count+'.pdf'),expectedSha256=digest(pdf);
  await writeFile(path,pdf);
  const read=async extras=>(await inspectBrowserArtifact({kind:'pdf-text',path,expectedSha256,page:1,timeoutMs:25000,...extras})).analysis;
  const full=await read({maxItems:1000});
  assert.equal(full.state,'text-observed');assert.equal(full.items,count);
  assert.deepEqual(full.text.trim().split(/\s+/),Array.from({length:count},(_,i)=>'Test-'+i));
  let text='',items=0,continuation;
  do{
   const r=await read({maxItems,...(continuation?{continuation}:{})});
   assert.equal(r.items,Math.min(maxItems,count-items));
   items+=r.items;text+=r.text;
   assert.equal(r.state,items<count?'partial':'text-observed');
   continuation=r.continuation;
   if(items<count){
    assert.equal(continuation.item,items);
    assert.equal(continuation.sha256,expectedSha256);
    assert.equal(continuation.page,1);
   }
  }while(continuation);
  assert.equal(items,full.items);assert.equal(text,full.text);
 }
});

test('portable bundles retain case-sensitive ids and bytes across collisions and pre-existing targets',async t=>{
 const dir=await temp(t);
 const inputs=['Příliš žluťoučký kůň','L’œuvre · 測試','текст'];
 const files=await Promise.all(inputs.map(async (value,i)=>{
  const path=join(dir,'část'+i+'.txt');await writeFile(path,value);return path;
 }));
 for(const [k,ids]of [['normal',['Note','more','N0TE']],['mixed',['Note','note','NOTE']],['reserved',['NUL','AUX','COM1']]]){
  const directory=join(dir,k),artifacts=ids.map((id,i)=>({id,kind:'text',path:files[i]}));
  const result=await exportEvidenceBundle({directory,artifacts,relations:[{from:ids[1],to:ids[2],kind:'next'}]});
  assert.equal(result.publication.state,'published');
  assert.equal(result.publication.cleanup,'done');
  const manifest=JSON.parse(await readFile(join(directory,'manifest.json')));
  assert.equal(manifest.version,k==='normal'?1:2);
  assert.equal(new Set(manifest.artifacts.map(a=>a.file.toLowerCase())).size,3);
  assert.deepEqual(manifest.artifacts.map(a=>a.id),ids);
  for(const [i,item]of manifest.artifacts.entries()){
   assert.equal(await readFile(join(directory,item.file),'utf8'),inputs[i]);
   assert.equal(item.sha256,digest(inputs[i]));
  }
  assert.deepEqual((await verifyEvidenceBundle({directory})).items.map(x=>x.state),Array(3).fill('matched'));
  assert.deepEqual((await queryEvidenceBundle({directory,query:'測試'})).hits.map(x=>x.id),[ids[1]]);
  await assert.rejects(exportEvidenceBundle({directory,artifacts}),e=>e.code==='EEXIST'&&e.publication.state==='not-published');
  assert.deepEqual(JSON.parse(await readFile(join(directory,'manifest.json'))),manifest);
  if(k==='mixed'){
   manifest.artifacts[1].file=manifest.artifacts[0].file;
   await writeFile(join(directory,'manifest.json'),JSON.stringify(manifest));
   await assert.rejects(verifyEvidenceBundle({directory}),/Invalid artifact path/);
  }
 }
 const directory=join(dir,'same'),one={id:'one',kind:'text',path:files[0]};
 await assert.rejects(exportEvidenceBundle({directory,artifacts:[one,one]}),/Invalid artifact identity/);
 await assert.rejects(readdir(directory),{code:'ENOENT'});
 await mkdir(directory);await writeFile(join(directory,'only'),'survive');
 await assert.rejects(exportEvidenceBundle({directory,artifacts:[one]}),{code:'EEXIST'});
 assert.equal(await readFile(join(directory,'only'),'utf8'),'survive');
 assert.equal((await readdir(dir)).some(s=>s.startsWith('.devaiaye-export-')),false);
});

// The outer worker can finish before a rejected cancellation reaches the
// producer. Exercise the reader itself with generated bytes and observe the
// actual cancellation, including its settlement before the lock is released.
test('PDF text limits cancel the producer cleanly before releasing the reader',async t=>{
 const pdf=synthetic(130),fileHash=digest(pdf);
 const proto=ReadableStreamDefaultReader.prototype,cancel=proto.cancel,release=proto.releaseLock;
 const events=[];
 t.mock.method(proto,'cancel',async function(...args){
  events.push([this,'request',args[0] instanceof Error]);
  const result=await Reflect.apply(cancel,this,args);
  events.push([this,'cancelled']);
  return result;
 });
 t.mock.method(proto,'releaseLock',function(...args){
  const result=Reflect.apply(release,this,args);
  events.push([this,'released']);
  return result;
 });
 for(const [maxItems,maxOutputBytes,limit] of [[1,131072,'maxItems'],[1000,320,'maxOutputBytes'],[1000,131072,null]]){
  events.length=0;
  const x=await inspectPdfPage(pdf,{kind:'pdf-text',fileHash,page:1,maxItems,maxOutputBytes});
  assert.equal(x.state,limit?'partial':'text-observed');
  assert.equal(x.limit??null,limit);
  if(!limit)assert.equal(x.items,130);
  assert.deepEqual(events.map(([, ...event])=>event),limit?[['request',true],['cancelled'],['released']]:[['released']]);
  assert.ok(events.every(([reader])=>reader===events[0][0]));
 }
});
