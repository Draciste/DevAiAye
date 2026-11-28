import {createHash} from 'node:crypto';
import {OUTPUT_CONVENTIONS066} from './value-context066.mjs';
const hash=createHash('sha256').update(JSON.stringify(OUTPUT_CONVENTIONS066)).digest('hex');
export const conventionsSchema078={type:'object',additionalProperties:false,required:['mode'],properties:{mode:{enum:['full','reference']},hash:{type:'string',pattern:'^[a-f0-9]{64}$'}}};
// One dictionary per MCP stdio connection, not a global client/profile setting.
// An acknowledgement is a caller statement, never proof of reading/processing.
export function createConventions078(){
 let offered=false,acknowledged=false;
 return {
  accept(options){
   if(options===undefined)return {full:!acknowledged};
   if(options.mode==='full'){acknowledged=false;return {full:true};}
   if(options.mode!=='reference'||options.hash!==hash||!offered)throw Object.assign(Error('Request full conventions first, then acknowledge their exact hash'),{code:'CONVENTIONS_ACK_REQUIRED',dispatch:'not-attempted',effectUnknown:false});
   acknowledged=true;return {full:false};
  },
  block(requestMode){
   if(!(requestMode?.full??!acknowledged))return {valueConventionsRef:{hash,scope:'this MCP connection; caller acknowledged full dictionary',full:'Set conventions:{mode:"full"} on any tool request to restore full metadata.'}};
   offered=true;return {valueConventions:OUTPUT_CONVENTIONS066,valueConventionsHash:hash};
  }
 };
}
