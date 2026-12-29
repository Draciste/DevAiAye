import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {inspectBrowserArtifact} from '../tools/artifact-inspect059.mjs';

const temp=async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye-pages-'));
 t.after(()=>rm(dir,{force:true,recursive:true}));return dir;
};
const hash=data=>createHash('sha256').update(data).digest('hex');
import {doc} from './fixtures/labeled-pdf.mjs';

test('PDF continuation is file, physical page and reader specific, never viewer arithmetic',async t=>{
 const file=path.join(await temp(t),'číslo 104.pdf');
 const a=doc(['Other page','First|Second|Third|Fourth|Fifth']),b=doc(['First|Second|Third|Fourth|Fifth','Second page']);
 await writeFile(file,a);
 const reference={imageId:'snímek 四',viewerIndex:6,printedLabel:'ii'};
 const read=async opts=>(await inspectBrowserArtifact({path:file,kind:'pdf-text',page:2,maxItems:2,reference,...opts})).analysis;
 const all=await read({maxItems:100});
 assert.equal(all.state,'text-observed');
 let part=await read(),text='',items=0;
 const {continuation}=part;
 assert.equal(continuation.sha256,hash(a));
 for(let pass=0;pass<15;pass++){
  assert.deepEqual(part.citation,{...all.citation,firstItem:items});
  assert.equal(part.citation.physicalPage,2);
  assert.equal(part.citation.embeddedLabel,'21');
  assert.deepEqual(part.citation.caller,reference);
  text+=part.text??'';items+=part.items;
  if(part.state==='text-observed')break;
  assert.equal(part.continuation.item,items);
  part=await read({continuation:part.continuation});
 }
 assert.equal(text,all.text);assert.equal(items,all.items);assert.match(text,/Fifth/);
 await assert.rejects(read({page:1,continuation}),/original page/);
 assert.equal((await read({continuation:{...continuation,reader:'1.0.0'}})).reason,'reader-changed');
 assert.equal((await read({continuation:{...continuation,item:991}})).reason,'invalid-continuation');
 await assert.rejects(read({reference:{printedLabel:'a\nb'}}),/references/);
 await writeFile(file,b);
 await assert.rejects(read({continuation}),{code:'ARTIFACT_IDENTITY_MISMATCH'});
 assert.match((await read({maxItems:100})).text,/Second page/);
});

test('Raster signatures, response type, suffix, request and decoded pixels stay independent',async t=>{
 const file=path.join(await temp(t),'service.png');
 const sharp=createRequire(new URL('../runtime/package.json',import.meta.url))('sharp');
 const requestFacts={requestedType:'image/png',responseType:'image/jpeg',suffix:'png'};
 async function decode(data){
  await writeFile(file,data);
  return (await inspectBrowserArtifact({path:file,kind:'map-image',requestFacts,expectedSha256:hash(data),timeoutMs:10000})).analysis;
 }
 const jpeg=background=>sharp({create:{width:12,height:20,channels:3,background}}).jpeg().toBuffer();
 const data=await jpeg('red'),a=await decode(data);
 assert.equal(a.state,'pixels-decoded');
 assert.equal(a.response,'matches');assert.equal(a.suffix,'different');assert.equal(a.request,'different');
 assert.equal(a.width,12);assert.equal(a.height,20);assert.equal(a.interpretation,'unverified');
 assert.equal(a.rgbaSha256,hash(await sharp(data).ensureAlpha().raw().toBuffer()));
 assert.notEqual(a.rgbaSha256,(await decode(await jpeg('green'))).rgbaSha256);
 assert.equal((await decode(data.subarray(0,40))).state,'decode-failed-or-out-of-bounds');
 assert.equal((await decode(Buffer.from('<ServiceException>'))).state,'unsupported-signature');
 await assert.rejects(inspectBrowserArtifact({path:file,kind:'map-image',requestFacts:{...requestFacts,url:'https://example.org'}}));
});
import {projectOcr} from '../tools/local-image.mjs';
import {ensureModel,readModel,modelRevision} from '../tools/ocr-models.mjs';
import {mkdir} from 'node:fs/promises';
import {printOnlyPdf} from './fixtures/pdf-permissions.mjs';

test('Render exact PDF coordinates, require permission, preserve crop and bound image transport',async t=>{
 const dir=await temp(t),file=path.join(dir,'source.pdf');
 const a=doc(['CONTROL 704','ARCHIVE 981'],34);
 await writeFile(file,a);
 const region={x:50,y:50,width:800,height:240};
 const query={kind:'pdf-image',path:file,page:1,scale:2,region,includeImage:true};
 const inspect=async changes=>(await inspectBrowserArtifact({...query,...changes})).analysis;
 const first=await inspect({});
 assert.equal(first.state,'image-observed',JSON.stringify(first).slice(0,200));
 assert.equal(first.ocr,undefined);
 assert.equal(first.citation.physicalPage,1);
 assert.equal(first.handoff.source.sha256,hash(a));
 assert.deepEqual(first.handoff.region,region);
 const bytes=Buffer.from(first.pngBase64,'base64');
 assert.equal(hash(bytes),first.handoff.provenance.cropSha256);
 assert.deepEqual(first.dimensions,{width:1224,height:1584});
 const reduced=await inspect({maxOutputBytes:2200});
 assert.equal(reduced.imageOmitted,'maxOutputBytes');assert.equal(reduced.pngBase64,undefined);
 assert.notEqual((await inspect({page:2})).handoff.provenance.cropSha256,hash(bytes));
 assert.equal((await inspect({dimensions:{width:1,height:1}})).reason,'source-dimensions-changed');
 assert.equal((await inspect({region:{...region,x:1050}})).reason,'crop-out-of-bounds');
 await assert.rejects(inspect({region:{...region,x:0.1}}));
 await assert.rejects(inspect({languages:['eng','eng']}));
 await assert.rejects(inspect({languages:['fra']}));
 await writeFile(file,printOnlyPdf);
 const denied=await inspect({});
 assert.equal(denied.reason,'copy-permission-unavailable');assert.equal(denied.pngBase64,undefined);
 const image=path.join(dir,'one.png');
 await writeFile(image,bytes);
 const output=(await inspectBrowserArtifact({path:image,kind:'local-image',expectedSha256:hash(bytes),timeoutMs:10000})).analysis;
 assert.deepEqual(output.dimensions,{width:800,height:240});
});

test('OCR crop projection rejects invalid geometry and preserves uncertainty, counts and source offset',()=>{
 const r={x:55,y:75,width:640,height:360};
 const word={text:'45',confidence:97,bbox:{x0:10,y0:14,x1:56,y1:30}};
 const run=(words,confidence=99)=>projectOcr({confidence,blocks:[{paragraphs:[{lines:[{words}]}]}]},r,1);
 assert.equal(run([]).state,'no-text-observed');
 const x=run([word]);
 assert.deepEqual(x.words[0].sourceBox,{x:65,y:89,width:46,height:16});
 assert.equal(x.verified,false);assert.equal(x.state,'candidate');
 for(const row of [run([word],NaN),run([word],75),run([{...word,confidence:-1}]),
  run([{...word,bbox:{...word.bbox,y1:361}}]),run([word,word])])assert.equal(row.state,'uncertain');
 assert.equal(run([word,word]).truncated,true);
});
test('Wrong model, missing model and corrupt transport never trigger automatic download',async t=>{
 const dir=await temp(t),prev=process.env.DEVAIAYE_UPDATE_DIR;
 process.env.DEVAIAYE_UPDATE_DIR=dir;
 t.after(()=>{if(prev===undefined)delete process.env.DEVAIAYE_UPDATE_DIR;else process.env.DEVAIAYE_UPDATE_DIR=prev;});
 const location=path.join(dir,'ocr-'+modelRevision);
 await mkdir(location);
 let calls=0;
 const source=async()=>{calls++;return new Response('wrong data')};
 await assert.rejects(ensureModel('../ces',source));assert.equal(calls,0);
 await assert.rejects(ensureModel('ces',source),/Unverified/);assert.equal(calls,1);
 await writeFile(path.join(location,'ces.traineddata'),Buffer.alloc(3795684));
 await assert.rejects(ensureModel('ces',source),/verification/);assert.equal(calls,1);
 await assert.rejects(readModel('eng'));
 const file=path.join(dir,'source.pdf');
 await writeFile(file,doc(['CONTROL 704'],34));
 const {analysis}=await inspectBrowserArtifact({path:file,kind:'pdf-image',languages:['ces']});
 assert.ok(['local-model-missing-or-unverified','reader-unavailable'].includes(analysis.ocr.state));
 assert.equal(analysis.handoff.ocrPerformed,false);
});
test('Page extraction can start in a right column. Crops instead follow physical coordinates. An isolated separator survives continuation', async t=>{
 const p=path.join(await temp(t),'dva sloupce.pdf');
 const a={x:52,y:700,value:'LEFT 1'},b={x:335,y:700,value:'RIGHT 1'};
 const rows=[b,a,{...b,y:660,value:'RIGHT 2'},{...a,y:660,value:'LEFT 2'}];
 const pdf=doc([rows,[rows[1],rows[0],rows[3],rows[2]]],24);
 await writeFile(p,pdf);
 const read=async opts=>(await inspectBrowserArtifact({path:p,kind:'pdf-text',page:1,...opts})).analysis;
 const full=await read({maxItems:200});
 assert.equal(full.state,'text-observed');
 assert.match(full.representation,/extraction order/);
 assert.match(full.text,/RIGHT 1[\s\S]*LEFT 1[\s\S]*RIGHT 2[\s\S]*LEFT 2/);
 let combined='',cursor;
 for(let i=0;i<32;i++){
  const result=await read({maxItems:1,...(cursor?{continuation:cursor}:{})});
  combined+=result.text??'';
  if(!result.continuation)break;
  assert.equal(result.continuation.item,i+1);
  cursor=result.continuation;
 }
 assert.equal(combined,full.text);
 const crop=async(page,x)=> {
  const view=await read({page,kind:'pdf-image',scale:1,region:{x,y:50,width:200,height:110},includeImage:true});
  assert.equal(view.state,'image-observed');
  assert.equal(view.handoff.source.sha256,hash(pdf));
  const sharp=createRequire(new URL('../runtime/package.json',import.meta.url))('sharp');
  const bytes=await sharp(Buffer.from(view.pngBase64,'base64')).greyscale().raw().toBuffer();
  assert.ok(bytes.filter(px=>px<90).length>80);
  return hash(bytes);
 };
 const left=await crop(1,38),right=await crop(1,316);
 assert.notEqual(left,right);
 assert.equal(left,await crop(2,38));
 assert.equal(right,await crop(2,316));
 assert.notEqual(full.text,(await read({page:2,maxItems:200})).text);
});
