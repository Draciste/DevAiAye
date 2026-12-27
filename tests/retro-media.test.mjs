import assert from 'node:assert/strict';
import test from 'node:test';
import {compareMediaExpectation as compare} from '../tools/media-artifacts.mjs';

test('Duration comparison includes both exact ends and excludes adjacent samples',()=>{
 for(const frames of [7199,7200,7201,8000,8799,8800,8801]){
  const actual=(frames/8000).toFixed(6);
  assert.equal(compare({format:{duration:actual}},{duration:1}).state,
    Math.abs(frames-8000)<=800?'matched-selected-fields':'mismatch');
 }
 const exact=duration=>compare({format:{duration}},{duration:1.1,durationTolerance:0}).state;
 assert.equal(exact('11e-1'),'matched-selected-fields');
 for(const s of ['1.10000000000000001','1e+99999',0,'N/A',null,false,''])assert.equal(exact(s),'mismatch');
});
test('Track expectations identify the matching stream and the selected decode independently',()=>{
 const en={codec_type:'audio',channels:1,tags:{language:'eng'}};
 const cs={codec_type:'audio',channels:2,tags:{language:'ces'}};
 const sub={codec_type:'subtitle',tags:{language:'ces'}};
 const meta=streams=>({streams:streams.map((s,index)=>({...s,index}))});
 const audio={type:'audio',language:'ces',channels:1};
 const legacy=compare(meta([en,cs]),{audio:{channels:1},languages:['ces']});
 assert.equal(legacy.state,'matched-selected-fields');
 assert.deepEqual(legacy.witnesses.map(w=>w.indices),[[0],[1]]);
 for(const tracks of [[en,cs],[cs,en],[en,sub],[sub,en,cs]]){
  assert.equal(compare(meta(tracks),{streams:[audio]}).state,'mismatch');
 }
 for(const tracks of [[cs,en,sub],[sub,en,cs]]){
  const n=tracks.indexOf(cs);
  const check=(index,selected)=>compare(meta(tracks),{streams:[{...audio,index,channels:2,requireDecoded:true}]},
   {state:'selected-decode-complete',streamIndices:selected});
  assert.equal(check(n,[]).state,'unverified');
  assert.equal(check(n,[n]).state,'matched-selected-fields');
  assert.deepEqual(check(n,[n]).witnesses[0].indices,[n]);
  assert.equal(check(1,[n]).state,'mismatch');
 }
 assert.throws(()=>compare(meta([cs]),{streams:[{type:'video',channels:2}]}),/expected stream/);
});

test('Media setup gives a cold Mac loader time but still checks both version and fd support',async()=>{
 const {probeMediaBinary}=await import('../tools/media-probe.mjs');
 const calls=[];
 const run=async(file,[flag],options)=>{
  calls.push({file,flag,options});
  return {stdout:flag==='-version'?'ffmpeg version 9.1\nVendor info':'Input:\n  fd\nOutput:\n'};
 };
 for(const platform of ['darwin','linux','win32']){
  calls.length=0;
  assert.equal(await probeMediaBinary('ffmpeg',process.execPath,{run,platform}),'ffmpeg version 9.1');
  assert.deepEqual(calls.map(x=>[x.file,x.flag,x.options.timeout]),[
   [process.execPath,'-version',platform==='darwin'?120_000:10_000],[process.execPath,'-protocols',10_000]]);
  assert.ok(calls.every(x=>x.options.windowsHide===true&&x.options.maxBuffer===64*1024));
  calls.length=0;
  assert.equal(await probeMediaBinary('ffmpeg',process.execPath,{run,platform,alreadyStarted:true}),'ffmpeg version 9.1');
  assert.deepEqual(calls.map(x=>[x.flag,x.options.timeout]),[['-version',10_000],['-protocols',10_000]]);
 }
 await assert.rejects(probeMediaBinary('ffprobe',process.execPath,{run}),/Unexpected version output/);
 await assert.rejects(probeMediaBinary('ffmpeg',process.execPath,{run:async(file,[flag])=>
  ({stdout:flag==='-version'?'ffmpeg version 9.1':'Input:\n file\nOutput:\n fd\n'})}),/fd input/);
});

test('Media setup distinguishes a real deadline, an interrupted child and a process start error',async()=>{
 const {probeMediaBinary}=await import('../tools/media-probe.mjs');
 for(const [delta,cause,expected] of [
  [120001,{killed:true,signal:'SIGTERM'},'MEDIA_PROBE_TIMEOUT'],
  [60001,{killed:true,signal:'SIGTERM'},'MEDIA_PROBE_FAILED'],
  [60,{killed:true,signal:'SIGTERM'},'MEDIA_PROBE_FAILED'],
  [120001,{killed:true,code:'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'},'MEDIA_PROBE_FAILED'],
  [32,{code:'EACCES'},'MEDIA_PROBE_FAILED']]){
  let tick=0,calls=0;
  const fail=Object.assign(new Error('example raw stderr'),cause);
  const run=async()=>{calls++;tick+=delta;throw fail;};
  await assert.rejects(probeMediaBinary('ffprobe',process.execPath,{run,platform:'darwin',clock:()=>tick}),e=>
   e.code===expected&&e.cause===fail&&e.elapsedMs===delta&&e.timeoutMs===120000&&
   /ffprobe -version/.test(e.message)&&!e.message.includes('example raw stderr'));
  assert.equal(calls,1);
 }
});
