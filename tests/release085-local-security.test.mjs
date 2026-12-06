import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import childProcess,{execFile} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {lstat,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import http from 'node:http';
import dns from 'node:dns';
import {syncBuiltinESMExports} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {promisify} from 'node:util';
import {classifyAssetAddress} from '../tools/asset-network-policy.mjs';
import {openNodeAsset} from '../tools/asset-transfer.mjs';
import {deriveMediaArtifact,inspectMediaArtifact,inspectMP4Boxes} from '../tools/media-artifacts.mjs';
import {resolveMediaTool} from '../tools/media-toolchain.mjs';
import {validateExtracted} from '../tools/parity-artifacts.mjs';
import {validateExtractedRecords062,validatePageToolArgs062} from '../tools/schema-validation062.mjs';

const destinationRejected={code:'ASSET_DESTINATION_OUT_OF_SCOPE',destinationDispatch:'not-attempted'};

test('asset address policy distinguishes public unicast, loopback and special-use ranges',()=>{
 for(const address of ['8.8.8.8','2606:4700::1111'])assert.equal(classifyAssetAddress(address),'public',address);
 for(const address of ['127.0.0.1','::1','0:0:0:0:0:0:0:1'])assert.equal(classifyAssetAddress(address),'loopback',address);
 for(const address of [
  '0.0.0.0','10.2.3.4','100.64.0.1','168.63.129.16','169.254.1.1','172.16.1.1',
  '192.168.1.1','198.18.0.1','198.51.100.1','224.0.0.1','240.0.0.1',
  '::','::ffff:127.0.0.1','::ffff:8.8.8.8','64:ff9b::1','2001::1',
  '2001:db8::1','2002::1','3fff::1','fc00::1','fe80::1%3','ff02::1'
 ])assert.equal(classifyAssetAddress(address),'special-use',address);
});

test('each Node asset hop uses a fresh socket and the checked DNS answers with the URL host intact',async t=>{
 const dnsAnswers=[
  [{address:'8.8.8.8',family:4},{address:'2606:4700::1111',family:6}],
  [{address:'8.8.8.8',family:4},{address:'::1',family:6}]
 ];
 const lookups=[],socketPlans=[],connections=[],dispatches=[];
 const lookup=t.mock.method(dns,'lookup',(hostname,options,callback)=>{
  lookups.push({hostname,options});
  setImmediate(()=>callback(null,dnsAnswers.shift()));
 });
 syncBuiltinESMExports();
 t.after(()=>{lookup.mock.restore();syncBuiltinESMExports();});
 t.mock.method(http,'get',(url,options,onResponse)=>{
  socketPlans.push({host:url.hostname,path:url.pathname,agent:options.agent});
  const request=new EventEmitter();
  request.setTimeout=()=>{};
  request.destroy=error=>request.emit('error',error);
  options.lookup(url.hostname,{all:true},(error,records)=>{
   if(error)return request.emit('error',error);
   connections.push(records);
   const response=new EventEmitter();
   response.statusCode=302;
   response.headers={location:'/next'};
   response.destroy=()=>{};
   onResponse(response);
  });
  return request;
 });
 const origin='http://assets.example.org';
 await assert.rejects(openNodeAsset(origin+'/first',{
  allowedOrigins:[origin],requestGuard:scope=>dispatches.push(scope)
 }),destinationRejected);
 assert.deepEqual(lookups,Array.from({length:2},()=>({hostname:'assets.example.org',options:{all:true}})));
 assert.deepEqual(socketPlans,[
  {host:'assets.example.org',path:'/first',agent:false},
  {host:'assets.example.org',path:'/next',agent:false}
 ]);
 assert.deepEqual(connections,[[{address:'8.8.8.8',family:4},{address:'2606:4700::1111',family:6}]]);
 assert.deepEqual(dispatches,[origin]);
});

test('Node asset scope permits selected IPv4 loopback fixtures and blocks mixed loopback scope',async t=>{
 let hits=0;
 const server=http.createServer((request,response)=>{hits++;response.end('local fixture');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>closeHttpFixture(server));
 const origin='http://127.0.0.1:'+server.address().port;
 const response=await openNodeAsset(origin+'/sample');
 let body='';
 for await(const bytes of response.body)body+=bytes.toString('utf8');
 assert.equal(body,'local fixture');
 await assert.rejects(openNodeAsset(origin+'/sample',{allowedOrigins:[origin,'https://example.org']}),destinationRejected);
 await assert.rejects(openNodeAsset('http://localhost:'+server.address().port+'/sample'),destinationRejected);
 await assert.rejects(openNodeAsset('http://127.1:'+server.address().port+'/sample'),destinationRejected);
 assert.equal(hits,1);
});

test('Node asset scope permits a selected IPv6 loopback literal without DNS',async t=>{
 const server=http.createServer((request,response)=>response.end('IPv6 fixture'));
 try{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'::1',resolve));
 }catch(error){
  if(!['EAFNOSUPPORT','EADDRNOTAVAIL'].includes(error.code))throw error;
  t.skip('Host has no IPv6 loopback support');
  return;
 }
 t.after(()=>closeHttpFixture(server));
 const response=await openNodeAsset('http://[::1]:'+server.address().port+'/sample');
 let body='';
 for await(const bytes of response.body)body+=bytes.toString('utf8');
 assert.equal(body,'IPv6 fixture');
});

test('extraction worker preserves record values, source, draft 7 diagnostics and partial state',async()=>{
 const records=[{label:'ABC'},{label:'42'}];
 const source={document:'fixture'};
 const pending=validateExtracted({
  schema:{type:'object',properties:{label:{type:'string',pattern:'^[A-Z]+$'}}},
  source,records,truncated:true
 });
 records[1].label='CHANGED';
 const result=await pending;
 assert.equal(result.state,'incomplete');
 assert.deepEqual(result.source,source);
 assert.equal(result.recordCount,2);
 assert.deepEqual(result.results,[
  {index:0,raw:{label:'ABC'},valid:true,errors:[]},
  {index:1,raw:{label:'42'},valid:false,errors:[{
   path:'/label',keyword:'pattern',message:'must match pattern "^[A-Z]+$"',params:{pattern:'^[A-Z]+$'}
  }]}
 ]);
 await assert.rejects(validateExtracted({schema:{type:'string',format:'email'},source,records:[]}),error=>{
  assert.equal(error.code,'UNSUPPORTED_SCHEMA_FORMAT');
  assert.equal(error.diagnostic.reason,'unsupported-format');
  assert.equal(error.dispatch,'not-attempted');
  return true;
 });
 const empty={schema:{type:'string'},source,records:[]};
 assert.equal((await validateExtracted(empty)).state,'valid');
 const required=await validateExtracted({...empty,minRecords:1});
 assert.equal(required.state,'incomplete');
 assert.equal(required.recordCount,0);
 assert.equal(required.reason,'minimum-records-not-met');
 assert.equal((await validateExtracted({...empty,minRecords:1,records:['valid']})).state,'valid');
});

test('extraction worker has a deadline and both schema-validation routes remain usable afterward',{timeout:10000},async t=>{
 const schema={type:'string',pattern:'^[a-z]+$'};
 t.mock.timers.enable({apis:['setTimeout']});
 const rejected=assert.rejects(validateExtractedRecords062(schema,['hello'],{timeoutMs:100}),error=>{
  assert.equal(error.code,'EXTRACTION_VALIDATION_LIMIT');
  assert.equal(error.diagnostic.reason,'deadline');
  assert.equal(error.diagnostic.timeoutMs,100);
  return true;
 });
 t.mock.timers.tick(100);
 await rejected;
 t.mock.timers.reset();
 assert.equal((await validateExtractedRecords062(schema,['hello']))[0].valid,true);
 assert.deepEqual(await validatePageToolArgs062(schema,'123'),{valid:false});
});

async function nativeMediaTools(t){
 const env={ffmpeg:process.env.DEVAIAYE_TEST_FFMPEG,ffprobe:process.env.DEVAIAYE_TEST_FFPROBE};
 const tools={};
 for(const [name,override] of Object.entries(env)){
  try{tools[name]=await resolveMediaTool(override,name);}
  catch(error){
   if(override||process.env.DEVAIAYE_TEST_REQUIRE_MEDIA==='1'||error.code!=='MEDIA_TOOL_UNAVAILABLE')throw error;
   t.skip('Run npm run setup to install the native media toolchain');
   return;
  }
 }
 return tools;
}

test('native media toolchain permits a normal single-file probe, full decode and remux',async t=>{
 const tools=await nativeMediaTools(t);
 if(!tools)return;
 const directory=await mkdtemp(path.join(tmpdir(),'devaiaye-media-security-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const header=Buffer.alloc(44);
 header.write('RIFF',0);header.writeUInt32LE(36+1600,4);header.write('WAVEfmt ',8);
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
 header.writeUInt32LE(8000,24);header.writeUInt32LE(16000,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
 header.write('data',36);header.writeUInt32LE(1600,40);
 const file=path.join(directory,'single.wav'),output=path.join(directory,'single-copy.mka');
 await writeFile(file,Buffer.concat([header,Buffer.alloc(1600)]));
 const probe=await inspectMediaArtifact({
  file,ffmpeg:process.env.DEVAIAYE_TEST_FFMPEG,ffprobe:process.env.DEVAIAYE_TEST_FFPROBE,
  decode:true,acknowledgeCost:true,expected:{format:'wav',audioTracks:1,duration:0.1}
 });
 assert.equal(probe.structure.state,'parsed');
 assert.deepEqual(probe.structure.configuration.protocolWhitelist,['fd']);
 assert.equal(probe.info.format.filename,file);
 assert.equal(probe.decode.state,'selected-decode-complete');
 assert.equal(probe.expectation.state,'matched-selected-fields');
 const limitedProbe=await inspectMediaArtifact({file,...tools,decode:true,acknowledgeCost:true,maxOutputBytes:1024});
 assert.equal(limitedProbe.sha256,probe.sha256);
 assert.equal(limitedProbe.structure.state,'unverified-output-budget');
 const {diagnostic}=limitedProbe.structure;
 assert.equal(diagnostic.field,'maxOutputBytes');
 assert.equal(diagnostic.limit,1024);
 assert.ok(diagnostic.observed>diagnostic.limit);
 assert.equal(diagnostic.observed,diagnostic.stdoutBytes+diagnostic.stderrBytes);
 assert.ok(diagnostic.next.includes('maxOutputBytes'));
 assert.deepEqual(limitedProbe.decode,{state:'not-run'});
 assert.deepEqual(limitedProbe.expectation,{state:'unverified'});

 // Use the real probe, with a controlled subprocess in the selected decode slot.
 const spawn=childProcess.spawn;
 let decodeInvocations=0;
 const substitute=t.mock.method(childProcess,'spawn',(command,args,options)=>{
  if(command===tools.ffmpeg&&args.includes('-xerror')){
   decodeInvocations++;
   return spawn(process.execPath,['-e',"process.stdout.write('o'.repeat(2200));process.stderr.write('e'.repeat(2200));"],options);
  }
  return spawn(command,args,options);
 });
 syncBuiltinESMExports();
 try{
  const limitedDecode=await inspectMediaArtifact({file,...tools,decode:true,acknowledgeCost:true,maxOutputBytes:4096});
  assert.equal(decodeInvocations,1);
  assert.equal(limitedDecode.sha256,probe.sha256);
  assert.equal(limitedDecode.structure.state,'parsed');
  assert.equal(limitedDecode.decode.state,'unverified-output-budget');
  assert.deepEqual(limitedDecode.decode.streamIndices,[0]);
  const {diagnostic}=limitedDecode.decode;
  assert.equal(diagnostic.field,'maxOutputBytes');
  assert.equal(diagnostic.limit,4096);
  assert.equal(diagnostic.stdoutBytes,2200);
  assert.equal(diagnostic.stderrBytes,2200);
  assert.equal(diagnostic.observed,4400);
 }finally{
  substitute.mock.restore();
  syncBuiltinESMExports();
 }
 const derivative=await deriveMediaArtifact({file,output,ffmpeg:tools.ffmpeg,streamIndices:[0],acknowledgeTransform:true});
 assert.equal(derivative.state,'complete');
 assert.equal(derivative.source.sha256,probe.sha256);
 assert.equal((await inspectMediaArtifact({file:output,ffprobe:tools.ffprobe})).structure.state,'parsed');
 const limited=path.join(directory,'limited.wav');
 await assert.rejects(deriveMediaArtifact({file,output:limited,ffmpeg:tools.ffmpeg,streamIndices:[0],
  acknowledgeTransform:true,maxDerivativeBytes:100}),{code:'MEDIA_DERIVATIVE_LIMIT'});
 await assert.rejects(lstat(limited),{code:'ENOENT'});
 const failed=JSON.parse(await readFile(limited+'.derivative.json','utf8'));
 assert.equal(failed.outputState,'absent');assert.equal(failed.state,'unverified');
 await assert.rejects(inspectMediaArtifact({file,ffprobe:tools.ffprobe,maxInputBytes:1600}),{code:'MEDIA_INPUT_LIMIT'});
});

test('native probe and derivation reject a playlist format with no external references',async t=>{
 const tools=await nativeMediaTools(t);
 if(!tools)return;
 const directory=await mkdtemp(path.join(tmpdir(),'devaiaye-playlist-security-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const file=path.join(directory,'playlist.m3u8'),output=path.join(directory,'blocked.mkv');
 await writeFile(file,'#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXT-X-ENDLIST\n');
 const result=await inspectMediaArtifact({file,...tools,decode:true,acknowledgeCost:true});
 assert.equal(result.structure.state,'invalid-or-unsupported');
 assert.ok(!result.structure.configuration.formatWhitelist.includes('hls'));
 assert.deepEqual(result.decode,{state:'not-run'});
 await assert.rejects(deriveMediaArtifact({file,output,ffmpeg:tools.ffmpeg,streamIndices:[0],acknowledgeTransform:true}));
 await assert.rejects(lstat(output),{code:'ENOENT'});
 const receipt=JSON.parse(await readFile(output+'.derivative.json','utf8'));
 assert.equal(receipt.state,'unverified');
 assert.equal(receipt.outputState,'absent');
});

test('native MP4 inspection retains seeking with sample data before the movie index',async t=>{
 const tools=await nativeMediaTools(t);
 if(!tools)return;
 const directory=await mkdtemp(path.join(tmpdir(),'devaiaye-mp4-security-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const file=path.join(directory,'tail-index.mp4');
 await promisify(execFile)(tools.ffmpeg,[
  '-nostdin','-v','error','-f','lavfi','-i','color=size=32x32:rate=4:duration=0.5',
  '-c:v','mpeg4',file
 ],{windowsHide:true,timeout:10000});
 const boxes=(await inspectMP4Boxes({file})).boxes;
 assert.ok(boxes.findIndex(box=>box.type==='mdat')<boxes.findIndex(box=>box.type==='moov'));
 const result=await inspectMediaArtifact({
  file,...tools,decode:true,acknowledgeCost:true,expected:{format:'mp4',videoTracks:1}
 });
 assert.equal(result.structure.state,'parsed');
 assert.equal(result.decode.state,'selected-decode-complete');
 assert.equal(result.expectation.state,'matched-selected-fields');
});
