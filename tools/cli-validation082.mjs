import {cliActions087} from './cli-actions087.mjs';
import contract from './cli-contract082.json' with {type:'json'};
import {cliCommandSyntax} from './cli-help.mjs';
const global=new Set(['session','state-root','help','version','max-output-bytes','measure','output']);

export function describeCliCommand082(command, operation) {
 if (!Object.hasOwn(contract, command)) return null;
 const actions = Object.hasOwn(cliActions087, command) ? cliActions087[command] : null;
 const chosen = actions && Object.hasOwn(actions, operation);
 return {
  kind: 'cli-command-help', command,
  ...(chosen ? {operation} : {}),
  usage: cliCommandSyntax(command),
  ...(actions && !chosen ? {actions: Object.keys(actions)} : {}),
  options: (chosen ? actions[operation] : contract[command]).map(option => '--' + option),
  common: ['--session','--state-root','--max-output-bytes','--measure'],
  guidance: 'Usage describes action-specific outputs and requirements. Use --help --full for the complete command reference.',
 };
}
const maxArgs={recipe:3,structure:1,catalog:1,schema:2,parity:2,methods:1,host:1,profile:2,'source-map':2,styles:2,benchmark:2,provider:2,artifact:2,file:2,manifest:2,ocr:2,compare:1,advise:1,ai:2,asset:2,numeric:2,network:2,session:2,work:2,doctor:2,dev:2,attach:1,tabs:1,capabilities:1,open:2,observe:2,fetch:3,resource:3,response:3,capture:3,blob:2,extract:2,batch:2,discover:2,reader:2,observed:3,realtime:3,trace:3,scope:3,'dom-watch':3,native:3,cdp:4,download:3,watch:4,isolated:2,performance:2,inspect:2,resources:2,'loaded-resource':2,'resource-search':2,traverse:2,diagnostics:3,act:2,operation:1,reconcile:2,close:2,release:2,detach:1,version:1};
export function validateCli082(args,flags,booleanKeys){
 const command=args[0],actions=Object.hasOwn(cliActions087,command)?cliActions087[command]:null;
 if(actions&&!Object.hasOwn(actions,args[1])&&!flags.help)throw Object.assign(Error('Unknown '+command+' operation'),{code:'CLI_UNKNOWN_OPERATION',dispatch:'not-attempted',effectUnknown:false});
 const allowed=new Set([...(actions&&!flags.help?(actions[args[1]]??[]):contract[command]??[]),...global,...(flags.help?['full','method']:[])]);
 if(command===undefined&&flags.help)allowed.add('full');
 if(command==='watch'&&flags['ack-cursor']!==undefined&&args[1]!=='ack')throw Object.assign(Error('--ack-cursor applies only to watch ack'),{code:'CLI_INVALID_OPTION',dispatch:'not-attempted',effectUnknown:false});
 for(const key of Object.keys(flags)){
  if(!allowed.has(key))throw Object.assign(Error('Unknown or unsupported option --'+key+' for '+(command??'this invocation')),{code:'CLI_UNKNOWN_OPTION',dispatch:'not-attempted',effectUnknown:false,diagnostic:{kind:'data-boundary066',phase:'input',reason:'unknown-option',field:key,next:'Use the exact command help; no browser or file action was dispatched.'}});
  if(booleanKeys.has(key)){if(flags[key]==='true')flags[key]=true;else if(flags[key]==='false')flags[key]=false;else if(typeof flags[key]!=='boolean')throw Object.assign(Error('Boolean option --'+key+' accepts --'+key+' or --'+key+'=true|false'),{code:'CLI_INVALID_BOOLEAN',dispatch:'not-attempted',effectUnknown:false});}
 }
 if(command!==undefined&&maxArgs[command]===undefined)throw Object.assign(Error('Unknown CLI command '+command),{code:'CLI_UNKNOWN_COMMAND',dispatch:'not-attempted',effectUnknown:false});
 if(command!==undefined&&args.length>maxArgs[command])throw Object.assign(Error('Unexpected positional argument for '+command),{code:'CLI_POSITIONAL_ARITY',dispatch:'not-attempted',effectUnknown:false});
}
