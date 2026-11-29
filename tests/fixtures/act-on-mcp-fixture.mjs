import {BrowserAccess} from '../../tools/browser-access.mjs';
let clicks=0,focus=0,changed=false;
BrowserAccess.prototype.attach=async function(){
 this.attachAttempt077={state:'ready'};
 this.leases.set(7,{connectionDocument:'fixture'});
 return {attached:true};
};
BrowserAccess.prototype.detach=async()=>({detached:true});
BrowserAccess.prototype.discover=async()=>({clicks,focus});
const source={document:'pw-document:12345678-1234-1234-1234-123456789012:1',url:'https://fixture.test/form'};
BrowserAccess.prototype.preflight=async()=>({source,count:1,candidates:[{visible:true,enabled:true}]});
const target={
 bringToFront:async()=>{focus++;},
 locator:selector=>({
  count:async()=>{if(selector==='#unknown')throw Error('Fixture observation unavailable');
   return Number(selector==='#control'||selector==='#already'||selector==='#changed'&&changed);},
  evaluate:async()=>({matched:true,complete:true}),
  click:async()=>{clicks++;changed=true;}
 })
};
BrowserAccess.prototype.effect=async(_tab,{code},_guard,preflight,{checkActionResult})=>{
 if(preflight.effectDocument!==source.document||preflight.url!==source.url)throw Error('Missing typed action source');
 const result=await new Function('readTrustedTarget','return ('+code+')')(async()=>source)(target);
 checkActionResult(result);
 return {result};
};
await import('../../tools/devaiaye-mcp.mjs');
