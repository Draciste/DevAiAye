import {access,writeFile} from 'node:fs/promises';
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
BrowserAccess.prototype.targetCode=async()=> 'fixture capture';
BrowserAccess.prototype.run=async function(){
 await writeFile(join(directory,this.session+'-started'),'');
 const release=join(directory,this.session+'-release');
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){
  try{
   await access(release);
   return {refused:'deadline',phase:'during-capture'};
  }catch(error){if(error.code!=='ENOENT')throw error;}
  await delay(10);
 }
 throw captureRefusal('CAPTURE_FIXTURE_TIMEOUT','Fixture release was never observed','during-capture');
};
await import('../../tools/devaiaye-mcp.mjs');
