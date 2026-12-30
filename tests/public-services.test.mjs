import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,disposable} from './retro-browser-fixture.mjs';
import {inspectPublicMetadata} from '../tools/public-services.mjs';

const id='xYz_1234567';
test('Public embed titles are opt-in, corroborated, bounded and never treated as playback proof',async()=>{
 const input=[{id,lookup:'explicit-only',kind:'youtube-embed',host:'www.youtube.com'}];
 const body={provider_name:'YouTube',title:'Kapitola dvě',type:'video',thumbnail_url:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg',html:'omit'};
 let calls=0;
 const ask=(data,ct='application/json')=>async (url,options)=>{
  calls++;
  assert.equal(url.origin,'https://www.youtube.com');
  assert.equal(url.pathname,'/oembed');
  assert.equal(url.searchParams.get('url'),'https://www.youtube.com/watch?v='+id);
  assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
  return new Response(JSON.stringify(data),{headers:{'content-type':ct}});
 };
 for(const [req,list] of [[{id},input],[{id,confirmPublic:true},[]],[{id,confirmPublic:true},[{...input[0],host:'youtube.com.example.org'}]],
  [{id,confirmPublic:true},[{...input[0],lookup:'parameters-present'}]],[{id:id+'!',confirmPublic:true},input]]){
  assert.equal((await inspectPublicMetadata(list,req,ask(body))).state,'not-requested');
 }
 assert.equal(calls,0);
 const run=fn=>inspectPublicMetadata(input,{id,confirmPublic:true},fn);
 const ok=await run(ask(body));
 assert.equal(ok.title,body.title);assert.equal(ok.playback,'unverified');assert.equal(ok.html,undefined);
 assert.equal((await run(ask({...body,thumbnail_url:body.thumbnail_url.replace(id,'X'.repeat(11))}))).state,'identity-or-metadata-unverified');
 assert.equal((await run(ask(body,'text/html'))).state,'unavailable');
 assert.equal((await run(ask({...body,html:'X'.repeat(65536)}))).state,'unavailable');
});

test('Do not infer a map failure from a loading card or merge repeated player labels',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const video=i=>`<iframe title="Přehrávač YouTube" src="https://www.youtube.com/embed/${i}"></iframe>`;
 await set(`<h1>Nahrávám…</h1><a href="/gis?SERVICE=WMS&amp;Request=GetMap&amp;format=image/png&amp;token=hidden-value">map</a>
 <a href="https://example.net/wmts/?request=GetCapabilities">capabilities</a>
 ${video(id)}${video('CCCCCCCCCCC')}${video('BBBBBBBBBBB?private=1')}${video(id).replace('youtube.com','youtube.com.invalid')}`);
 const result=await c.publicServiceHints(1);
 assert.equal(result.state,'observed');
 assert.deepEqual(result.items.map(x=>x.kind),['wms','wmts','youtube-embed','youtube-embed','youtube-embed']);
 assert.equal(result.items[0].request,'getmap');assert.equal(result.items[0].format,'image/png');
 assert.equal(result.items[1].request,'getcapabilities');
 assert.equal(result.items[2].id,id);assert.equal(result.items[2].label,result.items[3].label);
 assert.equal(result.oEmbed,undefined);
 assert.equal(result.surface.counts.serviceCandidates>=5,true);
 assert.doesNotMatch(JSON.stringify(result),/hidden-value|private=/);
 assert.equal((await c.publicServiceHints(1,{limit:2})).state,'partial');
 assert.equal((await c.publicServiceHints(1,{publicVideo:{id:'BBBBBBBBBBB',confirmPublic:true}})).oEmbed.state,'not-requested');
 await set('<h1>404 Page Not Found</h1>');
 const short=async compareTo=>(await c.publicServiceHints(1,{shortPublicText:true,...(compareTo?{compareTo}:{})})).shortText;
 const first=await short();
 await page.evaluate(()=>history.pushState(null,'','?different'));
 const repeat=await short(first.sample);
 assert.equal(repeat.sameText,true);assert.equal(repeat.sameAddress,false);
 await set('<h1>Content is back</h1>');
 const recovered=await short(repeat.sample);
 assert.equal(recovered.sameAddress,true);assert.equal(recovered.sameText,false);
 await set('界'.repeat(4300));
 assert.equal((await short()).state,'unavailable-or-out-of-bounds');
});

test('Service hints survive a partial layout sample without claiming the rest of the surface',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<h1>Loading</h1>'+Array.from({length:5},(_,i)=>'<a href="/gis?SERVICE=WMS&amp;layer='+i+'">Map</a>').join(''));
 // Spend the auxiliary budget at the first forced layout without delaying the reference read.
 await page.evaluate(()=>{
  let elapsed=0;
  Object.defineProperty(performance,'now',{value:()=>elapsed,configurable:true});
  const rects=Element.prototype.getClientRects;
  Element.prototype.getClientRects=function(){
   if(this.localName==='h1')elapsed+=500;
   return rects.call(this);
  };
 });
 const result=await c.publicServiceHints(1);
 assert.equal(result.state,'observed');
 assert.deepEqual(result.items.map(x=>x.kind),Array(5).fill('wms'));
 assert.equal(result.surface.state,'partial');
 assert.equal(result.surface.counts.serviceCandidates,5);
 assert.deepEqual(result.surface.serviceCounts,{surfaceScan:0,returned:5,overlap:0});
 assert.match(result.surface.next,/verify the selected/i);
 assert.doesNotMatch(result.surface.next,/publicServiceHints/);
 assert.equal(result.surface.counts.frames,0);
 const limited=await c.publicServiceHints(1,{limit:2});
 assert.equal(limited.state,'partial');
 assert.equal(limited.surface.state,'partial');
 assert.equal(limited.surface.counts.serviceCandidates,2);
 assert.deepEqual(limited.items.map(x=>x.ordinal),[1,2]);
});

test('Service candidate union counts each DOM element once even with encoded keys and repeated URLs',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 await set('<a href="/wms">A</a><a href="/wms">A</a><a href="/gis?%73ervice=wfs">B</a>'+
  '<a href="http://example.test/wmts">C</a><a href="/wmts?service=bad">D</a>');
 await page.evaluate(()=>Object.defineProperty(performance,'now',{value:()=>0,configurable:true}));
 const whole=await c.publicServiceHints(1);
 assert.deepEqual(whole.items.map(x=>x.kind),['wms','wms','wfs']);
 assert.equal(whole.surface.state,'observed');
 assert.equal(whole.surface.counts.serviceCandidates,5);
 assert.deepEqual(whole.surface.serviceCounts,{surfaceScan:4,returned:3,overlap:2});
 const short=await c.publicServiceHints(1,{limit:1});
 assert.equal(short.state,'partial');
 assert.equal(short.surface.state,'observed');
 assert.equal(short.surface.counts.serviceCandidates,4);
 assert.deepEqual(short.surface.serviceCounts,{surfaceScan:4,returned:1,overlap:1});
 assert.ok(short.items.every(x=>x.state==='untested'));
 await set('<a href="http://example.test/wms">Map</a>');
 const unsupported=await c.publicServiceHints(1);
 assert.equal(unsupported.surface.counts.serviceCandidates,1);
 assert.deepEqual(unsupported.items,[]);
 assert.match(unsupported.surface.next,/no supported match/i);
 await set('<p>No map here.</p>');
 const empty=await c.publicServiceHints(1);
 assert.deepEqual(empty.items,[]);
 assert.equal(empty.surface.counts.serviceCandidates,0);
 assert.equal(empty.surface.next,undefined);
});

test('Form names cannot prevent a public service read or substitute a short text sample',disposable,async t=>{
 const {c,page,set}=await fixture(t);
 const collisions=['matches','getAttribute','localName','childNodes','shadowRoot','nodeType','nodeName','parentElement'];
 const hidden=collisions.map(name=>'<input type=hidden name="'+name+'" value="private-value">').join('');
 const form='<form name="createTreeWalker">'+hidden+'<h1>Čtení 東京</h1><a href="/wfs?token=private">read</a></form>';
 await set(form);
 await page.evaluate(()=>Object.defineProperty(performance,'now',{value:()=>0,configurable:true}));
 const r=await c.publicServiceHints(1,{shortPublicText:true});
 assert.equal(r.state,'observed');
 assert.deepEqual(r.items.map(a=>a.kind),['wfs']);
 assert.equal(r.surface.counts.serviceCandidates,1);
 assert.equal(r.surface.counts.forms,1);
 assert.equal(r.shortText.sample.text.length,64);
 assert.doesNotMatch(JSON.stringify(r),/private-value|token=private/);
 await set(form+'<p>'+'文'.repeat(4097)+'</p>');
 const long=await c.publicServiceHints(1,{shortPublicText:true});
 assert.equal(long.shortText.state,'unavailable-or-out-of-bounds');
 assert.equal(long.items.length,1);
});
