// Pure metadata and input validation for CLI/MCP and direct callers.
import {createRequire} from 'node:module';
import {inspectData066} from './data-boundary066.mjs';
const req=createRequire(new URL('../runtime/package.json',import.meta.url));
const safeId={type:'string',pattern:'^[a-zA-Z0-9_-]{1,96}$'},boundedInteger=(minimum,maximum)=>({type:'integer',minimum,maximum});
const postcondition={type:'object',additionalProperties:false,required:['selector','text'],properties:{selector:{type:'string',minLength:1,maxLength:2048,pattern:'\\S'},text:{type:'string',minLength:1,maxLength:4096}}};
export const lifecycle083Schemas={
 startBrowserJob:{type:'object',additionalProperties:false,required:['functionCode'],properties:{id:safeId,functionCode:{type:'string',minLength:1,maxLength:100000,pattern:'\\S'},mode:{enum:['read','effect'],default:'read'},summary:{type:'string',minLength:1,maxLength:1024,pattern:'\\S',default:'Task-owned browser job'},ttlMs:{...boundedInteger(100,3600000),default:30000},maxResultBytes:{...boundedInteger(512,262144),default:32768},acknowledgeImpact:{type:'boolean',default:false},postcondition},allOf:[{if:{properties:{mode:{const:'effect'}},required:['mode']},then:{properties:{acknowledgeImpact:{const:true}},required:['acknowledgeImpact']}},{if:{required:['postcondition']},then:{properties:{mode:{const:'effect'}},required:['mode']}}]},
 closeOwnBrowserJobs:{type:'object',additionalProperties:false,properties:{maxItems:{...boundedInteger(1,100),default:100},cursor:{...boundedInteger(0,1000000),default:0}}},
 closeAllOwnBrowserJobs:{type:'object',additionalProperties:false,properties:{maxItems:{...boundedInteger(1,100),default:100},maxPages:{...boundedInteger(1,100),default:100},timeoutMs:{...boundedInteger(1,300000),default:30000}}}
};
const invalid=()=>{throw Object.assign(new TypeError('Invalid browser job input'),{code:'INVALID_JOB_INPUT',dispatch:'not-attempted',effectUnknown:false});};
function object(value,keys){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))invalid();}
function integer(value,min,max){if(!Number.isSafeInteger(value)||value<min||value>max)invalid();}
export function validateStartBrowserJob083(options={}){
 inspectData066(options,{maxBytes:704000,maxDepth:8,maxNodes:128,phase:'input'});
 object(options,Object.keys(lifecycle083Schemas.startBrowserJob.properties));
 const {id,mode='read',functionCode,summary='Task-owned browser job',ttlMs=30000,maxResultBytes=32768,acknowledgeImpact=false,postcondition:p}=options;
 if((id!==undefined&&(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,96}$/.test(id)))||typeof functionCode!=='string'||!functionCode.trim()||functionCode.length>100000||!['read','effect'].includes(mode)||typeof summary!=='string'||!summary.trim()||summary.length>1024||typeof acknowledgeImpact!=='boolean')invalid();
 integer(ttlMs,100,3600000);integer(maxResultBytes,512,262144);
 if(p!==undefined){object(p,['selector','text']);if(mode!=='effect'||Object.keys(p).length!==2||typeof p.selector!=='string'||!p.selector.trim()||p.selector.length>2048||typeof p.text!=='string'||!p.text||p.text.length>4096)invalid();}
 if(mode==='effect'&&acknowledgeImpact!==true)invalid();
 try{const ast=req('acorn').parse('('+functionCode+'\n)',{ecmaVersion:'latest'});if(ast.body.length!==1||!['ArrowFunctionExpression','FunctionExpression'].includes(ast.body[0]?.expression?.type))throw Error('Expected a literal callback');}catch(cause){throw Object.assign(new TypeError('Browser job function syntax rejected'),{code:'INVALID_JOB_INPUT',dispatch:'not-attempted',effectUnknown:false,cause});}
 return options;
}
export function validateCloseOwnBrowserJobs083(options={}){object(options,['maxItems','cursor']);integer(options.maxItems===undefined?100:options.maxItems,1,100);integer(options.cursor===undefined?0:options.cursor,0,1000000);return options;}
export function validateCloseAllOwnBrowserJobs083(options={}){object(options,['maxItems','maxPages','timeoutMs']);integer(options.maxItems===undefined?100:options.maxItems,1,100);integer(options.maxPages===undefined?100:options.maxPages,1,100);integer(options.timeoutMs===undefined?30000:options.timeoutMs,1,300000);return options;}
