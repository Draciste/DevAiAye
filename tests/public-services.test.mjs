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
