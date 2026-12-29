import assert from 'node:assert/strict';
import {closeHttpFixture} from './fixtures/close-http-server.mjs';
import {execFile} from 'node:child_process';
import {mkdtemp,lstat,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {collectMediaAssets,inspectAssetManifestFile} from '../tools/media-collection.mjs';
import {collectMediaAssetsSchema124} from '../tools/media-contracts124.mjs';
import {parseDASH,parseHLS} from '../tools/media-manifests.mjs';

test('HLS program date times distinguish timeline evidence from resource completeness',()=>{
 const section=(value,url)=>[`#EXT-X-PROGRAM-DATE-TIME:${value}`,'#EXTINF:6,',url];
 const parse=(first,second,breakLine=[])=>parseHLS(['#EXTM3U','#EXT-X-TARGETDURATION:6',
  ...section(first,'a.ts'),...breakLine,...section(second,'b.ts'),'#EXT-X-ENDLIST'].join('\n'),'https://fixture.invalid/list.m3u8');
 const good=parse('2024-02-29T12:00:00+01:00','2024-02-29T11:00:06Z');
 assert.equal(good.programTimeline.state,'declared');
 assert.equal(good.programTimeline.anchors[0].utc,'2024-02-29T11:00:00.000Z');
 const repeated=parse('2024-02-29T11:00:00Z','2024-02-29T11:00:00Z');
 assert.equal(repeated.programTimeline.issues[0].reason,'conflicting-segment-anchor');
 assert.equal(repeated.coverage.completeInventory,true);
 const bad=parse('2025-02-29T11:00:00Z','2024-02-29T11:00:06');
 assert.deepEqual(bad.programTimeline.issues.map(x=>x.reason),['invalid','timezone-unverified']);
 const discontinuity=parse('2024-02-29T11:00:00Z','2024-02-29T12:00:00Z',['#EXT-X-DISCONTINUITY']);
 assert.equal(discontinuity.programTimeline.state,'declared');
 assert.equal(discontinuity.programTimeline.anchors[1].discontinuity,1);
 const overlapping=parse('2024-02-29T12:00:00+01:00','2024-02-29T11:00:03Z',['#EXT-X-DISCONTINUITY']);
 assert.equal(overlapping.programTimeline.state,'unverified');
 assert.equal(overlapping.programTimeline.issues[0].reason,'overlapping-program-intervals');
 const contiguous=parse('2024-02-29T12:00:00+01:00','2024-02-29T11:00:06Z',['#EXT-X-DISCONTINUITY']);
 assert.equal(contiguous.programTimeline.state,'declared');
 const precise=(second,duration='1.000400')=>parseHLS([
  '#EXTM3U','#EXT-X-TARGETDURATION:1','#EXT-X-PROGRAM-DATE-TIME:2026-10-25T02:30:00.000100Z',
  '#EXTINF:'+duration+',','a.ts','#EXT-X-DISCONTINUITY',
  ...section(second,'b.ts'),'#EXT-X-ENDLIST'].join('\n'),'https://fixture.invalid/list.m3u8');
 assert.equal(precise('2026-10-25T02:30:01.000500Z').programTimeline.state,'declared');
 assert.equal(precise('2026-10-25T02:30:01.000499999Z').programTimeline.issues[0].reason,'overlapping-program-intervals');
 assert.equal(precise('2026-10-25T02:30:01.000500Z','1.0004000001').programTimeline.issues[0].reason,'segment-duration-precision-unverified');
});

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const exec=promisify(execFile);
const root=new URL('../',import.meta.url);
const hls=(lines,version)=>['#EXTM3U',...(version===undefined?[]:[`#EXT-X-VERSION:${version}`]),
 '#EXT-X-TARGETDURATION:1',...lines,'#EXT-X-ENDLIST',''].join('\n');
const data=(body,mime)=>({body,mime});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l3QAAAAASUVORK5CYII=','base64');
// Container-header fixture only. The audit probe separately replays its decodable MPEG-TS sample.
const fragment=Buffer.from('0000000c6d6f6f6600000000','hex');
const transportStream=Buffer.alloc(188,0);transportStream[0]=0x47;

function bmffBox(type,...parts){
 const body=Buffer.concat(parts),header=Buffer.alloc(8);
 header.writeUInt32BE(8+body.length);header.write(type,4,'ascii');
 return Buffer.concat([header,body]);
}

test('DASH projects shared declarations once per adaptation and honors explicit fields',()=>{
 const mpd=(components,reps,adapt='')=>'<MPD mediaPresentationDuration="PT2S"><Period><AdaptationSet '+adapt+'>'+components+reps+
  '</AdaptationSet></Period></MPD>';
 const representations='<Representation id="a"><BaseURL>/a</BaseURL></Representation><Representation id="b"><BaseURL>/b</BaseURL></Representation>';
 const components='<ContentComponent lang="cs" contentType="text"/><ContentComponent lang="cs" contentType="text"/>';
 const origin='https://fixture.invalid/manifest.mpd';
 assert.deepEqual(parseDASH(mpd(components,representations),origin).representations.map(r=>[r.language,r.contentType]),[['cs','text'],['cs','text']]);
 const mixed=components+'<ContentComponent lang="en" contentType="audio"/>';
 assert.deepEqual(parseDASH(mpd(mixed,representations,'lang="en"'),origin).representations.map(r=>[r.language,r.contentType]),[['en',null],['en',null]]);
 assert.throws(()=>parseDASH(mpd(components,representations),origin,{maxEntries:1}),{code:'DATA_LIMIT_EXCEEDED'});
});

async function fixture(t,routes){
 const dir=await mkdtemp(path.join(tmpdir(),'devaiaye085-media-'));
 const requests=[];
 const routesByUrl=new Map(Object.entries(routes));
 const server=createServer((req,res)=>{
  const url=req.url;
  const count=requests.filter(entry=>entry.url===url).length;
  requests.push({url,range:req.headers.range});
  let route=routesByUrl.get(url);
  if(Array.isArray(route))route=route[Math.min(count,route.length-1)];
  if(typeof route==='function')route=route(req,res);
  if(route===undefined){if(!res.writableEnded)res.writeHead(404).end();return;}
  const body=Buffer.isBuffer(route.body)?route.body:Buffer.from(route.body??route);
  if(route.mime)res.setHeader('Content-Type',route.mime);
  const match=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');
  if(match){
   const start=Number(match[1]),end=Number(match[2]);
   res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${body.length}`,'Content-Length':end-start+1});
   res.end(body.subarray(start,end+1));
  }else res.end(body);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{
  await closeHttpFixture(server);
  await rm(dir,{recursive:true,force:true});
 });
 const origin=`http://127.0.0.1:${server.address().port}`;
 const request=(name,url,options={})=>({url:origin+url,directory:path.join(dir,name),acknowledgeCost:true,...options});
 return {dir,origin,requests,request,collect:(...args)=>collectMediaAssets(request(...args))};
}

test('HLS capture deadline preserves the observed terminal playlist independently of segment timing',async t=>{
 const initial=['#EXTM3U','#EXT-X-TARGETDURATION:1','#EXTINF:1,','/segment',''].join('\n');
 let shift=0;
 const real=performance.now.bind(performance);
 t.mock.method(performance,'now',()=>real()+shift);
 const server=await fixture(t,{'/media.m3u8':[initial,initial+'#EXTINF:1,\n/tail\n#EXT-X-ENDLIST\n'],
  '/segment':data(transportStream,'video/mp2t'),
  '/tail':()=>{shift=6000;return data(transportStream,'video/mp2t')}});
 const late=await server.collect('late','/media.m3u8',{liveCaptureMs:5000,pollMs:100,timeoutMs:30000});
 assert.deepEqual(late.coverage.terminalObservation,{kind:'hls-media',observation:2,withinCaptureWindow:true});
 assert.equal(late.coverage.refresh.stopReason,'live-window-ended');
 assert.equal(server.requests.filter(r=>r.url==='/tail').length,1);
 assert.equal(late.coverage.media.mediaResources,2);
});

test('live refresh distinguishes an initial observation from later polls',async t=>{
 const initial=['#EXTM3U','#EXT-X-TARGETDURATION:1','#EXTINF:1,','/segment',''].join('\n');
 const routes={'/short.m3u8':initial,'/long.m3u8':[initial,initial+'#EXT-X-ENDLIST\n'],
  '/segment':data(transportStream,'video/mp2t')};
 const testServer=await fixture(t,routes);
 const short=await testServer.collect('short','/short.m3u8',{liveCaptureMs:1000,pollMs:2500});
 assert.equal(short.coverage.refresh.rootObservations,1);
 assert.equal(short.coverage.refresh.attempted,0);
 assert.equal(short.coverage.refresh.stopReason,'next-refresh-outside-budget');
 assert.equal(short.coverage.refresh.nextOpportunity.afterMs,2500);
 const long=await testServer.collect('long','/long.m3u8',{liveCaptureMs:15000,pollMs:100});
 assert.deepEqual(long.coverage.terminalObservation,{kind:'hls-media',observation:2,withinCaptureWindow:true});
 assert.deepEqual(long.coverage.refresh,{attempted:1,rootObservations:2,stopReason:'terminal-manifest',nextOpportunity:null});
 assert.equal(testServer.requests.filter(request=>request.url==='/short.m3u8').length,1);
 assert.equal(testServer.requests.filter(request=>request.url==='/long.m3u8').length,2);
});

test('HLS effective version and singleton checks preserve declared dependencies through every consumer',async t=>{
 const media=['#EXTINF:1.0,','/segment'];
 const versionGap=result=>result.coverage.gaps.find(gap=>gap.kind==='insufficient-hls-version');
 const origin='https://media.invalid/root.m3u8';
 const single=[['decimal',media,3],['range',['#EXTINF:1,','#EXT-X-BYTERANGE:4@0','/segment'],4],
  ['i-frame',['#EXT-X-I-FRAMES-ONLY','#EXTINF:1,','/segment'],4],
  ['initialization',['#EXT-X-MAP:URI="/init"','#EXTINF:1,','/segment'],6],
  ['i-frame initialization',['#EXT-X-MAP:URI="/init"','#EXT-X-I-FRAMES-ONLY','#EXTINF:1,','/segment'],5]];
 for(const [name,lines,minimumVersion] of single){
  for(const [version,effective] of [[undefined,1],[minimumVersion-1,minimumVersion-1]]){
   const parsed=parseHLS(hls(lines,version),origin);
   assert.deepEqual(versionGap(parsed),{kind:'insufficient-hls-version',version:effective,declaredVersion:version??null,minimumVersion},name);
   assert.equal(parsed.coverage.completeInventory,false);
   assert.equal(parsed.resources.filter(r=>r.role==='media').length,1);
  }
  assert.equal(parseHLS(hls(lines,minimumVersion),origin).coverage.completeInventory,true,name);
 }
 assert.equal(parseHLS(hls(['#EXTINF:1,','/segment']),origin).effectiveVersion,1);
 const repeated=parseHLS(hls(['#EXT-X-I-FRAMES-ONLY','#EXT-X-I-FRAMES-ONLY','#EXTINF:1,','/segment'],4),origin);
 assert(repeated.coverage.gaps.some(gap=>gap.kind==='duplicate-hls-tag'&&gap.tag==='EXT-X-I-FRAMES-ONLY'));
 const captions=(id,version)=>['#EXTM3U',...(version?[`#EXT-X-VERSION:${version}`]:[]),
  `#EXT-X-MEDIA:TYPE=CLOSED-CAPTIONS,GROUP-ID="cc",NAME="Captions",INSTREAM-ID="${id}"`,
  '#EXT-X-STREAM-INF:BANDWIDTH=100,CLOSED-CAPTIONS="cc"','/correct',''].join('\n');
 assert.equal(versionGap(parseHLS(captions('CC1'),origin)),undefined);
 assert.equal(versionGap(parseHLS(captions('SERVICE63',6),origin)).minimumVersion,7);
 assert.equal(versionGap(parseHLS(captions('SERVICE1',7),origin)),undefined);
 const f=await fixture(t,{'/wrong':hls(media),'/correct':hls(media,3),'/segment':fragment});
 for(const [name,correct] of [['wrong',false],['correct',true]]){
  const local=path.join(f.dir,`${name}.m3u8`);
  await writeFile(local,hls(media,correct?3:undefined));
  assert.equal((await inspectAssetManifestFile({file:local,url:origin})).coverage.completeInventory,correct);
  const collected=await f.collect(name,`/${name}`);
  assert.equal(collected.state,correct?'complete-listed-selection':'partial');
  assert.equal(collected.manifests[0].effectiveVersion,correct?3:1);
  assert.equal(collected.manifests[0].minimumVersion,3);
  assert.equal(collected.coverage.media.mediaResources,1);
  assert.equal(collected.checks.transfer,'all-listed-acquired');
  assert.equal(collected.gaps.some(gap=>gap.kind==='insufficient-hls-version'),!correct);
 }
});

test('streaming roles distinguish image, document, unknown bytes and initialization or index evidence',async t=>{
 const feed='<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" mediaPresentationDuration="PT1S"><Period>';
 const standAlone=(mime,url)=>`${feed}<AdaptationSet mimeType="${mime}"><Representation id="v"><BaseURL>${url}</BaseURL></Representation></AdaptationSet></Period></MPD>`;
 const list=`${feed}<AdaptationSet contentType="video"><Representation id="v"><BaseURL>/content</BaseURL>
 <SegmentList duration="1"><Initialization range="0-11"/><SegmentURL mediaRange="12-15" index="/index"/></SegmentList>
 </Representation></AdaptationSet></Period></MPD>`;
 const f=await fixture(t,{
  '/master':'#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=100,RESOLUTION=1x1\n/video\n',
  '/video':hls(['#EXTINF:1,','/image','#EXTINF:1,','/document','#EXTINF:1,','/fragment']),
  '/picture':standAlone('image/png','/image'),'/wrong-video':standAlone('video/mp4','/unlabelled-png'),
  '/wrong-audio':standAlone('audio/mp4','/document'),'/wrong-subtitle':standAlone('text/vtt','/image'),
  '/image':data(png,'image/png'),'/unlabelled-png':png,'/document':'%PDF-1.7\n','/fragment':fragment,
  '/list':list,'/content':Buffer.concat([fragment,Buffer.from([1,2,3,4])]),'/index':Buffer.from('0000000c7369647800000000','hex')
 });
 const h=await f.collect('hls','/master');
 assert.equal(h.state,'partial');
 assert.equal(h.coverage.media.mediaResources,1);
 assert.deepEqual(h.ledger.filter(x=>x.state==='rejected').map(x=>x.roleEvidence.proof),
  ['image-for-other-media-role','pdf-signature-or-media-type']);
 const picture=await f.collect('image','/picture');
 assert.equal(picture.state,'complete-listed-selection');
 assert.equal(picture.ledger.find(x=>x.resource.role==='media').roleEvidence.proof,'image-header');
 for(const role of ['video','audio','subtitle']){
  const r=await f.collect(role,`/wrong-${role}`);
  assert.equal(r.coverage.media.mediaResources,0);
  assert.equal(r.ledger.filter(x=>x.state==='rejected').length,1);
 }
 const indexed=await f.collect('indexed','/list');
 assert.deepEqual(indexed.ledger.filter(x=>x.resource.role!=='manifest').map(x=>[x.resource.role,x.roleEvidence.proof]).sort(),
  [['index','container-header'],['initialization','container-header'],['media','fragment-without-file-header']]);
 assert.deepEqual(f.requests.filter(x=>x.url==='/content').map(x=>x.range),['bytes=0-11','bytes=12-15']);
});

test('mapped WebVTT handles blocks, CRLF and ranges with evidence from its acquired initialization',async t=>{
 const cue='cue-1\r\n00:00:00.000 --> 00:00:00.900\r\nCaption\r\n';
 const mapped='NOTE topic\r\nComment\r\n\r\nREGION\r\nid:main\r\nwidth:40%\r\n\r\nSTYLE\r\n::cue { color: lime }\r\n\r\n'+cue;
 const header='WEBVTT\r\n\r\n';
 const lines=['#EXT-X-MAP:URI="/header"','#EXTINF:1,',`#EXT-X-BYTERANGE:${Buffer.byteLength(mapped)}@4`,'/mapped',
  '#EXTINF:1,','/no-cues','#EXTINF:1,','/empty','#EXTINF:1,','/long-note','#EXTINF:1,','/wrong','#EXTINF:1,','/html','#EXTINF:1,','/video-in-subtitles'];
 const f=await fixture(t,{'/master':'#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=100,SUBTITLES="s"\n/v\n'+
  '#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="Example",URI="/s"\n',
  '/v':hls(['#EXTINF:1,','/segment']),'/segment':fragment,'/s':hls(lines,6),'/header':data(header,'text/vtt'),
  '/mapped':data('skip'+mapped,'text/vtt'),'/no-cues':data('NOTE no cues\nOnly a comment\n','text/vtt'),'/empty':data('','text/vtt'),
  '/long-note':data('NOTE long\n'+'a'.repeat(9000),'text/vtt'),'/wrong':data('Plain text document','text/vtt'),
  '/html':data('<html>unexpected</html>','text/vtt'),
  '/video-in-subtitles':data(transportStream,'video/mp2t'),
  '/invalid-map':hls(['#EXT-X-MAP:URI="/bad-header"','#EXTINF:1,','/no-cues'],6),'/bad-header':data('no WebVTT header','text/vtt')});
 const result=await f.collect('mapped','/master');
 const item=name=>result.ledger.find(x=>new URL(x.resource.url).pathname===name);
 assert.equal(item('/mapped').roleEvidence.proof,'webvtt-initialization-and-structure');
 assert.equal(item('/no-cues').roleEvidence.state,'recognized');
 assert.equal(item('/empty').roleEvidence.proof,'webvtt-initialization-and-empty-segment');
 assert.equal(item('/long-note').roleEvidence.state,'unverified');
 assert.equal(item('/wrong').state,'rejected');
 assert.equal(item('/html').state,'rejected');
 assert.equal(item('/video-in-subtitles').roleEvidence.proof,'container-for-standalone-subtitles');
 assert.equal(result.state,'partial');
 assert(f.requests.some(x=>x.url==='/mapped'&&x.range===`bytes=4-${Buffer.byteLength(mapped)+3}`));
 assert.equal((await f.collect('invalid-map','/invalid-map')).coverage.media.mediaResources,0);
});

test('DASH distinguishes standalone subtitles and ISO BMFF text tracks from other resources',async t=>{
 const start='<MPD mediaPresentationDuration="PT1S"><Period>';
 const embedded=(codec,media)=>start+'<AdaptationSet mimeType="application/mp4" contentType="text" codecs="'+codec+'">'+
  '<Representation id="subtitle"><SegmentList duration="1"><Initialization sourceURL="/init"/><SegmentURL media="'+media+'"/>'+
  '</SegmentList></Representation></AdaptationSet></Period></MPD>';
 const standalone=start+'<AdaptationSet mimeType="application/ttml+xml"><Representation id="ttml"><BaseURL>/video</BaseURL></Representation></AdaptationSet></Period></MPD>';
 const trackHeader=Buffer.alloc(20);trackHeader.writeUInt32BE(7,12);
 const handler=Buffer.alloc(12);handler.write('text',8,'ascii');
 const entries=Buffer.alloc(8);entries.writeUInt32BE(1,4);
 const table=bmffBox('stbl',bmffBox('stsd',entries,bmffBox('wvtt',Buffer.alloc(8))));
 const init=bmffBox('moov',bmffBox('trak',bmffBox('tkhd',trackHeader),bmffBox('mdia',bmffBox('hdlr',handler),bmffBox('minf',table))));
 const segment=track=>{const reference=Buffer.alloc(8);reference.writeUInt32BE(track,4);
  return Buffer.concat([bmffBox('moof',bmffBox('traf',bmffBox('tfhd',reference))),bmffBox('mdat',bmffBox('vtte'))]);};
 const f=await fixture(t,{'/standalone':standalone,'/video':data(transportStream,'video/mp2t'),'/init':init,
  '/good':embedded('wvtt','/match'),'/wrong-track':embedded('wvtt','/other'),'/wrong-codec':embedded('stpp','/match'),
  '/init-as-media':embedded('wvtt','/init'),
  '/match':segment(7),'/other':segment(8)});
 const proved=await f.collect('good','/good');
 assert.equal(proved.state,'complete-listed-selection');
 assert.equal(proved.ledger.find(x=>x.resource.role==='media').roleEvidence.proof,'iso-bmff-subtitle-initialization-and-track-id');
 for(const route of ['wrong-track','wrong-codec','init-as-media']){
  const result=await f.collect(route,'/'+route);
  assert.equal(result.state,'partial');
  assert.ok(result.gaps.some(gap=>gap.kind==='subtitle-role-unverified'));
  assert.ok(result.ledger.some(item=>item.resource.role==='media'&&item.state==='acquired'));
  assert.equal(result.checks.transfer,'all-listed-acquired');
 }
 const wrong=await f.collect('standalone','/standalone');
 assert.equal(wrong.state,'partial');
 assert.equal(wrong.ledger.find(x=>x.state==='rejected').roleEvidence.proof,'container-for-standalone-subtitles');
});

test('stand-alone DASH TTML classifies UTF-8 and both UTF-16 byte orders and retains the original bytes',async t=>{
 const text=(encoding,rootName)=>`<?xml version="1.0" encoding="${encoding}"?>\n<!-- caption -->\n`+
  `<${rootName} xmlns="http://www.w3.org/ns/ttml" xml:lang="en"><body><div><p>Čau</p></div></body></${rootName}>`;
 const doc=(encoding,name='tt',namespace='http://www.w3.org/ns/ttml')=>{
  const xml=text(encoding==='UTF-8'?encoding:'UTF-16',name).replace('http://www.w3.org/ns/ttml',namespace);
  if(encoding==='UTF-8')return Buffer.from(xml);
  const le=Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(xml,'utf16le')]);
  return encoding==='UTF-16BE'?le.swap16():le;
 };
 const mpd=src=>'<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" mediaPresentationDuration="PT1S"><Period>'+
  `<AdaptationSet contentType="text" mimeType="application/ttml+xml"><Representation id="captions"><BaseURL>${src}</BaseURL>`+
  '</Representation></AdaptationSet></Period></MPD>';
 const routes={};
 const cases=[['UTF-8',true],['UTF-16LE',true],['UTF-16BE',true],['UTF-16BE',false,'note'],['UTF-16LE',false,'tt','urn:other']];
 for(const [i,[encoding,,name,namespace]] of cases.entries()){
  routes[`/mpd-${i}`]=mpd(`/sub-${i}`);
  routes[`/sub-${i}`]=data(doc(encoding,name,namespace),`application/ttml+xml; charset=${encoding}`);
 }
 const f=await fixture(t,routes);
 for(const [i,[,valid]] of cases.entries()){
  const result=await f.collect(`ttml-${i}`,`/mpd-${i}`);
  const item=result.ledger.find(x=>x.resource.role==='media');
  assert.equal(item.state,valid?'acquired':'rejected');
  assert.equal(item.roleEvidence.format,valid?'ttml':undefined);
  assert.deepEqual(await readFile(item.output??item.retainedFile),routes[`/sub-${i}`].body);
 }
});

test('DASH epochs follow explicit track identity through period changes, timing changes and declared MPD migration',async t=>{
 const dash=({dynamic=true,period='p',start='0',pto=0,scale=1,codec='avc1.64001e',init='/init',location='',adaptation='a',duplicate=false}={})=>{
  const encode=(id,started)=>`<Period id="${id}" start="PT${started}S" duration="PT1S">`+
   `<AdaptationSet${adaptation?` id="${adaptation}"`:''} codecs="${codec}" contentType="video">`+
   `<SegmentTemplate media="/segment" initialization="${init}" presentationTimeOffset="${pto}" timescale="${scale}">`+
   `<SegmentTimeline><S t="${pto}" d="${scale}"/></SegmentTimeline></SegmentTemplate>`+
   '<Representation id="v" bandwidth="500000"/></AdaptationSet></Period>';
  return `<MPD id="persistence" type="${dynamic?'dynamic':'static'}">${location?`<Location>${location}</Location>`:''}`+
   encode(period,start)+(duplicate?encode(period,'1'):'')+'</MPD>';
 };
 const cases={
  stable:{before:{},after:{start:'0.0'}},period:{before:{},after:{start:'1'},fields:['periodStart']},
  pto:{before:{},after:{pto:20},fields:['timeline']},scale:{before:{},after:{scale:2},fields:['timeline']},
  codec:{before:{},after:{codec:'avc1.4d401e'},fields:['codecs']},
  initRevision:{before:{},after:{init:'/init-next'},fields:['initialization']},
  newperiod:{before:{},after:{period:'next',start:'1'},newTrack:true},
  missing:{before:{adaptation:''},after:{adaptation:''},uncertain:'missing-id'},
  duplicate:{before:{duplicate:true},after:{duplicate:true},uncertain:'duplicate-id',newTrack:true}
 };
 const routes={'/segment':fragment,'/init':fragment,'/init-next':fragment};
 for(const [id,c] of Object.entries(cases))routes[`/${id}`]=[dash(c.before),dash({...c.after,dynamic:false})];
 routes['/migration']=dash({location:'/migrated'});
 routes['/migrated']=dash({dynamic:false});
 const f=await fixture(t,routes);
 const live={pollMs:100,liveCaptureMs:3000,maxFiles:24};
 for(const [id,c] of Object.entries(cases)){
  const result=await f.collect(id,`/${id}`,live);
  const conflict=result.gaps.find(x=>x.kind==='dash-track-declaration-changed');
  const epochs=c.fields?[0,1]:[0,0];
  assert.deepEqual(result.manifests.map(m=>m.epoch),epochs,id);
  assert.deepEqual(conflict?.fields,c.fields,id);
  const media=result.ledger.filter(x=>x.resource.role==='media');
  assert.deepEqual(media.map(x=>x.state),c.fields||c.newTrack?Array(c.uncertain==='duplicate-id'?4:2).fill('acquired'):['acquired','reused'],id);
  assert(media.every(item=>item.resource.epoch===epochs[item.resource.manifest]),id);
  if(c.uncertain)assert(result.manifests.every(m=>m.continuity.state==='identity-unverified'&&
   m.continuity.unverifiedTracks.every(track=>track.reason===c.uncertain)),id);
 }
 const migrated=await f.collect('migration','/migration',live);
 assert.deepEqual(migrated.manifests.map(m=>[new URL(m.finalResource).pathname,m.epoch]),[['/migration',0],['/migrated',0]]);
 assert.deepEqual(migrated.ledger.filter(x=>x.resource.role==='media').map(x=>x.state),['acquired','reused']);
});

test('media collection validates schema, library, CLI and actual stdio MCP before directory creation or GET',async t=>{
 const manifest=hls(['#EXTINF:1,','/segment']);
 const f=await fixture(t,{'/root':manifest,'/segment':fragment});
 const validate=new (require('ajv'))({strict:false}).compile(collectMediaAssetsSchema124);
 const args=[['one-file',{maxFiles:1},true],['typo',{maxFile:1},false],['bad-format',{format:'hsl'},false],
  ['bad-transport',{transport:'nude'},false],['bad-bytes',{maxBytes:'1'},false],['bad-timeout',{timeoutMs:99},false],
  ['bad-depth',{maxDepth:0},false],['bad-nesting',{selection:{mode:'all',languges:['en']}},false],
  ['byte-limit',{maxBytes:Buffer.byteLength(manifest),timeoutMs:2000,selection:{mode:'all',languages:[]}},true]];
 const cli=fileURLToPath(new URL('tools/devaiaye.mjs',root));
 const program=`import {BrowserAccess} from ${JSON.stringify(new URL('tools/browser-access.mjs',root).href)};
  BrowserAccess.prototype.attach=async function(){
   this.attachAttempt077={state:'ready'};
   this.leases.set(1,{connectionDocument:'fixture'});
   return {provider:'offline-collection-fixture'};
  };
  BrowserAccess.prototype.detach=async function(){this.leases.clear();return {complete:true};};
  await import(${JSON.stringify(new URL('tools/devaiaye-mcp.mjs',root).href)});`;
 const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'media-collection-test',version:'1'});
 await client.connect(new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:['--input-type=module','--eval',program],stderr:'pipe'}));
 t.after(()=>client.close());
 const browser=(action,options={})=>client.callTool({name:'devaiaye_browser',arguments:{session:'media-test',action,...options}});
 const getBody=result=>JSON.parse(result.content[0].text);
 assert.equal(getBody(await browser('attach')).provider,'offline-collection-fixture');
 for(const [label,options,valid] of args){
  for(const surface of ['library','cli','mcp']){
   const request=f.request(`${surface}-${label}`,'/root',{transport:'node',...options});
   assert.equal(validate(request),valid,label);
   let result;
   const before=f.requests.length;
   if(surface==='library'){
    if(valid)result=await collectMediaAssets(request);
    else await assert.rejects(collectMediaAssets(request),/Invalid media collection options/);
   }else if(surface==='cli'){
    const name=path.join(f.dir,`${surface}-${label}.json`);
    await writeFile(name,JSON.stringify(request));
    const call=exec(process.execPath,[cli,'asset','collect','--request-file',name],{windowsHide:true});
    if(valid)result=JSON.parse((await call).stdout).result;
    else await assert.rejects(call,/Invalid media collection options/);
   }else{
    const response=await browser('dev',{tabId:1,request:{method:'collectMediaAssets',options:request}});
    assert.equal(Boolean(response.isError),!valid,label);
    if(valid)result=getBody(response);
   }
   assert.deepEqual(f.requests.slice(before).map(r=>r.url),valid?['/root']:[],`${surface} ${label}`);
   if(valid){
    assert.equal(result.budgets.maxFiles,options.maxFiles??500);
    if(options.maxBytes!==undefined)assert.equal(result.budgets.maxBytes,options.maxBytes);
    assert.equal(result.coverage.media.mediaResources,0);
    assert.equal((await lstat(request.directory)).isDirectory(),true);
   }else await assert.rejects(lstat(request.directory),{code:'ENOENT'});
  }
 }
 await browser('detach');
});
