import {createRequire} from 'node:module';
const require=createRequire(new URL('../runtime/package.json',import.meta.url));
const {XMLParser}=require('fast-xml-parser');
const xmlError=(message,reason='xml_malformed')=>Object.assign(Error(message),{xmlReason:reason});
const maxDepth=256;
const xmlChar=n=>n===9||n===10||n===13||n>=0x20&&n<=0xd7ff||n>=0xe000&&n<=0xfffd||n>=0x10000&&n<=0x10ffff;
const predefined={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
// The installed parser calls this decoder for text/attributes, but bypasses it
// for CDATA. A single replacement pass never reinterprets expanded ampersands.
function decode(value){return value.replace(/&(?:amp|lt|gt|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);|&/g,match=>{
 const reference=match==='&'?undefined:match.slice(1,-1);
 if(reference!==undefined&&Object.hasOwn(predefined,reference))return predefined[reference];
 if(reference!==undefined&&/^(?:#[0-9]+|#x[0-9a-fA-F]+)$/.test(reference)){
  const n=Number.parseInt(reference.slice(reference[1]==='x'?2:1),reference[1]==='x'?16:10);
  if(Number.isSafeInteger(n)&&xmlChar(n))return String.fromCodePoint(n);
 }
 throw xmlError('Invalid or undeclared XML reference');
});}

function normalizeAttribute(value){
 let normalized=value.replace(/\r\n?|[\n\t]/g,' ');
 const reference=ch=>'&#'+ch.charCodeAt(0)+';';
 // The parser trims raw values before decoding. Protect significant edges
 // without changing its existing whitespace handling for element text.
 if(normalized.length&&normalized[0].trim()==='')normalized=reference(normalized[0])+normalized.slice(1);
 if(normalized.length&&normalized.at(-1).trim()==='')normalized=normalized.slice(0,-1)+reference(normalized.at(-1));
 return normalized;
}

// Validate XML 1.0 syntax before handing the document to the tree parser.
function validateAndNormalizeDocument(text){
 const start=text[0]==='\uFEFF'?1:0;
 const invalid=()=>{throw xmlError('Invalid XML structure');};
 const declaration=/^xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(['"])(1\.[0-9]+)\1(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(['"])[A-Za-z][A-Za-z0-9._-]*\3)?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(['"])(?:yes|no)\4)?[ \t\r\n]*$/;
 const nameStart=':A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\u{10000}-\\u{EFFFF}';
 const xmlName=new RegExp('^['+nameStart+']['+nameStart+'0-9.\\-\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$','u');
 const nameToken=/[^ \t\r\n/=<>"']+/y;
 const readName=offset=>{
  nameToken.lastIndex=offset;
  const name=nameToken.exec(text)?.[0];
  if(!name||!xmlName.test(name))invalid();
  return name;
 };
 const whitespace=/[ \t\r\n]*/y;
 const skipSpace=offset=>{whitespace.lastIndex=offset;whitespace.exec(text);return whitespace.lastIndex;};
 let roots=0,copied=0;
 const normalized=[], elements=[];
 for(let at=start;at<text.length;){
  if(text[at]!=='<'){
   const next=text.indexOf('<',at),end=next<0?text.length:next,content=text.slice(at,end);
   if(!elements.length? /[^ \t\r\n]/.test(content):content.includes(']]>'))invalid();
   if(content.includes('&'))decode(content);
   at=end;
   continue;
  }
  if(text.startsWith('<!--',at)){
   const end=text.indexOf('--',at+4);
   if(end<0||text[end+2]!=='>')invalid();
   at=end+3;
  }else if(text.startsWith('<![CDATA[',at)){
   const end=text.indexOf(']]>',at+9);
   if(!elements.length||end<0)invalid();
   at=end+3;
  }else if(text.startsWith('<?',at)){
   const end=text.indexOf('?>',at+2);
   if(end<0)invalid();
   const instruction=text.slice(at+2,end),target=/^[^ \t\r\n]+/.exec(instruction)?.[0];
   if(!target||!xmlName.test(target))invalid();
   if(target.toLowerCase()==='xml'){
    const match=declaration.exec(instruction);
    if(at!==start||!match)invalid();
    if(match[2]!=='1.0')throw xmlError('Only XML 1.0 is supported','xml_version_unsupported');
   }
   at=end+2;
  }else{
   if(text.startsWith('<!DOCTYPE',at))throw xmlError('DTD unsupported','xml_dtd_unsupported');
   if(text[at+1]==='!')invalid();
   if(text[at+1]==='/'){
    const name=readName(at+2),end=skipSpace(at+2+name.length);
    if(text[end]!=='>'||elements.pop()!==name)invalid();
    at=end+1;
   }else{
    if(!elements.length&&++roots!==1)invalid();
    if(elements.length>=maxDepth)throw xmlError('XML depth limit','xml_validation_budget_exceeded');
    const name=readName(at+1),attributes=new Set();
    let end=at+1+name.length;
    for(;;){
     const next=skipSpace(end);
     if(text[next]==='>'){elements.push(name);at=next+1;break;}
     if(text.startsWith('/>',next)){at=next+2;break;}
     if(next===end)invalid();
     const attribute=readName(next);
     if(attributes.has(attribute))invalid();
     attributes.add(attribute);
     const equals=skipSpace(next+attribute.length);
     if(text[equals]!=='=')invalid();
     const opening=skipSpace(equals+1),quote=text[opening];
     if(quote!=='"'&&quote!=="'")invalid();
     const attributeStart=opening+1,closing=text.indexOf(quote,attributeStart);
     if(closing<0)invalid();
     const value=text.slice(attributeStart,closing);
     if(value.includes('<'))invalid();
     if(value.includes('&'))decode(value);
     const attr=normalizeAttribute(value);
     if(value!==attr){normalized.push(text.slice(copied,attributeStart),attr);copied=closing;}
     end=closing+1;
    }
   }
  }
 }
 if(roots!==1||elements.length)invalid();
 return copied?normalized.join('')+text.slice(copied):text;
}

export function parseSafeXML087(text,{removeNSPrefix=false,ignoreAttributes=false,localElementNames=false,preserveOrder=false}={}){
 if(typeof text!=='string')throw xmlError('Invalid XML input');
 if(Buffer.byteLength(text)>2097152||(text.match(/</g)||[]).length>50000)
  throw xmlError('XML structure limit','xml_validation_budget_exceeded');
 for(const c of text)if(!xmlChar(c.codePointAt(0)))throw xmlError('Invalid XML character');
 const normalized=validateAndNormalizeDocument(text);
 const entityDecoder={decode,reset(){},setXmlVersion(version){if(version!==1)throw xmlError('Only XML 1.0 is supported','xml_version_unsupported');},addInputEntities(){throw xmlError('DTD entities unsupported','xml_dtd_unsupported');}};
 // A predicate suppresses returned attributes after the parser has validated and
 // decoded their values. Boolean true would bypass attribute decoding entirely.
 const transformTagName=localElementNames?name=>name.slice(name.indexOf(':')+1):false;
 return new XMLParser({ignoreAttributes:ignoreAttributes?()=>true:false,removeNSPrefix,transformTagName,parseTagValue:false,parseAttributeValue:false,processEntities:true,entityDecoder,maxNestedTags:maxDepth,preserveOrder}).parse(normalized);
}
