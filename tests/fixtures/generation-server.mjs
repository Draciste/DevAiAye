// Real protocol fixture with an entirely local stand-in for a slow browser.
// Commands are released only after the parent has observed the wire state.
import {BrowserAccess} from '../../tools/browser-access.mjs';
import {writeFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const dir=process.env.DEVAIAYE_STATE_DIR;
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:'ready'};
 return {attached:true};
};
BrowserAccess.prototype.discover=async function(){
 await writeFile(join(dir,'running-'+this.session),'1',{flag:'wx'});
 for(let i=0;i<1200;i++){
  try{await access(join(dir,'release'));return {record:'completed'};}catch(e){if(e.code!=='ENOENT')throw e;}
  await delay(20);
 }
 throw Error('Fixture did not get an observation from its parent');
};
BrowserAccess.prototype.detach=async function(){
 await writeFile(join(dir,'detached-'+this.session),'1',{flag:'wx'});
 return {detached:true};
};
await import('../../tools/devaiaye-mcp.mjs');
