import {prefixUTF16} from './utf16-slice.mjs';
import {scanSourceMapDirective} from './source-map061-identity.mjs';
import {parseJSON066} from './data-boundary066.mjs';
import {Glb054Inspector} from './glb054.mjs';
import {createReadStream} from 'node:fs';
import {stat,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {parseSafeXML087} from './safe-xml087.mjs';

const LIMIT=2_000_000;
const positive=n=>Number.isSafeInteger(n)&&n>0;
function xmlAttrs(s){const o=Object.create(null);let at=0;const re=/\s+([\w:-]+)\s*=\s*(["'])((?:(?!\2)[^<])*)\2/gy;while(at<s.length){re.lastIndex=at;const m=re.exec(s);if(!m){if(/^\s*$/.test(s.slice(at)))break;throw Error('malformed XML attributes');}const key=m[1].toLowerCase();if(Object.hasOwn(o,key))throw Error('duplicate XML attribute');o[key]=m[3];at=re.lastIndex;}return o;}
function pyramid(width,height,tileSize){const maxLevel=Math.ceil(Math.log2(Math.max(width,height)));return {maxLevel,levelCount:maxLevel+1,tileSize};}
function zoomifyLevels(width,height,tileSize,round){
 const levels=[];
 for(let w=width,h=height;;w=round(w/2),h=round(h/2)){
  levels.unshift({width:w,height:h,columns:Math.ceil(w/tileSize),rows:Math.ceil(h/tileSize),addressable:w>0&&h>0});
  if(w<=tileSize&&h<=tileSize)return levels;
 }
}
function zoomifyPyramid(width,height,tileSize,numtiles,explicit){
 if(explicit!==undefined&&!['floor','ceil'].includes(explicit))throw Error('Invalid Zoomify rounding');
 const declared=/^[0-9]+$/.test(numtiles??'')&&positive(Number(numtiles))?Number(numtiles):null;
 const candidates=['floor','ceil'].map(rounding=>{
  const levels=zoomifyLevels(width,height,tileSize,Math[rounding]);
  const count=levels.reduce((n,level)=>n+BigInt(level.columns)*BigInt(level.rows),0n);
  return {rounding,levels,tiles:count<=BigInt(Number.MAX_SAFE_INTEGER)?Number(count):String(count)};
 });
 const [floor,ceil]=candidates;
 const same=floor.levels.length===ceil.levels.length&&floor.levels.every((level,i)=>level.width===ceil.levels[i].width&&level.height===ceil.levels[i].height);
 const matching=candidates.filter(candidate=>candidate.tiles===declared);
 let state,selected;
 if(explicit){state='caller-selected';selected=candidates.find(candidate=>candidate.rounding===explicit);}
 else if(same&&(numtiles===undefined||matching.length)){state='same-levels';selected=ceil;}
 else if(matching.length===1){state='matches-numtiles';[selected]=matching;}
 else if(matching.length===2)state='ambiguous-numtiles';
 else if(numtiles===undefined)state='missing-numtiles';
 else state=declared===null?'invalid-numtiles':'inconsistent-numtiles';
 const levels=(selected??ceil).levels;
 return {
  declaredTiles:declared,
  levels,
  lowestAddressableLevel:levels.findIndex(level=>level.addressable),
  zoomifyPyramid:{state,rounding:selected?.rounding??null,levelsBasis:selected?'selected-model':'ceil-candidate-only',
   candidates:candidates.map(({rounding,tiles})=>({rounding,tiles})),matchesDeclaredTiles:selected&&declared!==null?selected.tiles===declared:null}
 };
}
// WHATWG HTML, parsing a srcset attribute; this only reads declarations.
function parseSrcset(text,base){
 const ws=c=>c===' '||c==='\t'||c==='\n'||c==='\r'||c==='\f';
 let i=0,count=0,invalid=0,parseErrors=0;const candidates=[];
 while(i<text.length&&count<1000){
  while(i<text.length&&(ws(text[i])||text[i]===',')){if(text[i]===',')parseErrors++;i++;}
  if(i===text.length)break;count++;const start=i;while(i<text.length&&!ws(text[i]))i++;let raw=text.slice(start,i),ds=[];
  if(raw.endsWith(',')){const trimmed=raw.replace(/,+$/,'');if(raw.length-trimmed.length>1)parseErrors++;raw=trimmed;}
  else {while(i<text.length&&ws(text[i]))i++;let part='',state='descriptor';
   while(i<text.length){const c=text[i];
    if(state==='parens'){part+=c;i++;if(c===')')state='descriptor';continue;}
    if(state==='after'){if(ws(c)){i++;continue;}state='descriptor';continue;}
    if(ws(c)){if(part)ds.push(part);part='';state='after';i++;continue;}
    if(c===','){i++;break;}part+=c;i++;if(c==='(')state='parens';
   }if(part)ds.push(part);
  }
  let width=false,density=false,height=false,bad=!raw;
  for(const d of ds){
   if(/^\d+w$/.test(d)){if(width||density||!positive(Number(d.slice(0,-1))))bad=true;width=true;}
   else if(/^-?(?:(?:\d+|\d*\.\d+)(?:[eE][+-]?\d+)?)x$/.test(d)){const n=Number(d.slice(0,-1));if(width||density||height||!Number.isFinite(n)||n<0)bad=true;density=true;}
   else if(/^\d+h$/.test(d)){parseErrors++;if(height||density||!positive(Number(d.slice(0,-1))))bad=true;height=true;}
   else bad=true;
  }
  if(height&&!width)bad=true;
  let resolved;try{resolved=new URL(raw,base||undefined).href;}catch{bad=true;}
  if(bad){invalid++;parseErrors++;}else candidates.push({url:resolved,descriptor:ds.length?ds.join(' '):null});
 }
 return {candidates,invalidCandidates:invalid,parseErrors,candidatesTruncated:/[^\t\n\f\r ]/.test(text.slice(i))};
}
export function parseImageManifest(text,{url='',format,zoomifyRounding}={}){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('manifest input exceeds limit or is not text');
 let data,kind=format?.toLowerCase(),result={url,acquisition:'not attempted',complete:false};
 if(!kind)kind=text.trimStart().startsWith('{')?'iiif':/^\s*</.test(text)?'xml':'srcset';
 if(kind==='iiif'||kind==='json'){
  data=parseJSON066(text,{maxBytes:8000000,phase:'parse'}); if(!data||typeof data!=='object'||Array.isArray(data))throw Error('invalid IIIF object');
  const serviceId=[data.id,data['@id']].find(x=>typeof x==='string'&&x.trim())??null,id=serviceId??url; const rawTiles=Array.isArray(data.tiles)?data.tiles:null;const tiles=rawTiles?rawTiles.slice(0,128).map(t=>{const rawFactors=Array.isArray(t?.scaleFactors)?t.scaleFactors:null,factors=rawFactors?rawFactors.slice(0,128):[],width=t?.width,height=t?.height??t?.width,invalidReturned=factors.filter(x=>!positive(x)).length;const profileInvalid=!t||typeof t!=='object'||Array.isArray(t)||!positive(width)||!positive(height)||!rawFactors||!rawFactors.length||invalidReturned>0;return {width,height,scaleFactors:factors,scaleFactorsTruncated:!!rawFactors&&rawFactors.length>128,scaleFactorsCoverage:{declarationState:rawFactors?'present':t?.scaleFactors===undefined?'absent':'invalid',declared:rawFactors?.length??null,returned:factors.length,uninspected:rawFactors?Math.max(0,rawFactors.length-factors.length):null,invalidReturned},profileShape:profileInvalid?'invalid-observed-fields':rawFactors.length>128?'partial-uninspected-factors':'valid-observed-fields'};}):[];const tilesCoverage={declarationState:rawTiles?'present':data.tiles===undefined?'absent':'invalid',declaredProfiles:rawTiles?.length??null,returnedProfiles:tiles.length,uninspectedProfiles:rawTiles?Math.max(0,rawTiles.length-tiles.length):null,filteredProfiles:0,invalidProfilesInReturned:tiles.filter(t=>t.profileShape==='invalid-observed-fields').length,invalidScaleFactorsInReturned:tiles.reduce((n,t)=>n+t.scaleFactorsCoverage.invalidReturned,0),uninspectedScaleFactorsInReturned:tiles.reduce((n,t)=>n+(t.scaleFactorsCoverage.uninspected??0),0),scope:'Counts apply only to returned profiles/factors; uninspected entries are not validated. Entries are preserved rather than filtered.'};
  const canvases=[]; const seq=data.items??data.sequences?.[0]?.canvases;const rawCanvases=Array.isArray(seq)?seq:null;let invalidCanvases=0;
  if(rawCanvases)for(const c of rawCanvases.slice(0,1000)){if(!c||typeof c!=='object'||Array.isArray(c)){invalidCanvases++;continue;} canvases.push({id:c.id||c['@id']||null,width:c.width??null,height:c.height??null});}
  const canvasesCoverage={declarationState:rawCanvases?'present':seq===undefined?'absent':'invalid',declared:rawCanvases?.length??null,inspected:rawCanvases?Math.min(rawCanvases.length,1000):null,returned:canvases.length,filteredInvalid:invalidCanvases,invalidReturned:canvases.filter(c=>typeof c.id!=='string'||!c.id||!positive(c.width)||!positive(c.height)).length,uninspected:rawCanvases?Math.max(0,rawCanvases.length-1000):null};
  const rawSizes=Array.isArray(data.sizes)?data.sizes:null,sizes=rawSizes?rawSizes.slice(0,128):[];const sizesCoverage={declarationState:rawSizes?'present':data.sizes===undefined?'absent':'invalid',declared:rawSizes?.length??null,returned:sizes.length,uninspected:rawSizes?Math.max(0,rawSizes.length-128):null,invalidReturned:sizes.filter(x=>!x||typeof x!=='object'||Array.isArray(x)||!positive(x.width)||!positive(x.height)).length};
  if(!(positive(data.width)&&positive(data.height))&&!canvases.length)throw Error('IIIF dimensions or canvases missing');
  return {...result,format:'iiif',id,serviceId,identitySource:serviceId?'manifest-declared':'metadata-url-for-display',width:positive(data.width)?data.width:null,height:positive(data.height)?data.height:null,tiles,tilesTruncated:!!rawTiles&&rawTiles.length>128,tilesCoverage,sizes,sizesTruncated:!!rawSizes&&rawSizes.length>128,sizesCoverage,canvases,canvasesTruncated:!!rawCanvases&&rawCanvases.length>1000,canvasesCoverage,rights:data.rights||data.license||null,profile:data.profile||null,provenance:'declared metadata; availability and full resolution unverified'};
 }
 if(['xml','dzi','zoomify'].includes(kind)){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('DTD and entity declarations are unsupported');
  const z=text.trim().replace(/^<\?xml\s+[^?]*\?>\s*/i,'');
  let m=z.match(/^<Image\b([^>]*)>\s*<Size\b([^>]*?)\s*\/\s*>\s*<\/Image>\s*$/i);
  if(m){if(kind==='zoomify')throw Error('Explicit Zoomify format requires IMAGE_PROPERTIES');const a=xmlAttrs(m[1]),s=xmlAttrs(m[2]),width=Number(s.width),height=Number(s.height),tileSize=Number(a.tilesize),overlap=Number(a.overlap);if(!positive(width)||!positive(height)||!positive(tileSize)||!Number.isSafeInteger(overlap)||overlap<0)throw Error('invalid DZI dimensions');return {...result,format:'dzi',width,height,...pyramid(width,height,tileSize),overlap,tileFormat:a.format||null,provenance:'declared pyramid; tile availability unverified'};}
  m=z.match(/^<IMAGE_PROPERTIES\b([^>]*?)\s*\/\s*>\s*$/i);
  if(m){
   if(kind==='dzi')throw Error('Explicit DZI format requires Image');
   const a=xmlAttrs(m[1]),width=Number(a.width),height=Number(a.height),tileSize=Number(a.tilesize);
   if(!positive(width)||!positive(height)||!positive(tileSize))throw Error('invalid Zoomify dimensions');
   return {...result,format:'zoomify',width,height,tileSize,...zoomifyPyramid(width,height,tileSize,a.numtiles,zoomifyRounding),provenance:'Zoomify levels computed from declarations; tile availability unverified'};
  }
  throw Error('unsupported or malformed XML manifest');
 }
 if(kind==='srcset')return {...result,format:'srcset',...parseSrcset(text,url),provenance:'declared candidates; dimensions and availability unverified'};
 throw Error('unsupported image manifest format');
}
const ARTIFACT_SANITY_MAX_BYTES=2_000_000;

function checkJsonSyntax(chunks,byteLength,unchanged){
 if(!unchanged)return {state:'unverified',reason:'file_changed',maxBytes:ARTIFACT_SANITY_MAX_BYTES};
 if(byteLength>ARTIFACT_SANITY_MAX_BYTES)return {state:'unverified',reason:'json_validation_budget_exceeded',maxBytes:ARTIFACT_SANITY_MAX_BYTES};
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,byteLength));}
 catch{return {state:'invalid',reason:'invalid_utf8',maxBytes:ARTIFACT_SANITY_MAX_BYTES};}
 try{JSON.parse(text);}
 catch{return {state:'invalid',reason:'json_malformed',maxBytes:ARTIFACT_SANITY_MAX_BYTES};}
 return {state:'valid',maxBytes:ARTIFACT_SANITY_MAX_BYTES};
}

const xmlLead=/^<(?:[?!]|[^\s<>/\d\u0000])/;
function xmlByteEncoding(first,head,expectsXml){
 const prefix=first.subarray(0,4).toString('hex');
 if(['0000003c','3c000000','00003c00','003c0000','4c6fa794'].includes(prefix))return 'unsupported';
 if(['0000feff','fffe0000','0000fffe','feff0000'].includes(prefix)){
  if(expectsXml||/^(?:0000003c|3c000000|00003c00|003c0000)/.test(first.subarray(4,8).toString('hex')))return 'unsupported';
 }
 for(const [bom,encoding] of [['fffe','utf-16le'],['feff','utf-16be']]){
  if(prefix.startsWith(bom)&& (expectsXml||xmlLead.test(new TextDecoder(encoding).decode(first).trimStart())))return 'unsupported';
 }
 if(/^(?:003c00|3c00[0-9a-f]{2}00)/.test(prefix))return 'unsupported';
 // The declaration is ASCII even in ASCII-compatible non-UTF-8 encodings.
 // Inspect bytes before fatal decoding, which would otherwise mislabel them.
 const declaration=/^\uFEFF?<\?xml[ \t\r\n]+([^?]*)(?:\?>|$)/.exec(head);
 const encoding=declaration&&/\bencoding[ \t\r\n]*=[ \t\r\n]*(['"])([A-Za-z][A-Za-z0-9._-]*)\1/.exec(declaration[1])?.[2];
 if(encoding&&encoding.toLowerCase()!=='utf-8')return 'unsupported';
 return xmlLead.test(head)?'utf-8':null;
}

function checkXmlSyntax(chunks,byteLength,unchanged,encoding){
 const result=(state,reason)=>({state,...(reason?{reason}:{}),maxBytes:ARTIFACT_SANITY_MAX_BYTES,
  scope:'xml-1.0-syntax-without-dtd',namespaces:'unverified',schema:'unverified'});
 if(!unchanged)return result('unverified','file_changed');
 if(!chunks)return result('unverified','xml_validation_budget_exceeded');
 const bytes=Buffer.concat(chunks,byteLength);
 if(encoding==='unsupported'||xmlByteEncoding(bytes,bytes.toString('latin1').replace(/^\xEF\xBB\xBF/,''),true)==='unsupported')
  return result('unverified','xml_encoding_unsupported');
 let xml;
 try{xml=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}
 catch{return result('invalid','invalid_utf8');}
 try{parseSafeXML087(xml);}
 catch(error){
  const reason=error?.xmlReason??'xml_parser_unavailable';
  return result(reason==='xml_malformed'?'invalid':'unverified',reason);
 }
 return result('valid');
}

export async function validateArtifact({path,expectedMime,format,expectedBytes,maxBytes=1024*1024*1024,sourceBytes,sourceTruncated=false,localTruncated=false,observeMtime=false}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('invalid maxBytes');
 const st=await stat(path);
 if(!st.isFile())throw Error('artifact is not a regular file');
 if(st.size>maxBytes)return {valid:false,reasons:['maxBytes'],bytes:st.size,sha256:null};

 const glbInspector=new Glb054Inspector(),hash=createHash('sha256');
 let first=Buffer.alloc(0),last=Buffer.alloc(0),small=st.size<=ARTIFACT_SANITY_MAX_BYTES?[]:null,readBytes=0;
 for await(const chunk of createReadStream(path,{highWaterMark:65536})){
  readBytes+=chunk.length;
  if(readBytes>maxBytes)return {valid:false,reasons:['maxBytes'],bytes:readBytes,sha256:null};
  hash.update(chunk);
  glbInspector.feed(chunk);
  if(readBytes>ARTIFACT_SANITY_MAX_BYTES)small=null;
  else if(small)small.push(chunk);
  if(first.length<8192)first=Buffer.concat([first,chunk.subarray(0,8192-first.length)]);
  last=Buffer.concat([last,chunk]).subarray(-8192);
 }

 const head=first.toString('utf8').trimStart(),tail=last.toString('latin1');
 const aliases={'model/gltf-binary':'glb','application/pdf':'pdf','image/png':'png','image/jpeg':'jpeg','image/tiff':'tiff','tif':'tiff','application/json':'json','text/json':'json','application/xml':'xml','text/xml':'xml','text/html':'html','jpg':'jpeg'};
 const requested=(expectedMime||format||'').split(';')[0].trim().toLowerCase();
 const structuredSuffix=/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*\+(json|xml)$/.exec(requested)?.[1];
 const expected=Object.hasOwn(aliases,requested)?aliases[requested]:requested;
 const expectsJson=expected==='json'||structuredSuffix==='json';
 const expectsXml=expected==='xml'||structuredSuffix==='xml';
 const xmlEncoding=xmlByteEncoding(first,head,expectsXml);
 let detected='unknown';
 if(first.subarray(0,4).equals(Buffer.from('676c5446','hex')))detected='glb';
 else if(first.subarray(0,5).toString()==='%PDF-')detected='pdf';
 else if(first.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))detected='png';
 else if(first[0]===255&&first[1]===216&&first[2]===255)detected='jpeg';
 else if(first.length>=8&&['49492a00','4d4d002a'].includes(first.subarray(0,4).toString('hex')))detected='tiff';
 else if(!expectsXml&&/^<!doctype html|^<html\b/i.test(head))detected='html';
 else if(xmlEncoding)detected='xml';
 else if(/^[\[{]/.test(head))detected='json';

 const after=await stat(path);
 const unchanged=readBytes===st.size&&after.size===st.size&&after.mtimeMs===st.mtimeMs&&after.ctimeMs===st.ctimeMs&&after.dev===st.dev&&after.ino===st.ino;
 const jsonSyntax=detected==='json'||(detected==='unknown'&&expectsJson)
  ?checkJsonSyntax(small,readBytes,unchanged):null;
 // Explicit JSON expectations allow scalars. An unknown signature alone does not identify a scalar as JSON.
 if(jsonSyntax?.state==='valid')detected='json';
 const xmlSyntax=detected==='xml'||(detected==='unknown'&&expectsXml)
  ?checkXmlSyntax(small,readBytes,unchanged,xmlEncoding):null;
 if(xmlSyntax?.state==='valid')detected='xml';
 const reasons=[];
 if(!unchanged)reasons.push('file_changed');
 if(jsonSyntax?.reason&&jsonSyntax.reason!=='file_changed')reasons.push(jsonSyntax.reason);
 if(xmlSyntax?.reason&&xmlSyntax.reason!=='file_changed')reasons.push(xmlSyntax.reason);
 const glb=detected==='glb'?glbInspector.finish():null;
 if(glb)reasons.push(...glb.reasons);
 if(detected==='unknown')reasons.push('unknown_format');
 if(!st.size)reasons.push('empty');
 if(expected&&expected!==detected&&!(expectsJson&&(detected==='json'||detected==='unknown'))&&
  !(expectsXml&&(detected==='xml'||detected==='unknown')))reasons.push('format_mismatch');
 // Generic syntax does not verify a structured media subtype.
 if(structuredSuffix&&(structuredSuffix==='json'?jsonSyntax:xmlSyntax)?.state==='valid')reasons.push(`${structuredSuffix}_subtype_unverified`);
 if(detected==='pdf'&&!/%%EOF\s*$/.test(tail))reasons.push('pdf_eof_missing');
 if(detected==='jpeg'&&!(last.length>=2&&last[last.length-2]===255&&last[last.length-1]===217))reasons.push('jpeg_eof_missing');
 if(detected==='png'&&!last.includes(Buffer.from('49454e44ae426082','hex')))reasons.push('png_eof_missing');
 if(detected==='html'&&/password|sign[ -]?in|log[ -]?in/i.test(head))reasons.push('possible_login_html');
 if(expectedBytes!=null&&st.size!==expectedBytes)reasons.push('expected_size_mismatch');
 if(sourceBytes!=null&&st.size!==sourceBytes)reasons.push('source_size_mismatch');
 if(sourceTruncated)reasons.push('source_truncated');
 if(localTruncated)reasons.push('local_truncated');
 const syntax=jsonSyntax??xmlSyntax;
 const contentSanityChecked=syntax?syntax.state!=='unverified':unchanged&&(glb?glb.valid:!['unknown','tiff'].includes(detected)&&!!small);
 return {valid:reasons.length===0,reasons,bytes:readBytes,sha256:hash.digest('hex'),detected,expected:expected||null,
  sourceBytes:sourceBytes??null,sourceTruncated,localTruncated,contentSanityChecked,
  scope:'Local signatures and boundary checks. JSON and bounded UTF-8 XML 1.0 checks cover syntax. XML schemas, namespace semantics, structured media subtypes and full glTF are outside this check.',
  ...(observeMtime?{modifiedAtUTC:unchanged?st.mtime.toISOString():null}:{}),...(glb?{glb}:{}),...(jsonSyntax?{jsonSyntax}:{}),
  ...(xmlSyntax?{xmlSyntax}:{}),...(structuredSuffix?{mediaSubtype:{expected:requested,state:'unverified'}}:{})};
}
export function discoverDataCandidates({observed=[],scriptText='',baseURL,maxCandidates=100,maxScriptChars=200000}={}){
 if(!Number.isSafeInteger(maxCandidates)||maxCandidates<1||maxCandidates>1000||!Number.isSafeInteger(maxScriptChars)||maxScriptChars<0||maxScriptChars>1000000)throw Error('invalid bounds');
 const byURL=new Map();
 // Evidence is bounded independently from entity identity. A maximum is intentionally not a vote or proof of independence.
 const preview=value=>prefixUTF16(value,512).toWellFormed();
 const add=(raw,origin,score,metadata={})=>{
  let u;try{u=new URL(raw,baseURL);}catch{return;}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.href.length>8192)return;
  u.hash='';const key=u.href;
  let c=byURL.get(key);
  if(!c){c={url:key,evidence:[],comparison:{mime:new Set(),version:new Set()}};byURL.set(key,c);}
  const evidence={origin,score};
  for(const [field,value] of Object.entries(metadata)){
   if(typeof value==='string'&&value.length){
    c.comparison[field]?.add(value);
    evidence[field]=preview(value);
    if(evidence[field]!==value)evidence.metadataTruncated=true;
   }else if(typeof value==='number'&&Number.isFinite(value)){
    c.comparison[field]?.add(value);
    evidence[field]=value;
   }
  }
  c.evidence.push(evidence);
 };
 for(const item of observed.slice(0,10000)){const u=typeof item==='string'?item:item?.url,isDOM=item?.provenance==='observed DOM declaration';if(typeof u==='string'){const mime=item?.mimeType??item?.mime;add(u,isDOM?'dom_declaration':'observed',(isDOM?60:100)+(/json|csv|xml|manifest|iiif/i.test((mime||'')+' '+u)?10:0),{mime,version:item?.version,observedAt:item?.observedAt,startTimestamp:item?.startTimestamp,endTimestamp:item?.endTimestamp,sequence:item?.sequence,locator:item?.locator,source:item?.source??item?.sourceRef??item?.provenance});}}
 const script=String(scriptText),text=prefixUTF16(script,maxScriptChars),scriptTruncated=script.length>text.length;
 for(const m of text.matchAll(/(['"`])([^'"`\s\\]{1,2048})\1/g)){
  const raw=m[2];
  if(!raw.includes('${')&&/(?:\.(?:json|csv|xml|map|dzi)(?:[?#]|$)|manifest|(?:^|\/)api\/)/i.test(raw))
   add(raw,'static_hint',30,{locator:'script offset '+m.index});
 }
 const {directive,lexed}=text.includes('sourceMappingURL')?scanSourceMapDirective(text,{partial:scriptTruncated}):{directive:null,lexed:true};
 if(directive&&directive.url.length<=2048)add(directive.url,'static_hint',30,{locator:'script offset '+directive.offset});
 const out=[...byURL.values()].map(c=>{
  c.evidence.sort((a,b)=>b.score-a.score||(JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0));
  const first=c.evidence[0],conflicts={},conflictDetails={};
  for(const [field,set] of Object.entries(c.comparison)){
   if(set.size<=1)continue;
   const values=[...set].sort();
   const views=values.slice(0,100).map(value=>typeof value==='string'?preview(value):value);
   conflicts[field]=views;
   if(values.length>views.length||views.some((value,i)=>value!==values[i]))
    conflictDetails[field]={distinctObserved:values.length,valuesTruncated:true};
  }
  return {url:c.url,origin:first.origin,score:first.score,verification:'candidate only',evidence:c.evidence.slice(0,100),
   evidenceTruncated:c.evidence.length>100,conflicts,...(Object.keys(conflictDetails).length?{conflictDetails}:{})};
 });
 out.sort((a,b)=>b.score-a.score||(a.url<b.url?-1:a.url>b.url?1:0));
 return {candidates:out.slice(0,maxCandidates),coverage:{scriptCharsScanned:text.length,scriptTruncated,
  sourceMapDirective:!lexed?'lexical-scan-incomplete':directive?.url.length>2048?'directive-over-budget':scriptTruncated?'complete-comments-only':'scanned',
  observedTruncated:observed.length>10000,candidatesTruncated:out.length>maxCandidates,requestsMade:0},
  ranking:'Maximum individual evidence score; ties sorted by URL. Evidence is not independent corroboration.'};
}
export function createOcrHandoff({source,region,dimensions,provenance,derivedLabels=[]}={}){if(!source||!dimensions||!positive(dimensions.width)||!positive(dimensions.height))throw Error('source and dimensions required');if(region&&(!['x','y','width','height'].every(k=>Number.isFinite(region[k]))||region.x<0||region.y<0||region.width<=0||region.height<=0||region.x+region.width>dimensions.width||region.y+region.height>dimensions.height))throw Error('invalid region');return {version:1,source,region:region||null,dimensions,provenance:provenance||null,derivedLabels,ocrPerformed:false,coordinateSystem:'source image pixels; origin top left'};}
