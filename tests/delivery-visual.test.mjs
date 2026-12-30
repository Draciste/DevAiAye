import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { cleanCliError } from '../tools/cli-output.mjs';
import { mcpErrorResult } from '../tools/mcp-result.mjs';
import { createRequire } from 'node:module';
import { setup, disposable } from './fixtures/isolated-page.mjs';
const lib=createRequire(new URL('../runtime/package.json',import.meta.url));

test('A14 a missing, boxless, overflowing, moved or unpainted mask cannot publish a required PNG',disposable,async t=>{
 const {client,page,set}=await setup(t);
 await mkdir(client.dir,{recursive:true});
 await page.setViewportSize({width:320,height:200});
 const base='<style>body{margin:0}div{position:absolute;left:40px;top:50px;width:80px;height:60px;background:#ffdd11}</style>';
 const capture=async (k,body,options={},accepted=false)=>{
  await set(base+body);
  const output=join(client.dir,k+'.png');
  const work=client.captureParityVisual(1,{output,mask:['#m'],maskPolicy:'require-covered',scale:'css',...options});
  if(accepted)return work;
  await assert.rejects(work,e=>{
   assert.equal(e.code,'CAPTURE_MASK_UNVERIFIED');
   assert.equal(e.diagnostic.output,'not-published');assert.ok(e.diagnostic.field.startsWith('mask/'));
   assert.ok(Number.isInteger(e.diagnostic.count));assert.ok(e.diagnostic.reason);
   for(const shown of [cleanCliError(e),mcpErrorResult(e)]){
    assert.equal(shown.code,e.code);
    for(const key of ['kind','phase','output','field','reason','count','next'])assert.equal(shown.diagnostic?.[key],e.diagnostic[key],k+' '+key);
    assert.doesNotMatch(JSON.stringify(shown.diagnostic),/#m/);
   }
   return true;
  },k);
  assert.equal(existsSync(output),false);
 };
 const solid='<div id="m"></div>';
 const ok=await capture('single',solid,{},true);
 assert.equal(ok.maskCheck.selectors[0].pixelsChecked,4800);
 assert.equal(ok.maskCheck.verified,true);
 const data=await lib('sharp')(await readFile(ok.output)).extract({left:40,top:50,width:80,height:60}).removeAlpha().raw().toBuffer();
 for(let n=0;n<data.length;n+=3)assert.deepEqual([...data.subarray(n,n+3)],[255,0,255]);
 await capture('gone','<div id="old"></div>');
 await capture('zero','<div id="m" style="display:contents"><div></div></div>');
 await capture('out','<div id="m" style="width:24px"><div style="left:0;top:0"></div></div>');
 await capture('part',solid,{mask:['#m','#also']});
 await capture('counts',solid,{maskCounts:[2]});
 const report=await capture('optional',solid,{maskPolicy:'report',mask:['#m','#also']},true);
 assert.equal(report.maskCheck.verified,false);assert.equal(report.maskCheck.selectors[1].count,0);
 const screenshot=page.screenshot.bind(page);
 page.screenshot=options=>screenshot({...options,mask:[]});
 await capture('ignored',solid);
 page.screenshot=async options=>{
  const data=await screenshot(options);
  await page.locator('#m').evaluate(node=>node.style.left='50px');
  return data;
 };
 await capture('moved',solid);
});

test('A14 B02 a capture identifies scroll movement and checks the requested PNG coordinates',disposable,async t=>{
 const {client,page,set}=await setup(t);
 await mkdir(client.dir,{recursive:true});
 await page.setViewportSize({width:320,height:200});
 await set('<style>body{margin:0;height:1500px}#m{position:absolute;top:850px;left:40px;width:80px;height:60px;background:red}</style><div id=m></div>');
 for(const mode of ['element','fullPage','clip']){
  await page.evaluate(y=>scrollTo(0,y),mode==='element'?0:800);
  const r=await client.captureParityVisual(1,{mode,scale:'css',mask:['#m'],maskPolicy:'require-covered',maskCounts:[1],
   ...(mode==='clip'?{clip:{x:20,y:25,width:120,height:120}}:mode==='element'?{selector:'#m'}:{acknowledgeCost:true}),output:join(client.dir,mode+'.png')});
  assert.equal(r.maskCheck.verified,true);assert.equal(r.maskCheck.selectors[0].pixelsChecked,4800);
  assert.equal(r.scrollChanged,mode==='element');
 }
});
