import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,mkdtemp,readFile,realpath,rm,symlink,writeFile} from 'node:fs/promises';
import {createRequire,registerHooks} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {analyzeEncodedArtifact} from '../tools/artifact-analysis057.mjs';
import {text056Methods} from '../tools/browser-text056.mjs';
import {readBoundedJSON} from '../tools/bounded-json.mjs';
import {readText066} from '../tools/data-boundary066.mjs';
import {fieldRuntime} from '../tools/field-runtime.mjs';
import {compareVisual} from '../tools/parity-artifacts.mjs';
import {interaction073Methods} from '../tools/browser-interaction073.mjs';
import {summarizeFieldImages069} from '../tools/field-evidence069.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {PNG}=require('pngjs');
const execute=promisify(execFile);

async function temporary(t){
 const dir=await mkdtemp(path.join(await realpath(tmpdir()),'devaiaye-086-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}

test('missing native Sharp blocks annotated capture before browser work and preserves partial metadata',async t=>{
 const dir=await temporary(t),image=path.join(dir,'fixture.png'),output=path.join(dir,'annotated.png');
 const bytes=PNG.sync.write(new PNG({width:8,height:8}));
 await writeFile(image,bytes);
 const identity={document:'fixture-document',url:'https://example.test/'};
 const reads=[];
 const browser={
  leases:new Map([[7,{connectionDocument:'fixture-connection'}]]),
  identity:async()=>{reads.push('identity');return identity;},
  targetCode:async(_id,code)=>code,
  run:async(code)=>{
   assert.match(code,/target\.screenshot\(/);
   reads.push('screenshot');
   return {snapshot:{identity,coverage:{},boxes:[],viewport:{width:8,height:8}},image:bytes.toString('base64')};
  }
 };
 const capture=()=>interaction073Methods.annotatedCapture073.call(browser,7,{output});
 const summarize=async()=>(await summarizeFieldImages069({variants:[
  {namespace:'test',type:'image',id:'fixture',variant:'source',path:image,source:'local fixture'}
 ]})).variants[0];
 const hook=registerHooks({resolve(specifier,context,next){
  if(specifier==='sharp')throw Object.assign(Error('Fixture: Sharp platform binding failed to load'),{code:'MODULE_NOT_FOUND'});
  return next(specifier,context);
 }});
 let partial;
 try{
  await assert.rejects(capture(),{code:'IMAGE_CODEC_UNAVAILABLE',dispatch:'not-attempted',effectUnknown:false});
  assert.deepEqual(reads,[]);
  assert.equal(existsSync(output),false);
  partial=await summarize();
  assert.equal(partial.local.dimensionSource,'not-run');
  assert.equal(partial.local.dimensionReason,'image-codec-unavailable');
  assert.equal(partial.assessment,'unverified');
 }finally{hook.deregister();}
 const complete=await summarize();
 assert.deepEqual(complete.local.dimensions,{width:8,height:8});
 assert.equal(complete.local.sha256,partial.local.sha256);
 assert.equal(complete.local.dimensionSource,'metadata-read');
 assert.equal((await capture()).kind,'annotated-capture073');
 assert.deepEqual(reads,['identity','screenshot','identity']);
 assert.equal(PNG.sync.read(await readFile(output)).width,8);
});

test('regular artifacts work and a linked parent is refused by all bounded readers',async t=>{
 const dir=await temporary(t),real=path.join(dir,'real'),linked=path.join(dir,'alias');
 await mkdir(real);
 await writeFile(path.join(real,'sample.json'),'{"value":"fixture"}');
 await symlink(real,linked,process.platform==='win32'?'junction':'dir');
 const regular=path.join(real,'sample.json'),aliased=path.join(linked,'sample.json');
 assert.equal((await readBoundedJSON(regular)).value,'fixture');
 assert.equal(await readText066(regular),'{"value":"fixture"}');
 assert.equal((await analyzeEncodedArtifact({path:regular})).source.bytes,19);
 await assert.rejects(readText066(aliased),{code:'DATA_INVALID'});
 await assert.rejects(readBoundedJSON(aliased),{code:'DATA_INVALID'});
 await assert.rejects(analyzeEncodedArtifact({path:aliased}),{code:'LOCAL_INPUT_REJECTED'});
 await assert.rejects(text056Methods.verifyText.call({},2,{
  source:{selector:'main',kind:'textContent'},expected:{path:aliased},difference:{acknowledge:true,contextChars:8}
 }),{code:'LOCAL_INPUT_REJECTED'});
});

test('leaf links are rejected without publishing a derived artifact',async t=>{
 const dir=await temporary(t),input=path.join(dir,'file'),link=path.join(dir,'link'),output=path.join(dir,'output');
 await writeFile(input,'synthetic');
 try{await symlink(input,link,'file');}
 catch(error){if(process.platform==='win32'&&['EPERM','EACCES'].includes(error.code)){t.skip('Windows file-symlink privilege unavailable');return;}throw error;}
 await assert.rejects(analyzeEncodedArtifact({path:link,output}),{code:'LOCAL_INPUT_REJECTED'});
 assert.equal(existsSync(output),false);
});

test('PNG comparison retains its measurements and leaves the calling loop available',async t=>{
 const dir=await temporary(t),baseline=path.join(dir,'a.png'),current=path.join(dir,'b.png'),output=path.join(dir,'diff.png');
 const a=new PNG({width:200,height:100});
 a.data.fill(255);
 await writeFile(baseline,PNG.sync.write(a));
 a.data[0]=0;
 await writeFile(current,PNG.sync.write(a));
 const environment={dpr:1,viewport:{width:200,height:100},userAgent:'fixture',fonts:[],mode:'viewport'};
 const request={baseline,current,output,baselineEnvironment:environment,currentEnvironment:environment,exactRGBA:true};
 let settled=false;
 const run=compareVisual(request).finally(()=>{settled=true;});
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(settled,false);
 const receipt=await run;
 assert.equal(receipt.exactChangedPixels,1);
 assert.equal(receipt.width,200);
 assert.equal(PNG.sync.read(await readFile(output)).height,100);
 assert.equal((await compareVisual({...request,currentEnvironment:{...environment,dpr:2}})).state,'environment-mismatch');
 const tooSmall=path.join(dir,'too-small.png');
 await assert.rejects(compareVisual({...request,maxPixels:1000,output:tooSmall}),{code:'PNG_PREFLIGHT_REJECTED'});
 assert.equal(existsSync(tooSmall),false);
});

test('CLI and stdio MCP use the bounded PNG worker and return its measured result',async t=>{
 const dir=await temporary(t),input=path.join(dir,'image.png'),requestFile=path.join(dir,'request.json');
 const source=new PNG({width:2,height:3});
 await writeFile(input,PNG.sync.write(source));
 const info={dpr:1,viewport:{width:2,height:3},userAgent:'fixture',fonts:[],mode:'viewport'};
 const args={baseline:input,current:input,baselineEnvironment:info,currentEnvironment:info};
 await writeFile(requestFile,JSON.stringify({...args,output:path.join(dir,'cli.png')}));
 const cli=fileURLToPath(new URL('../bin/devaiaye.mjs',import.meta.url));
 const {stdout}=await execute(process.execPath,[cli,'parity','compareVisual','--request-file',requestFile]);
 const cliResult=JSON.parse(stdout);
 assert.equal(cliResult.ok,true);
 assert.equal(cliResult.result.changedPixels,0);
 const {Client}=require('@modelcontextprotocol/sdk/client/index.js');
 const {StdioClientTransport}=require('@modelcontextprotocol/sdk/client/stdio.js');
 const client=new Client({name:'visual-regression',version:'1'});
 const entry=fileURLToPath(new URL('../bin/devaiaye-mcp.mjs',import.meta.url));
 const transport=new StdioClientTransport({env:{DEVAIAYE_MCP_SDK:process.env.DEVAIAYE_MCP_SDK??'1',DEVAIAYE_UPDATE_MODE:'manual'},command:process.execPath,args:[entry],stderr:'pipe'});
 t.after(()=>client.close());
 await client.connect(transport);
 const raw=await client.callTool({name:'devaiaye_artifact',arguments:{method:'compareVisual',request:{...args,output:path.join(dir,'mcp.png')}}});
 assert.notEqual(raw.isError,true);
 const result=JSON.parse(raw.content[0].text);
 assert.equal(result.changedPixels,0);
 assert.equal(result.height,3);
});

function fixtureNode(type,tag,text,children=[],attributes={}){
 const node={nodeType:type,tagName:tag,nodeValue:text,firstChild:children[0]??null,
  matches:selector=>selector==='.excluded'&&tag==='SCRIPT',closest:()=>null,
  getAttribute:name=>attributes[name]??null};
 for(let i=0;i<children.length;i++){
  children[i].parentNode=node;
  children[i].parentElement=node;
  children[i].nextSibling=children[i+1]??null;
 }
 return node;
}

test('an exact Unicode text boundary stays complete unless an eligible value remains',t=>{
 const txt=str=>fixtureNode(3,null,str),row=(...children)=>fixtureNode(1,'MAIN',null,children);
 const previous={document:globalThis.document,location:globalThis.location};
 t.after(()=>Object.assign(globalThis,previous));
 let selected;
 globalThis.document={querySelector:()=>selected};
 globalThis.location={href:'https://fixture.invalid/'};
 const read=(root,options={})=>{
  selected=root;
  return fieldRuntime({selector:'main',exclude:['.excluded'],maxNodes:30,maxChars:2,maxItems:10,
   includeFormValues:false,...options});
 };
 const exact=read(row(txt('Ž🐎'),fixtureNode(8),fixtureNode(1,'SCRIPT',null,[txt('ignored')])));
 assert.equal(exact.text,'Ž🐎');
 assert.equal(exact.coverage.truncated,false);
 assert.equal(exact.coverage.endReason,'end-of-scope');
 assert.equal(read(row(txt('Ž🐎'),txt('x'))).coverage.endReason,'maxChars');
 assert.equal(read(row(txt('Ž🐎'),fixtureNode(8)),{maxNodes:2}).coverage.endReason,'maxNodes');
 const button=fixtureNode(1,'BUTTON',null,[],{'aria-label':'A'});
 assert.deepEqual(read(row(txt('Ž🐎'),button),{independentBudgets:true}).items,[{tag:'button','aria-label':'A'}]);
 assert.equal(read(row(txt('Ž🐎'),button)).coverage.endReason,'maxChars');
});
