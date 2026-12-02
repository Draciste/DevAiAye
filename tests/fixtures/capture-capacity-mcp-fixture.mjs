import {access,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {BrowserAccess} from '../../tools/browser-access.mjs';
import {captureRefusal} from '../../tools/screenshot-output.mjs';

const directory=process.argv[2];
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:'ready'};
 this.leases.set(1,{connectionDocument:'fixture',claimGeneration:'fixture'});
 return {attached:true};
};
BrowserAccess.prototype.detach=async()=>({detached:true});
BrowserAccess.prototype.identity=async()=>({document:'42',url:'https://fixture.test/'});
BrowserAccess.prototype.targetCode=async(_tabId,code)=>code;
const dispatch=BrowserAccess.prototype.developerFeature;
BrowserAccess.prototype.developerFeature=function(tabId,request,context){
 if(this.session.startsWith('cancel-'))
  context?.signal?.addEventListener('abort',()=>{void writeFile(join(directory,this.session+'-cancel-notification'),'');},{once:true});
 return dispatch.call(this,tabId,request,context);
};
BrowserAccess.prototype.run=async function(code){
 const simple=code.includes('const viewport=()=>target.evaluate');
 if(this.session.startsWith('mixed-')||this.session.startsWith('budget-')||this.session.startsWith('short-'))
  return screenshotReply(simple,this.session);
 await writeFile(join(directory,this.session+'-started'),'');
 const release=join(directory,this.session+'-release');
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){
  try{
   await access(release);
   if(this.session.startsWith('cancel-'))return screenshotReply(simple,this.session);
   return {refused:'deadline',phase:'during-capture'};
  }catch(error){if(error.code!=='ENOENT')throw error;}
  await delay(10);
 }
 throw captureRefusal('CAPTURE_FIXTURE_TIMEOUT','Fixture release was never observed','during-capture');
};
async function screenshotReply(simple,session){
 if(session.startsWith('budget-'))
  return simple?{imageTooLarge:true,observedBytes:120}:{refused:'transfer-budget',measuredBytes:120};
 const png=await readFile(join(directory,'fixture.png'));
 const data=(session.startsWith('short-')?png.subarray(0,24):png).toString('base64');
 const viewport={width:10,height:10,dpr:1,scrollX:0,scrollY:0};
 return simple?{meta:viewport,data}:{base64:data,environment:{viewport}};
}
await import('../../tools/devaiaye-mcp.mjs');
