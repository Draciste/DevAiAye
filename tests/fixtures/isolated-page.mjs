import { workflowFixtureEnv } from './workflow-state.mjs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { BrowserAccess } from '../../tools/browser-access.mjs';

const require=createRequire(new URL('../../runtime/package.json',import.meta.url));

export const disposable={skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:60000};
export async function setup(t){
 const path=await mkdtemp(join(tmpdir(),'devaiaye-observation-'));
 let browser;
 t.after(async()=>{try{await browser?.close();}finally{await rm(path,{recursive:true,force:true});}});
 browser=await require('playwright-core').chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 const client=new BrowserAccess('observation-contrast',{env:workflowFixtureEnv(t,path)});
 await client.ensureSessionOrigin();
 client.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
 client.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source',mode:'playwright-extension-pages'});
 client.pageProviderBinding092=async()=> 'source';
 client.identity=()=>page.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 client.targetCode=async(_tab,body)=>body;
 const context={URL,Buffer,setTimeout,clearTimeout,performance,readTrustedTarget:()=>client.identity()};
 client.run=async code=>JSON.parse(JSON.stringify(await runInNewContext(`(async target=>{${code}})`,context)(page)));
 const address='https://observation.invalid/fixture';
 await page.route(address,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><main></main>'}));
 await page.goto(address);

 client.effect=async(_tab,{code},_a,_b,{checkActionResult,admissionGuard}={})=>{
  admissionGuard?.();
  const action=await runInNewContext('('+code+')',context)(page);
  checkActionResult?.(action);return {result:action,operation:{state:'confirmed'}};
 };

 client.effectIdentity=async()=>{const v=await client.identity();return {...v,observation:v};};
 return {page,client,set:html=>page.evaluate(html=>{document.body.innerHTML=html;},html)};
}
