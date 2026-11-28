import {inspectData066} from './data-boundary066.mjs';
export const attachSchema077={type:'object',additionalProperties:false,properties:{interactiveConsent:{type:'boolean',description:'Use the ordinary extension picker for selecting existing tabs or a group. The automatic token is omitted for this attempt.'},timeoutMs:{type:'integer',minimum:1000,maximum:180000,description:'Attach-command transport budget, default 45000 ms, plus any separately configured transport grace; not a total setup deadline.'}}};

export function connectionTokenState077(env=process.env){const value=env.PLAYWRIGHT_MCP_EXTENSION_TOKEN;if(value===undefined||value==='')return 'missing';return typeof value==='string'&&value.length<=8192&&value.trim().length>0&&!/[\u0000\r\n]/.test(value)?'present':'invalid';}
export function hasConnectionToken077(env=process.env){return connectionTokenState077(env)==='present';}
// MCP SDK's default inherited environment excludes this credential. Pass only
// the selected authorized token and quiet-runtime settings, never every secret.
export function connectionClientEnvironment077(env=process.env){
 if(connectionTokenState077(env)==='invalid')throw invalidToken077();
 return {NO_UPDATE_NOTIFIER:'1',PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1',...(hasConnectionToken077(env)?{PLAYWRIGHT_MCP_EXTENSION_TOKEN:env.PLAYWRIGHT_MCP_EXTENSION_TOKEN}:{})};
}
const invalidToken077=()=>Object.assign(Error('Configured connection token is unusable; inspect its local configuration without displaying it. No admission request was sent.'),{code:'CONNECTION_TOKEN_INVALID',dispatch:'not-attempted',effectUnknown:false,connectionDiagnostic:{kind:'connection077',phase:'admission-preflight',tokenState:'invalid',tokenPresent:false,next:'Correct the configured credential locally. An unusable nonempty value must not silently enter the interactive flow.'}});
export function attachOptions077(options={},env=process.env){
 try{inspectData066(options,{maxBytes:2048,maxNodes:20,maxDepth:2,phase:'input'});}catch(e){e.dispatch='not-attempted';e.effectUnknown=false;throw e;}
 if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['interactiveConsent','timeoutMs'].includes(k)))throw Object.assign(Error('Invalid attach options'),{code:'INVALID_ATTACH_OPTIONS',dispatch:'not-attempted',effectUnknown:false});
 const {interactiveConsent=false,timeoutMs=45000}=options;
 if(typeof interactiveConsent!=='boolean'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>180000)throw Object.assign(Error('Invalid attach admission/deadline'),{code:'INVALID_ATTACH_OPTIONS',dispatch:'not-attempted',effectUnknown:false});
 const tokenState=connectionTokenState077(env);if(tokenState==='invalid')throw invalidToken077();const tokenPresent=tokenState==='present';
 if(!tokenPresent&&!interactiveConsent)throw Object.assign(Error('Automatic Chrome attachment needs a token in this actual server process. Pass PLAYWRIGHT_MCP_EXTENSION_TOKEN explicitly through the launcher environment, or deliberately select interactiveConsent:true for normal manual admission.'),{code:'CONNECTION_TOKEN_MISSING',dispatch:'not-attempted',effectUnknown:false,connectionDiagnostic:{kind:'connection077',phase:'admission-preflight',tokenPresent:false,interactiveConsent:false,timeoutMs,next:'Check the child server environment. SDK StdioClientTransport requires env:connectionClientEnvironment077(...); no Chrome page or daemon was requested.'}});
 return {tokenPresent,tokenState,interactiveConsent,timeoutMs};
}

// EOF and later signals must wait on the same shutdown, including active
// client calls. Defer the callback until the shared promise is published.
export function sharedShutdown077(cleanup){
 let pending;
 return ()=>pending??=(Promise.resolve().then(cleanup));
}
