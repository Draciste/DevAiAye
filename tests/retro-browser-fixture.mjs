import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {BrowserAccess} from '../tools/browser-access.mjs';

const require=createRequire(new URL('../runtime/package.json',import.meta.url));
export const disposable={skip:process.env.DEVAIAYE_TEST_DISPOSABLE_CHROME!=='1',timeout:90000};

// Only the provider transport and tab lease are local fixtures. All actions
// use the production admission checks, operation journal and return envelope.
export async function fixture(t,engine='chrome'){
 if(!['chrome','firefox','webkit','chromium'].includes(engine))throw Error('Unknown fixture browser');
 const dir=await mkdtemp(join(tmpdir(),'devaiaye-browser-'));
 let browser;
 t.after(async()=>{try{await browser?.close();}finally{await rm(dir,{recursive:true,force:true});}});
 browser=engine==='chrome'?await require('playwright-core').chromium.launch({channel:'chrome',headless:true}):
   await require('playwright')[engine].launch({headless:true});
 const session=await browser.newContext({locale:'cs-CZ',timezoneId:'Europe/Prague'});
 const page=await session.newPage();
 const c=new BrowserAccess('browser-probes',{env:{...process.env,DEVAIAYE_STATE_DIR:dir,LOCALAPPDATA:dir,XDG_STATE_HOME:dir,DEVAIAYE_UPDATE_MODE:'manual'}});
 await c.ensureSessionOrigin();
 c.leases.set(1,{owned:true,tabId:1,creationId:'original',claimGeneration:'generation',connectionDocument:'source'});
 c.info=async()=>({extensionVersion:'0.0.0',connectionDocument:'source',mode:'playwright-extension-pages'});
 c.pageProviderBinding092=async()=> 'source';
 c.identity=()=>page.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
 c.effectIdentity=async()=>{const v=await c.identity();return {...v,observation:v};};
 c.targetCode=async(_tab,body)=>body;
 const context={URL,Buffer,setTimeout,clearTimeout,performance,readTrustedTarget:()=>c.identity()};
 c.run=async code=>JSON.parse(JSON.stringify(await runInNewContext('(async target=>{'+code+'})',context)(page)));
 const address='https://observation.invalid/fixture';
 await page.route('**/*',r=>r.request().url()===address?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><main></main>'}):r.abort());
 await page.goto(address);
 const set=html=>page.evaluate(html=>{document.body.innerHTML=html;},html);
 return {c,page,set,dir};
}
