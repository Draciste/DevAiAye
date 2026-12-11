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
 const operation=operations[0];
 const items=elements(operation.children,operation.namespaces).filter(child=>child.namespace===protocolNamespace);
 const itemName={GetRecord:'record',ListRecords:'record',ListIdentifiers:'header',ListSets:'set',ListMetadataFormats:'metadataFormat'}[requestVerb];
 const selected=items.filter(item=>item.localName===itemName);
 const tokens=items.filter(item=>item.localName==='resumptionToken');
 const hasToken=tokens.some(item=>item.children.some(part=>typeof part['#text']==='string'&&part['#text'].trim()));
 const continuation={declarations:tokens.length,state:tokens.length>1?'ambiguous':!tokens.length?'not-declared':hasToken?'single-observed':'empty',
  serverAcceptance:'unverified'};
 if(tokens.length===1){
  const {attributes}=tokens[0];
  for(const name of ['cursor','completeListSize','expirationDate']){
   const value=attributes['@_'+name];
   if(typeof value==='string'&&value.length<=64) (continuation.declaredAttributes??={})[name]=value;
  }
 }
 let recordStatus,recordEvidence;
 if(['GetRecord','ListRecords','ListIdentifiers'].includes(requestVerb)){
  recordStatus={active:0,deleted:0,unverified:0};
  recordEvidence={declaredActive:0,declaredDeleted:0,identityObserved:0,metadataObserved:0,
   usableActive:0,metadataExpected:requestVerb!=='ListIdentifiers'};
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
   const identity=ids.length===1&&/^\S+$/.test(protocolText(ids[0]))&&dates.length===1&&validDatestamp(protocolText(dates[0]));
   const metadata=children.filter(child=>child.localName==='metadata');
   const metadataObserved=metadata.length===1&&elements(metadata[0].children,metadata[0].namespaces).length===1;
   if(identity)recordEvidence.identityObserved++;
   if(metadataObserved)recordEvidence.metadataObserved++;
   if(declaration==='active'&&identity&&(!recordEvidence.metadataExpected||metadataObserved))recordEvidence.usableActive++;
   recordStatus[identity?declaration:'unverified']++;
  }
 }
 return {...result,state:'operation-envelope-observed',...binding,
  ...(itemName?{observedItems:selected.length}:{}),...(recordStatus?{recordStatus,recordEvidence}:{}),
  continuationDeclared:hasToken,continuation};
}
