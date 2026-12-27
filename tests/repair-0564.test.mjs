import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {disposable,setup} from './fixtures/isolated-page.mjs';
import {describeCatalogue} from '../tools/function-catalogue.mjs';
import {selectEventWindow} from '../tools/event-window.mjs';
import {assessExtractionCoverage} from '../tools/datamining057.mjs';
import {extendedSummary} from '../tools/trial-analysis.mjs';
import {closureEvidence070} from '../tools/owned-lifecycle070.mjs';
import {inspectPortableProvider,launchPortableProvider} from '../tools/portable-provider.mjs';

const text=readFileSync(new URL('../docs/FIELD100.md',import.meta.url),'utf8');
const doc=JSON.parse(text.slice(0,text.indexOf('"generationReference":')).split('```json').at(-1)+text.slice(text.indexOf('"generationReference":')).split('```')[0]);
const receipt=async cb=>{try{return await cb()}catch(e){return {code:e.code??e.message.slice(0,68)}}};
const item='<span class=method>Osobní odběr ihned</span>', other='<div class=stock data-turn="A2"><b>Brno</b> <span>5 ks</span> $</div>';
const base='<article lang="cs-CZ"><div class=price data-turn="A2" data-quote="p1">1 290 Kč</div><div><span class=sku>A42</span><input type=radio class=variant checked value=L><span class=seller>Shop A</span></div>AA<div class=stock data-turn="A2" id=prg><span class=branch>Praha</span> <span class=source>Prodejna</span> <span class=size>L</span> <span class=merchant>Shop A</span> <span class=count>4 ks</span> $</div>BB</article><p id=w>Next</p>';

test('branch custody and issuer identity gate a real workflow including resumed reads',disposable,async t=>{
 const {client:c,set,page}=await setup(t);
 const logs=[];
 let count=0; const orig=c.readPage.bind(c); c.readPage=async(...args)=>{if(args[1]?.selector==='#w')count++;return orig(...args)};
// pickup is an invalid schema control. Only fulfilment is a supported field.
for (const kind of ['fulfilment','pickup'])for(const [id,where,turn] of [['valid','same'],['after','after'],['before','before'],['before-old','before','A1'],['after-old','after','A1'],['missing','missing'],['tomorrow','tomorrow'],['twice','twice'],['earlier-same-count','before','A1'],['same-count','after']]){
 for(const mode of ['minimum','both','literal','raw-literal']){
  let opts=structuredClone(doc);opts.fields.push({kind,selector:'.method'});opts.verifyOffer.expected[kind]='Osobní odběr ihned';
  if(mode!=='minimum') opts.verifyOffer.expected['branch-stock']='4 ks';if(mode.endsWith('literal'))delete opts.verifyOffer.minimumStock;if(mode==='literal')opts.fields=opts.fields.filter(f=>f.kind!=='stock-seller');
  const sib=other.replace('A2',turn||'A2').replace('5 ks',id.includes('same-count')?'4 ks':'5 ks').replace('$',['before','after','twice'].includes(where)?item:'');
  const html=base.replace('$',['same','twice'].includes(where)?item:where==='tomorrow'?item.replace('ihned','zítra'):'').replace('AA',where==='before'?sib:'').replace('BB',where==='before'?'':sib);
  await one('F13-'+kind,id,html,opts,mode);
 }
}
for(const [id,note,repl] of [
 ['label-conflict','',['class=count','class=count aria-label="1 ks"']],
 ['title-conflict','',['class=count','class=count title="1 ks"']],
 ['child-conflict','',['class=count','class=count data-turn="A1"']],
 ['label-match','',['class=count','class=count data-turn="A2" aria-label="4 ks" title="4 ks"']],
 ['valid',''],['only-one','Poslední kus'],['not-pickup','Vyzvednutí není možné'],['pickup-slovak','Nedá sa vyzdvihnúť'],['pickup-fr','Retrait impossible'],['pickup-en','Delivery only'],['negative','Není skladem'],['aria','<span role=img aria-label="Není skladem">✕</span>'],['aria-yes','<span role=img aria-label="Skladem">✓</span>'],['aria-id','<span role=img aria-labelledby=ref>✕</span><span id=ref hidden>Není skladem</span>'],['svg','<svg width=30 height=30 role=img><title>Není skladem</title><text x=1 y=22>✕</text></svg>'],['aria-hidden','<span role=img hidden aria-label="Není skladem">✕</span>'],['short','',['4 ks','2 ks']],['sku-square','',['A42','A4²']],['sku-circle','',['A42','A④②']],['sku-wrong','',['A42','A43']],['other-size','',['>L<','>XL<']],['other-variant','',['>L<','>ℒ<']],['seller','',['>Shop A<','>Shop B<']],['total','',['1 290 Kč','Součet položek (3) 1 290 Kč']],['final','',['1 290 Kč','K úhradě za objednávku 1 290 Kč']],['unit','',['1 290 Kč','1 290 Kč za 100 gramů']],['unit-ctl','',['1 290 Kč','1 290 Kč / 100 ml']],['stock-clip','',['id=prg','id=prg style="clip-path:inset(100%)"']],['stock-clip-off','',['id=prg','id=prg style="clip-path:circle(3px at 2000px 900px)"']],['stock-other','',['id=prg','id=prg style="clip-path:polygon(0 0,0 0,0 0)"']],['stock-opacity','',['id=prg','id=prg style="opacity:0"']]]){
 let html=base.replace('$',note).replace('AA','').replace('BB','');if(repl)html=html.replace(...repl);await one('combined',id,html,doc,'minimum');
}
async function one(group,id,html,opts,mode){
 await set(html);const ver=await receipt(()=>c.readProductOffer(1,opts));count=0;
 const r=await receipt(()=>c.runWorkflow(1,{runId:'combi-'+randomUUID(),sourcePolicy:'document',plan:{preset:'read',steps:[{id:'p',kind:'read',method:'readProductOffer',args:opts},{id:'downstream',kind:'read',method:'readPage',dependsOn:['p'],args:{selector:'#w',collectControls:false}}]}}));
 logs.push({group,id,mode,call:count,verified:ver.verification?.comparable,block:ver.verification?.blockers,directError:ver.code,workflow:r.status,error:r.code,visible:await page.locator('#prg .method').count(),html});
}

 for(const row of logs){
  const valid=['valid','aria-yes','aria-hidden','label-match'].includes(row.id)&&row.group!=='F13-pickup'&&row.mode!=='raw-literal';
  const invalid=row.group==='F13-pickup'||row.mode==='raw-literal';
  if(invalid)assert.equal(row.directError,'INVALID_ARGUMENT');
  else {assert.ifError(row.directError);assert.equal(row.verified,valid,row.id);}
  assert.equal(row.call,Number(valid),JSON.stringify([row.group,row.mode,row.id,row.block,row.error]));
 }
 const variants=logs.filter(r=>r.group==='F13-fulfilment'&&r.mode==='minimum');
const groups=logs.filter(r=>r.group==='combined');
for(const [a,b] of [['valid','valid'],['valid','after'],['valid','before-old'],['after','after'],['after','before'],['after','valid'],['before-old','before-old'],['same-count','same-count'],['after','missing'],['after','after-old']]){
 const opts=structuredClone(doc);opts.fields.push({kind:'fulfilment',selector:'.method'});opts.verifyOffer.expected.fulfilment='Osobní odběr ihned';
 await runPair(variants,a,b,opts);
}
for (const b of ['stock-clip','aria','aria-id','sku-square','sku-circle','only-one','negative','unit','total']) {
 await runPair(groups,'valid',b,doc);
 if(b!=='negative')await runPair(groups,b,b,doc)
}
async function runPair(list,a,b,opts){
 const fetch=k=>list.find(x=>x.id===k).html;const runId='iq-res-'+randomUUID();
 const go=resume=>c.runWorkflow(1,{runId,resume,persist:true,plan:{preset:'read',steps:[
 {id:'p',kind:'read',method:'readProductOffer',args:opts},
 {id:'next',kind:'read',method:'readPage',dependsOn:['p'],precondition:{selector:'#ready',timeoutMs:310},args:{selector:'#w',collectControls:false}}
 ]}});
 await set(fetch(a));count=0;const start=await go(false);assert.equal(count,0);
 const row={from:a,to:b,pre:start.steps.map(s=>s.status),callsBefore:count};
 await set(fetch(b)+'<span id=ready>yes</span>');const final=await receipt(()=>go(true));
 Object.assign(row,{callsAfter:count,result:final.code??final.status,tail:final.steps?.at(-1)?.status});assert.equal(row.callsAfter,Number(b==='valid'),a+' => '+b);

}

});
test('stock counterevidence across languages and benign near matches',disposable,async t=>{
 const {client:c,set}=await setup(t);
 const cases=[
  ["Null auf Lager", false],
  ["Nicht verfügbar", false],
  ["Keine Abholung möglich", false],
  ["Nur Versand", false],
  ["Abholung nicht möglich", false],
  ["0 Stück abholbereit", false],
  ["Non disponible", false],
  ["Retrait impossible", false],
  ["Épuisé", false],
  ["Pas en stock", false],
  ["Aucun exemplaire disponible", false],
  ["Brak możliwości odbioru", false],
  ["Nie można odebrać", false],
  ["Brak w sprzedaży", false],
  ["0 sztuk dostępnych", false],
  ["Nedá sa vyzdvihnúť", false],
  ["Vyzvednutí není možné", false],
  ["Vyzvednutí pouze na objednávku", false],
  ["Není možné vyzvednout", false],
  ["Vyprodáno", false],
  ["Skladem až zítra", false],
  ["Na objednání", false],
  ["Pro vyzvednutí zbývá 1 kus", false],
  ["Výdej na pobočce pozastaven", false],
  ["K vyzvednutí: 1 ks", false],
  ["K odběru: 2 ks", false],
  ["Zbývá pouze 1 ks", false],
  ["Zbývá jen 1 ks", false],
  ["K dispozici jen 1 ks", false],
  ["Only 1 item left", false],
  ["Currently unavailable", false],
  ["Pickup not available", false],
  ["No pickup", false],
  ["Delivery only", false],
  ["For shipping only", false],
  ["Available for collection: 1", false],
  ["1 unit left", false],
  ["Only 1 remaining", false],
  ["0 available now", false],
  ["Zero available", false],
  ["Not currently available", false],
  ["Pickup unavailable", false],
  ["No pickup available", false],
  ["Store pickup is unavailable", false],
  ["Výdej za 2 dny", false],
  ["Není k vyzvednutí", false],
  ["Na prodejně zbývají 2 ks", false],
  ["0 ks volných", false],
  ["0 ks již prodáno", true],
  ["0 ks rezervováno", true],
  ["No reservations", true],
  ["No pickup fee", true],
  ["Four items", true],
  ["Three items", false],
  ["Three items sold yesterday", true],
  ["Skladem ihned", true],
  ["Pickup available", true],
  ["<i hidden>Sold out</i>", true]
 ];
 const wrong=[];
 for(const [note,expected] of cases){
  await set(base.replace('$',note).replace('AA','').replace('BB',''));
  const r=await c.readProductOffer(1,doc);
  if(r.verification.comparable!==expected)wrong.push([note,expected,r.verification.blockers]);
 }
 assert.deepEqual(wrong,[]);
});
test('a clipped or negative acknowledgment cannot confirm the click',{...disposable,timeout:120000},async t=>{
 const {client:c,set,page}=await setup(t);
 for (const [id,style,word] of [['visible','none'],['circle-away','circle(10px at 220px 200px)'],['ellipse-away','ellipse(4px 8px at -110px -100px)'],['zero','inset(100%)'],['visible-circle','circle(85px at 80px 20px)'],['polygon-away','polygon(210px 110px,270px 200px,220px 230px)'],['only-padding','circle(7px at 150px 20px)'],['negative','none','Not Saved'],['path-away','path(\'M210 130 H240 V160 H210 Z\')'],['polygon-control','polygon(0px 0px,170px 0px,170px 40px,0px 40px)']]){
 await set('<style>body{margin:0;background:white}output{color:black;font:24px Arial;display:block;width:170px;height:40px}button{position:absolute;top:80px}</style><output style="clip-path:'+style+'">Pending</output><button onclick="this.dataset.n=1;document.querySelector(\'output\').textContent=\''+(word??'Saved')+'\'">save</button>');
 const z=await receipt(()=>c.actOn(1,{kind:'click',selector:'button',postcondition:{selector:'output',text:'Saved',textMode:'rendered-equals'},postconditionMode:'transition',timeoutMs:4000,postconditionTimeoutMs:1600}));
 const w=await receipt(()=>c.waitForState(1,{selector:'output',text:'Saved',textMode:'rendered-equals',timeoutMs:1600}));
 const e=await receipt(()=>c.waitForState(1,{selector:'output',text:'Saved',textMode:'exact',timeoutMs:1600}));

 const good=['visible','visible-circle','polygon-control'].includes(id);
 assert.equal(await page.locator('button').getAttribute('data-n'),'1',id);
 assert.equal(z.code===undefined,good,JSON.stringify({id,z}));
 if(!good)assert.equal(z.code,'ACTION_POSTCONDITION_NOT_OBSERVED',id);
 assert.equal(w.observed?.selectedCount,1,JSON.stringify({id,w}));
 assert.equal(w.observed.selected,good,id);
 assert.equal(w.state==='ready',good,id);
 if(id==='negative'){assert.equal(e.state,'ready');assert.equal(e.matchKind,'substring');assert.match(e.confirmationHint,/negative/);}
 }
});

test('compact and detailed controls name safe buttons without projecting typed values',disposable,async t=>{
 const {client:c,set}=await setup(t);
 await set('<form><input type=button value="Kup teď"><button><img alt="Košík"></button><input type=image alt="Home"><input type=password value=PRIVATE_X><input type=text value=PRIVATE_Y></form>');
 for(const detail of [undefined,'evidence']){
  const r=await c.controlCandidates(1,{selector:'body',includeFormFields:true,...(detail?{detail}:{})});
  const controls=r.subtrees[0].controls;
  assert.ok(controls.some(x=>x.label==='Kup teď'&&x.labelSource==='value-attribute'));
  assert.ok(controls.some(x=>x.label==='Košík'&&x.labelSource==='child-image-alt'));
  assert.ok(controls.some(x=>x.label==='Home'&&x.labelSource==='alt'));
  assert.ok(controls.every(x=>!x.label.includes('PRIVATE_')));
 }
 for(const [css,shown] of [['display:contents;opacity:0',true],['opacity:0',false]]){
  await set('<div style="'+css+'"><button>Submit</button></div>');
  const r=await c.controlCandidates(1,{selector:'body',includeContext:true});
  assert.equal(r.subtrees[0].controls[0].context.visible,shown,css);
 }
});
test('Slovak and Polish challenges require visible context and exclude quotations',disposable,async t=>{
 const {client:c,set}=await setup(t);
 for(const msg of ['Prosím, potvrďte, že ste z mäsa a kostí','Potwierdź, że jesteś człowiekiem']){
  for(const [html,want] of [['<h1>'+msg+'</h1>',true],['<article><p>'+msg+'</p></article>',false],['<h1 hidden>'+msg+'</h1>',false]]){
   await set(html);
   const v=await c.readPage(1,{selector:'body',collectControls:false,readinessHint:true});
   assert.equal(!!v.readinessHint?.hints?.length,want,html);
  }
 }
});
test('same provider closure can coexist with a retained tab, absence or no native observation',()=>{
 const raw={closeRequest:'already-closed',closed:true,verification:{state:'page-closure-observed'},next:'generic'};
 for(const [id,state,expected] of [[4,'removed','absent-observed'],[4,'present','present-observed'],[5,'removed','unverified']]){
  const r=closureEvidence070({...raw,tabWitness:{basis:'paired-tab-witness',state,nativeTabId:id}},{scoped:true,pairedNativeTabId:4});
  assert.equal(r.nativeTabState,expected);assert.equal(r.cleanupSummary.closeDispatch,'skipped');
  if(expected!=='absent-observed')assert.match(r.cleanupSummary.next,/No close was sent/);
  assert.equal(r.automaticReplay,false);
 }
});
test('time and identity errors are explicit while mixed scripts keep exact identities',()=>{
 for(const id of ['  ','\u200B','\u034F','\uFEFF','\u2067','\0','\ud800']){
  assert.throws(()=>assessExtractionCoverage({observedIds:[id],declaredTotal:1}));
 }
 assert.doesNotThrow(()=>assessExtractionCoverage({observedIds:['水','A④②','e\u0301','👩‍💻']}));
 for(const until of ['2026-02-29T04:20:00Z','2026-01-11T08:03:00.0100Z','2026-01-11T08:03:00-00:00','2026-03-10T00:00:00.100','2026-01-01T22:42:00+07:60']){
  assert.throws(()=>selectEventWindow({until,events:[],elapsedMs:50}),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
 }
});
test('trial recovery is distinguishable from an uninterrupted final success',()=>{
 const group=states=>states.map((state,i)=>({state,ticket:'t'+i,reasons:[],unsafe:false}));
 const groups=[group(['passed','failed','passed']),group(['failed','passed']),group(['passed','failed'])];
 const r=extendedSummary({rounds:3,tasks:[{id:'one'}]},groups,groups.flat(),{passed:2,failed:1},()=>0,0);
 assert.equal(r.cleanCompletions,2);assert.equal(r.uninterruptedCleanCompletions,1);
 assert.deepEqual(r.recoveredAfterPass,['t2']);assert.deepEqual(r.unconfirmedAfterPass,['t1']);
});
test('build hints identify the selected default engine without exposing local paths',async()=>{
 const load=()=>({firefox:{executablePath:()=>String.raw`C:\Private\firefox-1588\firefox.exe`,launch:()=>{throw Error('missing');}}});
 const r=await inspectPortableProvider({load,exists:()=>{throw Error('missing');}});
 assert.equal(r.enginesStatus.firefox.defaultBuild,'firefox-1588');
 assert.equal(r.enginesStatus.firefox.state,'unavailable');
 const {startDisposableScenario084}=await import('../tools/disposable-scenarios084.mjs');
 const missing=()=>({firefox:{...load().firefox,launchServer(){throw Error("Executable doesn't exist at Private");}}});
 await assert.rejects(startDisposableScenario084({engine:'firefox',scenario:'kanban',disposable:true},{load:missing}),
  e=>e.code==='ENGINE_UNAVAILABLE'&&e.dispatch==='not-attempted'&&/firefox-1588/.test(e.message)&&!e.message.includes('Private'));
 await assert.rejects(launchPortableProvider({engine:'firefox',disposable:true,load}),e=>e.code==='ENGINE_UNAVAILABLE'&&/firefox-1588/.test(e.message)&&!e.message.includes('Private'));
});
test('Czech catalogue queries lead to real routes and help accepts either order',()=>{
 for(const [query,id] of [['rámeček','browser.frameSummary'],['katalog','cli.catalog'],['přečti PDF','local.inspectBrowserArtifact'],['cena a dostupnost','browser.readProductOffer'],['karta','browser.tabs'],['počkat na výsledek','browser.waitForState'],['virtuální seznam','browser.traverseVirtualList']]){
  assert.ok(describeCatalogue({query}).items.some(x=>x.id===id),query);
 }
 assert.equal(describeCatalogue({query:'nesmyslzzr'}).matched,0);
 for(const cmd of ['catalog','doctor']){
  const cli=args=>spawnSync(process.execPath,['bin/devaiaye.mjs',...args],{encoding:'utf8',timeout:15000,windowsHide:true,env:{...process.env,DEVAIAYE_UPDATE_MODE:'manual'}});
  const a=cli(['help',cmd]),b=cli([cmd,'--help']);
  assert.equal(a.status,0,a.stderr);assert.equal(b.status,0,b.stderr);
  assert.ok(a.stdout.trim());assert.deepEqual(JSON.parse(a.stdout),JSON.parse(b.stdout));
 }
});
