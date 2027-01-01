import assert from 'node:assert/strict';
import {test} from 'node:test';
import {lstat,mkdtemp,realpath,readFile,rm,writeFile,copyFile,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {nativeImageMatches,identifyOperatorPair,readOperatorPair} from '../tools/media-integrity.mjs';
import {mediaFileName,resolveMediaTool} from '../tools/media-toolchain.mjs';
import {createPairReceipt} from '../tools/qualify-media.mjs';
import {deriveMediaArtifact,inspectMediaArtifact} from '../tools/media-artifacts.mjs';

async function temp(t){
 const dir=await realpath(await mkdtemp(path.join(tmpdir(),'devaiaye-pair-')));
 const prior=process.env.DEVAIAYE_MEDIA_PAIR;
 t.after(async()=>{
  if(prior===undefined)delete process.env.DEVAIAYE_MEDIA_PAIR;
  else process.env.DEVAIAYE_MEDIA_PAIR=prior;
  await rm(dir,{recursive:true,force:true,maxRetries:3});
 });
 return dir;
}
const names=['ffmpeg','ffprobe'];
const changed={code:'MEDIA_PAIR_CHANGED',dispatch:'not-attempted',effectUnknown:false};
function fixture(os=process.platform,arch=process.arch){
 const b=Buffer.alloc(128),arm=arch==='arm64';
 if(os==='win32'){
  b.write('MZ');b.writeUInt32LE(64,60);b.write('PE',64);b.writeUInt16LE(arm?0xaa64:0x8664,68);
 }else if(os==='linux'){
  b.writeUInt32BE(0x7f454c46);b[4]=2;b[5]=1;b.writeUInt16LE(arm?183:62,18);
 }else{
  b.writeUInt32BE(0xcffaedfe);b.writeUInt32LE(arm?0x0100000c:0x01000007,4);
 }
 return b;
}

test('media image and platform evidence cannot be swapped',()=>{
 for(const os of ['win32','linux','darwin'])for(const arch of ['x64','arm64']){
  const b=fixture(os,arch);
  assert.equal(nativeImageMatches(b,os,arch),true);
  assert.equal(nativeImageMatches(b,os,arch==='arm64'?'x64':'arm64'),false);
  assert.equal(nativeImageMatches(b.subarray(0,20),os,arch),false);
  b[0]=42;
  assert.equal(nativeImageMatches(b,os,arch),false);
 }
 const fat=Buffer.alloc(128);
 fat.writeUInt32BE(0xcafebabe);fat.writeUInt32BE(2,4);
 fat.writeUInt32BE(0x01000007,8);fat.writeUInt32BE(0x0100000c,28);
 for(const arch of ['x64','arm64'])assert.equal(nativeImageMatches(fat,'darwin',arch),true);
 fat.writeUInt32BE(44,4);
 assert.equal(nativeImageMatches(fat,'darwin','x64'),false);
});

test('one changed byte on the same path or a false receipt cannot silently select another executable',async t=>{
 const dir=await temp(t),b=fixture(),paths={};
 for(const [i,name]of names.entries()){
  paths[name]=path.join(dir,mediaFileName(name));b[100]=i;
  await writeFile(paths[name],b,{mode:0o700});
 }
 const tools=await identifyOperatorPair(paths,'operator');
 await assert.rejects(identifyOperatorPair(paths,'winget'),changed);
 await assert.rejects(identifyOperatorPair({...paths,ffmpeg:paths.ffprobe},'operator'),changed);
 b[101]++;
 await writeFile(paths.ffprobe,b);
 await assert.rejects(identifyOperatorPair(paths,'operator',{tools}),changed);
 b[101]--;b[100]=0;
 await writeFile(paths.ffprobe,b);
 await assert.rejects(identifyOperatorPair(paths,'operator'),changed);
 const receipt=path.join(dir,'pair.json');
 process.env.DEVAIAYE_MEDIA_PAIR=receipt;
 for(const v of [{},null,{paths,tools,tests:{pcmRoundTrip:true}}]){
  await writeFile(receipt,JSON.stringify(v));
  for(const name of names)await assert.rejects(resolveMediaTool(null,name),changed);
 }
});

test('native pair qualifies through fd, exact PCM and both hashes. Absent encoders block staging',async t=>{
 const dir=await temp(t),paths={};
 process.env.DEVAIAYE_MEDIA_PAIR='managed';
 for(const name of names){
  const given=process.env['DEVAIAYE_TEST_'+name.toUpperCase()];
  try{
   paths[name]=await realpath(await resolveMediaTool(given,name));
  }catch(e){
   if(given||process.env.DEVAIAYE_TEST_REQUIRE_MEDIA==='1'||e.code!=='MEDIA_TOOL_UNAVAILABLE')throw e;
   t.skip('Run npm run setup to install the media toolchain');
   return;
  }
 }
 if(names.some(k=>path.basename(paths[k])!==mediaFileName(k))||path.dirname(paths.ffmpeg)!==path.dirname(paths.ffprobe)){
  for(const name of names){
   const dest=path.join(dir,mediaFileName(name));
   await copyFile(paths[name],dest);
   await chmod(dest,0o700);
   paths[name]=dest;
  }
 }
 const receipt=path.join(dir,'pair.json');
 const result=await createPairReceipt(paths,'operator',receipt);
 assert.equal(result.tests.samples,4800);
 assert.equal(result.tests.pcmRoundTrip,true);
 assert.equal((await readOperatorPair(receipt)).build,result.build);
 process.env.DEVAIAYE_MEDIA_PAIR=receipt;
 for(const name of names)assert.equal(await resolveMediaTool(null,name),paths[name]);
 const file=path.join(dir,'nahrávka.wav'),output=path.join(dir,'nové.mka');
 const wave=Buffer.alloc(1644);
 wave.write('RIFF');wave.writeUInt32LE(1636,4);wave.write('WAVEfmt ',8);
 wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
 wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);
 wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(1600,40);
 await writeFile(file,wave);
 const probe=await inspectMediaArtifact({file,decode:true,acknowledgeCost:true});
 assert.equal(probe.decode.state,'selected-decode-complete');
 assert.equal(probe.structure.configuration.selection.ffmpegSHA256,result.tools.ffmpeg.sha256);
 const options={file,output,streamIndices:[0],acknowledgeTransform:true};
 await assert.rejects(deriveMediaArtifact({...options,mode:'transcode',videoCodec:'ffv1_missing',audioCodec:'aac_missing'}),
  {code:'MEDIA_FEATURE_UNAVAILABLE',dispatch:'not-attempted',effect:'receipt-only'});
 const failed=JSON.parse(await readFile(output+'.derivative.json','utf8'));
 assert.equal(failed.outputState,'absent');
 assert.deepEqual(failed.missing,[{type:'video-encoder',name:'ffv1_missing'},{type:'audio-encoder',name:'aac_missing'}]);
 await assert.rejects(lstat(output),{code:'ENOENT'});
 const success=await deriveMediaArtifact({...options,output:output+'.wav'});
 assert.equal(success.configuration.features.muxer,'wav');
 assert.equal(success.configuration.selection.owner,'operator');
 for(const change of [r=>r.tools.ffmpeg.sha256='f'.repeat(64),r=>r.tests.samples--,r=>r.licenses.ffprobe=null,
  r=>r.build+='-wrong',r=>r.tools.ffprobe.target+='!',r=>r.tests.sampleSHA256='0'.repeat(64)]){
  const bad=structuredClone(result);
  change(bad);
  await writeFile(receipt,JSON.stringify(bad));
  await assert.rejects(inspectMediaArtifact({file}),changed);
 }
 process.env.DEVAIAYE_MEDIA_PAIR='managed';
 if(!process.env.DEVAIAYE_TEST_FFPROBE)assert.ok(await resolveMediaTool(null,'ffprobe'));
});

test('Archive preflight reads the actual platform sample. Missing tar and an extractor returning the wrong bytes fail',async t=>{
 const dir=await temp(t);
 const {checkMediaArchives,extractMediaArchive}=await import('../tools/media-archive.mjs');
 const {mediaBuild}=await import('../tools/media-toolchain.mjs');
 const {readdir,mkdir}=await import('node:fs/promises');
 const tar=process.platform==='win32'?path.join(process.env.SystemRoot??'C:\\Windows','System32','tar.exe'):'tar';
 const format=process.platform==='linux'?'tar.xz':'zip';
 assert.deepEqual(await checkMediaArchives(tar,dir,mediaBuild.archives),[format]);
 const nested=await mkdtemp(path.join(dir,'Přenos 料金 🌸 '));
 try {
  assert.deepEqual(await checkMediaArchives(tar,nested,mediaBuild.archives),[format]);
  // Reject a caller mixing staging roots rather than selecting a local namesake.
  const source=path.join(dir,'sample.'+format);
  await assert.rejects(extractMediaArchive(tar,source,nested,['probe/data.txt']),{code:'MEDIA_ARCHIVE_LOCATION'});
  assert.deepEqual(await readdir(nested),[]);
 }finally{await rm(nested,{recursive:true,force:true});}
 const failure={code:'MEDIA_ARCHIVE_UNAVAILABLE',format};
 await assert.rejects(checkMediaArchives(path.join(dir,'missing-tar'),dir,mediaBuild.archives),failure);
 await assert.rejects(checkMediaArchives(tar,dir,mediaBuild.archives,async(_,file,folder)=>{
  await mkdir(path.join(folder,'probe'));
  await writeFile(path.join(folder,'probe','data.txt'),'devaiaye archive format probe\n');
 }),failure);
 await assert.rejects(checkMediaArchives(tar,dir,[{url:'https://example.test/x.zip.bak'}]),/Unsupported/);
 assert.deepEqual(await readdir(dir),[]);
});

test('Both Riedl banners keep the entire release token through receipt parsing. Changed builds and other URLs fail',async t=>{
 const dir=await temp(t),b=fixture(),paths={};
 for(const [i,name]of names.entries()){
  paths[name]=path.join(dir,mediaFileName(name));b[100]=i;
  await writeFile(paths[name],b,{mode:0o700});
 }
 const tools=await identifyOperatorPair(paths,'operator');
 const receipt=path.join(dir,'probe.json');
 const build='9.1-https://www.martin-riedl.de';
 const metadata={kind:'devaiaye-media-qualification',schema:1,platform:process.platform+'-'+process.arch,
   owner:'operator',build,paths,tools,checkedAt:'2026-12-29T00:00:00.000Z',
   licenses:Object.fromEntries(names.map(name=>[name,{family:'GPL',outputSha256:'0'.repeat(64)}])),
   tests:{protocol:'fd',decode:true,pcmRoundTrip:true,samples:4800,sampleSHA256:'6162d4ef8cec9e36ef5baae8c2cd88080c0a212cb58a3e7470f620511a95e573'}};
 // File-format check only. The native test above actually executes and compares the tools.
 await writeFile(receipt,JSON.stringify(metadata));
 assert.equal((await readOperatorPair(receipt)).build,build);
 const {parseMediaBuild}=await import('../tools/media-integrity.mjs');
 const first=parseMediaBuild('ffmpeg','ffmpeg version 9.1-https://www.martin-riedl.de Copyright (c) 2000-2026 the FFmpeg developers');
 assert.equal(first,build);
 assert.equal(parseMediaBuild('ffprobe','ffprobe version 9.1-https://www.martin-riedl.de Copyright (c) 2007-2026 the FFmpeg developers',first),build);
 for(const wrong of ['9.2-https://www.martin-riedl.de','9.1','9.1-essentials_build-www.gyan.dev']){
  assert.equal(parseMediaBuild('ffprobe','ffprobe version '+wrong),wrong);
  assert.throws(()=>parseMediaBuild('ffprobe','ffprobe version '+wrong,first),{code:'MEDIA_BUILD_MISMATCH'});
 }
 for(const v of ['https://www.martin-riedl.de',build+'/',build+'.example',build+'?x',build+'#a','9.1-https://user@www.martin-riedl.de',
   '9.1-http://www.martin-riedl.de','9.1-https://vendor.invalid','../9.1','0'.repeat(141),'']){
  await writeFile(receipt,JSON.stringify({...metadata,build:v}));
  await assert.rejects(readOperatorPair(receipt),changed);
  assert.throws(()=>parseMediaBuild('ffmpeg','ffmpeg version '+v),{code:'MEDIA_BUILD_UNKNOWN'});
 }
 for(const line of ['ffmpeg version 9.1','ffprobe release 9.1','ffprobe version','ffprobe version 9.1\nffprobe version 9.2',null])
  assert.throws(()=>parseMediaBuild('ffprobe',line),{code:'MEDIA_BUILD_UNKNOWN'});
});
