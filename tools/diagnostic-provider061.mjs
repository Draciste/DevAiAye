import {resolveLighthouseEndpoint064} from './lighthouse-plan064.mjs';
import {lighthouseAuditSchema064} from './lighthouse-provider064.mjs';
import {createRequire} from 'node:module';
import {captureHeap061,analyzeHeap061,analyzeTrace061,lighthouse061,diagnostic061Schemas} from './diagnostic-adoption061.mjs';

// A supported direct-CDP adapter, separate from the user's extension connection.
// Caller explicitly selects an already authorized local test-browser endpoint.
export async function captureProviderHeap({endpoint,pageURL,output,maxBytes,acknowledgeCost=false,acknowledgeBrowserScope=false}={}){
  let u;try{u=new URL(endpoint);}catch{throw Error('Explicit local CDP endpoint required');}
  if(!['http:','https:','ws:','wss:'].includes(u.protocol)||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||typeof pageURL!=='string'||!pageURL||acknowledgeCost!==true||acknowledgeBrowserScope!==true)throw Error('Explicit authorized loopback CDP endpoint, exact pageURL and cost/browser-scope acknowledgements required');
  const req=createRequire(new URL('../runtime/package.json',import.meta.url)),{chromium}=req('playwright');let browser;
  try{const socket=['ws:','wss:'].includes(u.protocol)?u.href:await resolveLighthouseEndpoint064(u.href,{allowHTTPS:true,allowDefaultPort:true});browser=await chromium.connectOverCDP(socket,{timeout:10000});const pages=browser.contexts().flatMap(c=>c.pages()).filter(p=>p.url()===pageURL);if(pages.length!==1)throw Error('Page URL must identify exactly one authorized provider target');return await captureHeap061(pages[0],{output,maxBytes,acknowledgeCost:true});}
  finally{if(browser)await browser.close();}
}
export const diagnosticProvider061Dispatch={analyzePerformanceTrace:analyzeTrace061,analyzeHeapSnapshot:analyzeHeap061,runLighthouseAudit:lighthouse061,captureProviderHeap};
export const diagnosticProvider061Schemas={analyzePerformanceTrace:diagnostic061Schemas.trace,analyzeHeapSnapshot:diagnostic061Schemas.heap,runLighthouseAudit:lighthouseAuditSchema064,captureProviderHeap:{type:'object',additionalProperties:false,required:['endpoint','pageURL','output','acknowledgeCost','acknowledgeBrowserScope'],properties:{endpoint:{type:'string',minLength:1},pageURL:{type:'string',minLength:1},output:{type:'string',minLength:1},maxBytes:{type:'integer',minimum:1,maximum:67108864},acknowledgeCost:{const:true},acknowledgeBrowserScope:{const:true}}}};
