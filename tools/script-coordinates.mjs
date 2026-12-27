import {createHash} from 'node:crypto';
import {scriptDocumentKey} from './source-map061-identity.mjs';

const offset=n=>Number.isSafeInteger(n)&&n>=0&&n<=0x7fffffff;
const hex=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
const invalid=message=>Object.assign(Error(message),{code:'DEBUG_SCRIPT_ORIGIN',dispatch:'not-attempted',effectUnknown:false});
const key=(client,tab,origin)=>{
 const lease=client.leases.get(tab);
 const record=[client.session,tab,lease?.connectionDocument,lease?.claimGeneration,
  origin.scriptId,origin.childSession,origin.documentKey,origin.startLine,origin.startColumn,origin.hash];
 return createHash('sha256').update(JSON.stringify(record)).digest('hex');
};

export function scriptOrigin(client,tabId,identity,childSession,parsed){
 if(!offset(parsed?.startLine)||!offset(parsed?.startColumn)||typeof parsed?.scriptId!=='string'||
    !parsed.scriptId.length||parsed.scriptId.length>256)return null;
 const origin={scriptId:parsed.scriptId,childSession:childSession??null,documentKey:scriptDocumentKey(identity,childSession),
  startLine:parsed.startLine,startColumn:parsed.startColumn,hash:hex(parsed.hash)?parsed.hash:null};
 return {...origin,binding:key(client,tabId,origin)};
}

function absolutePosition(site,origin,space) {
 const {startLine,startColumn}=origin;
 const {lineNumber:line,columnNumber:column}=site;
 const lineNumber=space==='script'?line+startLine:line;
 const columnNumber=space==='script'&&line===0?column+startColumn:column;
 if(!offset(lineNumber)||!offset(columnNumber)||lineNumber<startLine||
     lineNumber===startLine&&columnNumber<startColumn)throw invalid('Mapped location outside script origin');
 return {...site,lineNumber,columnNumber};
}

export function projectSites(client,tabId,resolution,origin,coordinateSpace='script'){
 if(!['script','resource'].includes(coordinateSpace))throw invalid('Choose script-relative or resource-relative positions');
 const generatedPositions=resolution.positions;
 if(!origin)return {...resolution,coordinateSpace,generatedPositions,positions:[],placement:'origin-unverified',
   next:'Supply the exact origin from scriptSources for this tab, session and script. No zero offset is assumed.'};
 if(origin.scriptId!==resolution.scriptId||origin.childSession!==resolution.childSession||
   origin.documentKey!==resolution.documentKey||!offset(origin.startLine)||!offset(origin.startColumn)||
   !hex(origin.binding)||origin.binding!==key(client,tabId,origin)||
   origin.hash!==null&&origin.hash!==resolution.scriptSha256)
  throw invalid('Origin, script, claim or session differs from the inventoried source');
 const positions=generatedPositions.map(site=>absolutePosition(site,origin,coordinateSpace));
 return {...resolution,origin,coordinateSpace,generatedPositions,positions,placement:'origin-bound'};
}
