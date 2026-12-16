import {parseSafeXML087} from './safe-xml087.mjs';

const protocolNamespace='http://www.openarchives.org/OAI/2.0/';
const verbs=new Set(['Identify','ListMetadataFormats','ListSets','GetRecord','ListIdentifiers','ListRecords']);
const errorCodes=new Set(['badArgument','badResumptionToken','badVerb','cannotDisseminateFormat','idDoesNotExist','noRecordsMatch','noMetadataFormats','noSetHierarchy']);
const namespaceKey=prefix=>prefix?'@_xmlns:'+prefix:'@_xmlns';

function protocolText(node){
 if(!node||node.children.some(child=>typeof child['#text']!=='string'))return '';
 return node.children.map(child=>child['#text']).join('').trim();
}

function validDatestamp(value){
 if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}Z)?$/.test(value))return false;
 const instant=Date.parse(value);
 return Number.isFinite(instant)&&new Date(instant).toISOString().slice(0,value.length===10?10:19)===value.slice(0,value.length===10?10:19);
}

function elements(entries,parentNamespaces={}){
 return entries.flatMap(entry=>{
  const name=Object.keys(entry).find(key=>!/^[:#?]/.test(key));
  if(!name||!Array.isArray(entry[name]))return [];
  const parts=name.split(':');
  if(parts.length>2||parts.some(part=>!part))return [];
  const localName=parts.at(-1),prefix=parts.length===2?parts[0]:'';
  const attributes=entry[':@']??{};
  const namespaces=Object.create(parentNamespaces);
  for(const [key,value] of Object.entries(attributes))
   if(key==='@_xmlns'||key.startsWith('@_xmlns:'))namespaces[key]=value;
  return [{localName,namespace:namespaces[namespaceKey(prefix)]??null,namespaces,children:entry[name],attributes}];
 });
}

function declaredVerb(request){
 const attribute=request.attributes['@_verb'];
 const value=request.children.map(child=>child['#text']??'').join('').trim();
 let query=null;
 if(value.length<=4096&&!elements(request.children).length){
  try{
   const url=new URL(value);
   if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)query=url.searchParams.getAll('verb');
  }catch{}
 }
 if(query?.length>1||query?.length===1&&attribute!==undefined&&attribute!==query[0])
  return {requestVerb:null,requestVerbSource:'conflict'};
 const verb=attribute??query?.[0];
 return {requestVerb:verbs.has(verb)?verb:null,
  requestVerbSource:attribute!==undefined?'attribute':query?.length?'echoed-url-query':'not-observed'};
}

// Check the arguments that bind the response to its request. Metadata schema
// conformance and repository completeness remain separate, unverified claims.
function recordRequest(request,verb,params){
 if(Object.keys(request.attributes).some(k=>k.startsWith('@_')&&!['verb','identifier','metadataPrefix','resumptionToken','from','until','set','xmlns'].includes(k.slice(2))&&!k.includes(':')))return {state:'unexpected-argument'};
 const address=protocolText(request);
 let url;
 try{if(address.length<=4096)url=new URL(address);}catch{}
 if(!url||!['https:','http:'].includes(url.protocol)||!url.hostname||url.hash||url.username||url.password)
  return {state:'invalid-endpoint'};
 for(const name of ['identifier','metadataPrefix','resumptionToken','from','until','set']){
  const attribute=request.attributes['@_'+name],values=url.searchParams.getAll(name);
  if(values.length>1||values.length===1&&attribute!==undefined&&values[0]!==attribute)
   return {state:'request-conflict',argument:name};
  const value=attribute??values[0];
  if(value!==undefined)params[name]=value;
 }
 if(verb!=='GetRecord'&&Object.hasOwn(params,'resumptionToken'))
  return {state:Object.keys(params).length===1&&params.resumptionToken.trim()?'resumed':'invalid-resumption'};
 if(verb==='GetRecord'&&Object.keys(params).some(k=>!['identifier','metadataPrefix'].includes(k))||
    verb!=='GetRecord'&&Object.hasOwn(params,'identifier'))return {state:'unexpected-argument'};
 if(verb==='GetRecord'&&!/^\S+$/u.test(params.identifier??''))return {state:'identifier-missing'};
 if(['from','until'].some(k=>k in params&&!validDatestamp(params[k]))||
    params.from&&params.until&&(params.from.length!==params.until.length||params.from>params.until))
  return {state:'invalid-date-range'};
 if('set' in params&&!/^[a-zA-Z0-9_!~*'().-]+(?::[a-zA-Z0-9_!~*'().-]+)*$/.test(params.set))
  return {state:'invalid-set'};
 if(!params.metadataPrefix)return {state:params.metadataPrefix===undefined?'missing-metadata-prefix':'empty-metadata-prefix'};
 if(!/^[a-zA-Z0-9_!~*'().-]+$/.test(params.metadataPrefix))return {state:'invalid-metadata-prefix'};
 return {state:'arguments-observed'};
}

export function inspectOaiPmh(text){
 const result={kind:'oai-pmh',state:'unverified',limits:'Envelope evidence from these local bytes only. No schema validation, server completion, authorization or repository coverage is established.'};
 let xml;
 try{xml=parseSafeXML087(text,{preserveOrder:true});}
 catch(error){return {...result,state:'parse-rejected',reason:error.xmlReason??'xml_malformed'};}
 const [root]=elements(xml);
 if(root?.namespace!==protocolNamespace||root.localName!=='OAI-PMH')
  return {...result,reason:'protocol-envelope-missing'};
 const children=elements(root.children,root.namespaces);
 if(children.some(child=>child.namespace!==protocolNamespace))
  return {...result,reason:'unexpected-envelope-namespace'};
 const requests=children.filter(child=>child.localName==='request');
 const dates=children.filter(child=>child.localName==='responseDate');
 const errors=children.filter(child=>child.localName==='error');
 const operations=children.filter(child=>verbs.has(child.localName));
 if(requests.length!==1||dates.length!==1||children.length!==2+operations.length+errors.length)
  return {...result,reason:'ambiguous-envelope'};
 const binding=declaredVerb(requests[0]);
 const {requestVerb}=binding;
 if(errors.length&&operations.length===0){
  const codes=errors.map(error=>error.attributes['@_code']);
  return {...result,state:'protocol-error-observed',...binding,errorCodes:[...new Set(codes.filter(code=>errorCodes.has(code)))],
   unknownErrorCodes:codes.filter(code=>!errorCodes.has(code)).length};
 }
 if(errors.length||operations.length!==1||operations[0].localName!==requestVerb)
  return {...result,...binding,reason:'operation-not-confirmed'};
 const responseDate=protocolText(dates[0]);
 if(responseDate.length!==20||!validDatestamp(responseDate))return {...result,...binding,reason:'invalid-response-date'};
 const operation=operations[0];
 const items=elements(operation.children,operation.namespaces).filter(child=>child.namespace===protocolNamespace);
 const itemName={GetRecord:'record',ListRecords:'record',ListIdentifiers:'header',ListSets:'set',ListMetadataFormats:'metadataFormat'}[requestVerb];
 const selected=items.filter(item=>item.localName===itemName);
 const tokens=items.filter(item=>item.localName==='resumptionToken');
 const invalidAttributes=({attributes:a})=>{
  const cursor=a['@_cursor'],size=a['@_completeListSize'],expiry=a['@_expirationDate'];
  const count=v=>v===undefined||typeof v==='string'&&/^\+?\d{1,64}$/.test(v);
  return !count(cursor)||!count(size)||cursor!==undefined&&size!==undefined&&BigInt(cursor)>BigInt(size)||
   expiry!==undefined&&(expiry.length!==20||!validDatestamp(expiry));
 };
 const tokenInvalid=tokens.some(invalidAttributes)||tokens.some(item=>item.children.some(part=>typeof part['#text']!=='string'))||
  tokens.length>0&&(!['ListRecords','ListIdentifiers','ListSets'].includes(requestVerb)||items.at(-1)!==tokens.at(-1));
 const hasToken=!tokenInvalid&&tokens.length===1&&!!protocolText(tokens[0]);
 const continuation={declarations:tokens.length,state:tokens.length>1?'ambiguous':tokenInvalid?'invalid':!tokens.length?'not-declared':hasToken?'single-observed':'empty',
  serverAcceptance:'unverified'};
 if(tokens.length===1){
  const {attributes}=tokens[0];
  for(const name of ['cursor','completeListSize','expirationDate']){
   const value=attributes['@_'+name];
   if(typeof value==='string'&&value.length<=64) (continuation.declaredAttributes??={})[name]=value;
  }
 }
 const filters={};
 const requestEvidence=['GetRecord','ListRecords','ListIdentifiers'].includes(requestVerb)?
  recordRequest(requests[0],requestVerb,filters):null;
 if(continuation.state==='empty'&&requestEvidence?.state==='arguments-observed')
  continuation.warning='empty-token-on-initial-page';
 const {cursor,completeListSize}=continuation.declaredAttributes??{};
 if(!tokenInvalid&&tokens.length===1&&completeListSize!==undefined){
  const count=BigInt(cursor??0)+BigInt(selected.length),estimated=BigInt(completeListSize);
  if(count>estimated||hasToken&&count===estimated)
   continuation.sizeWarning='page-inconsistent-with-size-estimate';
 }
 let recordStatus,recordEvidence,recordBinding;
 const relevance={matched:0,mismatch:0,unknown:0,invalidStructure:0};
 let requestedId;
 if(requestVerb==='GetRecord'){
  const attribute=requests[0].attributes['@_identifier'];
  let echoed=[];
  const base=protocolText(requests[0]);
  if(base.length<=4096){try{echoed=new URL(base).searchParams.getAll('identifier');}catch{}}
  requestedId=attribute??echoed[0];
  recordBinding=requests[0].attributes['@_metadataPrefix']?.trim()===''?'empty-metadata-prefix':
   selected.length!==1||items.length!==1?'unexpected-cardinality':
   base.length>4096||elements(requests[0].children).length||echoed.length>1||attribute!==undefined&&echoed.length===1&&echoed[0]!==attribute?'request-conflict':
    !requestedId||!(/^\S+$/).test(requestedId)?'identifier-missing':'unverified';
 }
 if(['GetRecord','ListRecords','ListIdentifiers'].includes(requestVerb)){
  recordStatus={active:0,deleted:0,unverified:0};
  recordEvidence={declaredActive:0,declaredDeleted:0,identityObserved:0,metadataObserved:0,
   usableActive:0,metadataExpected:requestVerb!=='ListIdentifiers'};
  const candidates=new Map();
  for(const item of selected){
   const children=item.localName==='header'?[]:elements(item.children,item.namespaces)
    .filter(child=>child.namespace===protocolNamespace);
   const headers=item.localName==='header'?[item]:children.filter(child=>child.localName==='header');
   const status=headers[0]?.attributes['@_status'];
   const declaration=headers.length!==1?'unverified':status===undefined?'active':status==='deleted'?'deleted':'unverified';
   if(declaration==='active')recordEvidence.declaredActive++;
   if(declaration==='deleted')recordEvidence.declaredDeleted++;
   const parts=headers.length===1?elements(headers[0].children,headers[0].namespaces)
    .filter(child=>child.namespace===protocolNamespace):[];
   const ids=parts.filter(child=>child.localName==='identifier');
   const dates=parts.filter(child=>child.localName==='datestamp');
   const structure=parts[0]?.localName==='identifier'&&parts[1]?.localName==='datestamp'&&
    !headers[0].children.some(c=>c['#text']?.trim())&&
    parts.length===elements(headers[0].children,headers[0].namespaces).length&&
    parts.slice(2).every(e=>e.localName==='setSpec'&&/^[\w!'()*+.\-]+(?::[\w!'()*+.\-]+)*$/u.test(protocolText(e)))&&
    (itemName==='header'||children[0]?.localName==='header'&&children.slice(1).every((e,j)=>e.localName==='about'||!j&&e.localName==='metadata'));
   if(!structure)relevance.invalidStructure++;
   const identity=structure&&ids.length===1&&/^\S+$/.test(protocolText(ids[0]))&&dates.length===1&&validDatestamp(protocolText(dates[0]));
   const metadata=children.filter(child=>child.localName==='metadata');
   const payload=metadata.length===1?elements(metadata[0].children,metadata[0].namespaces):[];
   const metadataObserved=payload.length===1&&!!payload[0].namespace&&payload[0].namespace!==protocolNamespace;
   if(identity&&recordBinding==='unverified')recordBinding=protocolText(ids[0])===requestedId?'matched':'identifier-mismatch';
   if(identity)recordEvidence.identityObserved++;
   if(metadataObserved)recordEvidence.metadataObserved++;
   const stamp=identity?protocolText(dates[0]):'';
   const limits=['from','until'].filter(k=>filters[k]);
   const outside=limits.some(k=>{
    const v=filters[k],observed=stamp.slice(0,v.length);
    return stamp.length>=v.length&&(k==='from'?observed<v:observed>v);
   })||filters.set&&!parts.slice(2).some(e=>protocolText(e)===filters.set||protocolText(e).startsWith(filters.set+':'));
   const state=!identity||requestEvidence.state!=='arguments-observed'?'unknown':
    outside||recordBinding==='identifier-mismatch'?'mismatch':
    limits.some(k=>stamp.length<filters[k].length)?'unknown':'matched';
   relevance[state]++;
   if(identity){
    const key=protocolText(ids[0]);
    const entry=candidates.get(key)??{count:0,stamp,declaration,conflict:false,eligible:false};
    entry.count++;
    entry.conflict||=entry.stamp!==stamp||entry.declaration!==declaration;
    entry.eligible||=state==='matched'&&declaration==='active'&&(!recordBinding||recordBinding==='matched')&&(!recordEvidence.metadataExpected||metadataObserved);
    if(stamp>responseDate)recordEvidence.futureStamps=(recordEvidence.futureStamps??0)+1;
    candidates.set(key,entry);
   }
   recordStatus[identity?declaration:'unverified']++;
  }
  for(const entry of candidates.values()){
   if(entry.count>1)recordEvidence.duplicateIds=(recordEvidence.duplicateIds??0)+1;
   if(entry.conflict)recordEvidence.conflictingIds=(recordEvidence.conflictingIds??0)+1;
   else if(entry.eligible)recordEvidence.usableActive++;
  }
 }
 return {...result,state:'operation-envelope-observed',...binding,
  ...(itemName?{observedItems:selected.length}:{}),...(recordStatus?{recordStatus,recordEvidence,relevance}:{}),
  ...(recordBinding?{recordBinding}:{}),...(requestEvidence?{requestEvidence}:{}),continuationDeclared:hasToken,continuation};
}
