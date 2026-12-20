import {dataError066,inspectData066,parseJSON066} from './data-boundary066.mjs';
import {parseSafeXML087} from './safe-xml087.mjs';
import {createHash} from 'node:crypto';
function inventoryLimit(label,limit){
 const error=dataError066('manifest-inventory-budget',{phase:'parse',limit,field:'maxEntries'});
 error.message=label;
 return error;
}
const arr=x=>x===undefined?[]:Array.isArray(x)?x:[x];
const number=(v,name,min=0)=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<min)throw Error('Invalid '+name);return n;};
class DashIntegerError extends Error {
 constructor(field){
  super('Invalid DASH '+field);
  this.field=field;
 }
}
function dashInteger(value,name,min=0,signed=min<0){
 const decimal=String(value).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g,'');
 const n=Number(decimal);
 if(!(signed?/^[+-]?\d+$/:/^\+?\d+$/).test(decimal)||!Number.isSafeInteger(n)||n<min)
  throw new DashIntegerError(name);
 return n;
}
const absolute=(v,base)=>{if(typeof v!=='string'||!v)throw Error('Manifest resource URI required');const u=new URL(v,base);if(!['http:','https:','data:'].includes(u.protocol)||u.username||u.password)throw Error('Unsupported manifest resource');return u.href;};
export function attributes(text,quoted=new Set()){const out={};let at=0;while(at<text.length){const m=/^([A-Z0-9-]+)=/.exec(text.slice(at));if(!m)throw Error('Malformed HLS attributes');at+=m[0].length;let value;if(text[at]==='"'){const end=text.indexOf('"',at+1);if(end<0)throw Error('Unterminated HLS quoted attribute');value=text.slice(at+1,end);at=end+1;quoted.add(m[1]);}else{const end=text.indexOf(',',at);value=text.slice(at,end<0?text.length:end);at=end<0?text.length:end;}if(Object.hasOwn(out,m[1]))throw Error('Duplicate HLS attribute '+m[1]);out[m[1]]=value;if(at<text.length){if(text[at]!==','||at===text.length-1)throw Error('Malformed HLS delimiter');at++;}}return out;}
const hlsMasterTags=new Set(['EXT-X-MEDIA','EXT-X-STREAM-INF','EXT-X-I-FRAME-STREAM-INF','EXT-X-SESSION-DATA','EXT-X-SESSION-KEY','EXT-X-CONTENT-STEERING','EXT-X-IMAGE-STREAM-INF']);
const hlsMediaTags=new Set(['EXTINF','EXT-X-BYTERANGE','EXT-X-DISCONTINUITY','EXT-X-KEY','EXT-X-MAP','EXT-X-PROGRAM-DATE-TIME','EXT-X-DATERANGE','EXT-X-TARGETDURATION','EXT-X-MEDIA-SEQUENCE','EXT-X-DISCONTINUITY-SEQUENCE','EXT-X-ENDLIST','EXT-X-PLAYLIST-TYPE','EXT-X-I-FRAMES-ONLY','EXT-X-GAP','EXT-X-BITRATE','EXT-X-SKIP','EXT-X-SERVER-CONTROL','EXT-X-PART-INF','EXT-X-PART','EXT-X-PRELOAD-HINT','EXT-X-RENDITION-REPORT','EXT-X-IMAGES-ONLY']);
export const hlsRenditionTypes=Object.freeze(['AUDIO','VIDEO','SUBTITLES','CLOSED-CAPTIONS']);
export const hlsRenditionGroupKey=(type,groupId)=>JSON.stringify([type,groupId]);
export const hlsRenditionNameKey=r=>JSON.stringify([r.TYPE,r['GROUP-ID'],r.NAME]);
const hlsTargetTag='EXT-X-TARGETDURATION';
const hlsSingletonTags=new Set(['EXT-X-VERSION','EXT-X-PLAYLIST-TYPE','EXT-X-ENDLIST','EXT-X-INDEPENDENT-SEGMENTS',
 'EXT-X-START','EXT-X-PART-INF','EXT-X-SERVER-CONTROL','EXT-X-I-FRAMES-ONLY']);
const hlsVersionRequirements={keyIV:2,decimalDuration:3,byteRange:4,iframeOnly:4,iframeMap:5,keyFormat:5,map:6,captionService:7};
const maxHlsDecimalInteger=18446744073709551615n;
export const isHlsTargetDurationGap=gap=>gap.tag===hlsTargetTag;
const hlsVariable=/\{\$[^}]*\}/;
const hlsDecimal=/^\d+(?:\.\d+)?$/;
const hlsUnsigned=/^\d+$/;
function hlsURI(value,base){
 if(typeof value!=='string'||/[\\\u0000-\u0020\u007f]/u.test(value)||value!==value.normalize('NFC'))throw Error('Invalid HLS URI spelling');
 return absolute(value,base);
}
function parseProgramDateTime(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.(\d{1,9}))?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?$/u.exec(value);
 if(!match)return {state:'invalid'};
 const [,year,month,day,fraction='',zone]=match.map((part,index)=>index>=1&&index<=3?Number(part):part);
 const leap=year%4===0&&(year%100!==0||year%400===0);
 if(!month||month>12||!day||day>[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1])return {state:'invalid'};
 if(!zone||zone==='-00:00'||zone==='-0000')return {state:'timezone-unverified'};
 const epoch=Date.parse(value.slice(0,19)+zone);
 if(!Number.isFinite(epoch))return {state:'invalid'};
 const utc=new Date(epoch).toISOString().replace(/\.000Z$/,'.'+fraction.padEnd(3,'0')+'Z');
 return {state:'declared',epoch:BigInt(epoch)*1000000n+BigInt(fraction.padEnd(9,'0')),utc};
}
export function parseHLS(text,base,{maxEntries=10000}={}){
 if(typeof text!=='string'||Buffer.byteLength(text)>2097152||!/^\s*#EXTM3U(?:\r?\n|$)/.test(text)||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>100000)throw Error('Invalid HLS input/budget');
 if(text.split(/\r?\n/).some(raw=>{
  const line=raw.trim();
  return line.startsWith('#EXT-X-DEFINE:')||(!line.startsWith('#')||line.startsWith('#EXT-X-'))&&hlsVariable.test(line);
 }))return {kind:'hls-unsupported',source:base,variants:[],renditions:[],resources:[],encrypted:null,sequence:null,skipped:0,endList:false,duration:null,coverage:{terminal:false,completeInventory:false,scope:'variable substitution unsupported; no resources resolved',gaps:[{kind:'unsupported-hls-variable-substitution'}]}};
 const resources=[],variants=[],renditions=[],gaps=[],lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);let nextVariant,range=null,duration=null,time=0,sequence=0,currentSequence=0,sequenceDeclared=false,discontinuity=0,discontinuityBase=0,discontinuitySeen=false,mediaSeen=false,endList=false,encrypted=false,skipped=0,nextGap=false,pendingPartDuration=0,pendingParts=0;
 const timeline={declarations:0,truncated:false,issues:[],anchors:[]};
 const anchorEpochs=new Set(), anchoredIntervals=[];let pendingDate=null,previousAnchor=null,issueCount=0;
 const dateIssue=(reason,line,sequence)=>{issueCount++;if(timeline.issues.length<32)timeline.issues.push({reason,line,sequence});};
 let previousSegment=null,previousPart=null,masterTag,mediaTag,durationLine=null,durationNanoseconds=null;
 let targetLine=null,targetDuration=null,duplicateTarget=false,roundedDuration=null,playlistType=null,version=null;
 let mapContext=null,invalidMap=false,keyContext=null,keyContextSha256=null,partTarget=null,partHoldBack=null,iframeOnly=false,seenHeader=false;
 let minimumVersion=1,hasMap=false;
 const requireVersion=feature=>{minimumVersion=Math.max(minimumVersion,hlsVersionRequirements[feature]);};
 const singleTags=new Set(),partEntries=[];
 const segmentDurations=[];
 const firstName=new Map(),firstDefault=new Map();
 const addGap=x=>{if(gaps.length>=maxEntries)throw inventoryLimit('HLS gap limit',maxEntries);gaps.push(x);};const reserve=()=>{if(resources.length+variants.length+renditions.length>=maxEntries)throw inventoryLimit('HLS resource limit',maxEntries);};const add=x=>{reserve();resources.push(x);};
 function required(a,attr,tag,line){
  if(a[attr])return true;
  addGap({kind:'missing-hls-required-attribute',tag,line,attribute:attr});
  return false;
 }
 function checkBandwidth(a,tag,line){
  if(required(a,'BANDWIDTH',tag,line)&&(!/^\d{1,20}$/.test(a.BANDWIDTH)||BigInt(a.BANDWIDTH)>18446744073709551615n))
   addGap({kind:'invalid-hls-attribute',tag,line,attribute:'BANDWIDTH',reason:'decimal-integer-required'});
 }
 function validateAttributes(a,quoted,tag,line){
  const invalid=(attribute,reason)=>addGap({kind:'invalid-hls-attribute',tag,line,attribute,reason});
  for(const key of ['URI','GROUP-ID','NAME','LANGUAGE','ASSOC-LANGUAGE','INSTREAM-ID','AUDIO','VIDEO','SUBTITLES','CODECS','BYTERANGE'])
   if(a[key]!==undefined&&!quoted.has(key))invalid(key,'quoted-string-required');
  for(const key of ['BANDWIDTH','AVERAGE-BANDWIDTH','SKIPPED-SEGMENTS'])
   if(a[key]!==undefined&&(quoted.has(key)||!/^\d{1,20}$/.test(a[key])||BigInt(a[key])>maxHlsDecimalInteger))
    invalid(key,'unquoted-decimal-integer-required');
  if(a.RESOLUTION!==undefined&&(quoted.has('RESOLUTION')||!/^\d+x\d+$/.test(a.RESOLUTION)))invalid('RESOLUTION','decimal-resolution-required');
  if(tag==='EXT-X-MEDIA'){
   if(a.FORCED!==undefined&&(a.TYPE!=='SUBTITLES'||quoted.has('FORCED')||!['YES','NO'].includes(a.FORCED)))invalid('FORCED','subtitle-yes-or-no-required');
   if(a['INSTREAM-ID']!==undefined&&!/^(?:CC[1-4]|SERVICE(?:[1-9]|[1-5]\d|6[0-3]))$/.test(a['INSTREAM-ID']))invalid('INSTREAM-ID','caption-identifier-required');
   if(a.TYPE==='CLOSED-CAPTIONS'&&/^SERVICE(?:[1-9]|[1-5]\d|6[0-3])$/.test(a['INSTREAM-ID']??''))requireVersion('captionService');
   for(const key of ['TYPE','DEFAULT','AUTOSELECT'])if(quoted.has(key))invalid(key,'unquoted-enumeration-required');
  }
  if(tag==='EXT-X-I-FRAME-STREAM-INF')
   for(const key of ['AUDIO','SUBTITLES','CLOSED-CAPTIONS','FRAME-RATE'])if(a[key]!==undefined)invalid(key,'forbidden-for-iframe');
 }
 function checkRendition(a,line){
  const tag='EXT-X-MEDIA',type=a.TYPE,groupId=a['GROUP-ID'],name=a.NAME;
  const hasType=required(a,'TYPE',tag,line),hasGroup=required(a,'GROUP-ID',tag,line),hasName=required(a,'NAME',tag,line);
  if(hasType&&!hlsRenditionTypes.includes(type))
   addGap({kind:'invalid-hls-attribute',tag,line,attribute:'TYPE',reason:'unsupported-rendition-type'});
  if(type==='SUBTITLES')required(a,'URI',tag,line);
  else if(a.URI===''&&(type==='AUDIO'||type==='VIDEO'))
   addGap({kind:'invalid-hls-attribute',tag,line,attribute:'URI',reason:'empty-rendition-uri'});
  if(type==='CLOSED-CAPTIONS'){
   required(a,'INSTREAM-ID',tag,line);
   if(a.URI!==undefined)addGap({kind:'invalid-hls-attribute',tag,line,attribute:'URI',reason:'closed-captions-must-be-in-band'});
  }
  for(const attribute of ['DEFAULT','AUTOSELECT']){
   if(a[attribute]!==undefined&&!['YES','NO'].includes(a[attribute]))
    addGap({kind:'invalid-hls-attribute',tag,line,attribute,reason:'yes-or-no-required'});
  }
  if(a.DEFAULT==='YES'&&a.AUTOSELECT==='NO')
   addGap({kind:'invalid-hls-rendition-default',tag,line,attribute:'AUTOSELECT',reason:'default-rendition-with-autoselect-no'});
  if(!hasType||!hasGroup)return;
  if(hasName){
   const key=hlsRenditionNameKey(a);
   if(firstName.has(key))addGap({kind:'conflicting-hls-rendition-name',tag,line,firstLine:firstName.get(key),type,groupId,name});
   else firstName.set(key,line);
  }
  if(a.DEFAULT==='YES'){
   const key=hlsRenditionGroupKey(type,groupId);
   if(firstDefault.has(key))addGap({kind:'conflicting-hls-rendition-default',tag,line,firstLine:firstDefault.get(key),type,groupId});
   else firstDefault.set(key,line);
  }
 }
 for(const [lineIndex,rawLine] of lines.entries()){
  const line=rawLine.trim(),lineNumber=lineIndex+1;
  if(!line)continue;
  if(line==='#EXTM3U'){
   if(seenHeader||lineNumber!==1||rawLine!==line||text[0]==='\uFEFF')addGap({kind:'noncanonical-hls-header',line:lineNumber});
   seenHeader=true;
   continue;
  }
  if(line.startsWith('#')){
   const tag=line.slice(1).split(':',1)[0];
   if(hlsSingletonTags.has(tag)){
    if(singleTags.has(tag)){
     addGap({kind:'duplicate-hls-tag',tag,line:lineNumber});
     continue;
    }
    singleTags.add(tag);
   }
   if(hlsMasterTags.has(tag))masterTag??=tag;
   if(hlsMediaTags.has(tag))mediaTag??=tag;
   if(nextVariant&&tag.startsWith('EXT')){
    addGap({kind:tag==='EXT-X-STREAM-INF'?'overwritten-hls-declaration':'truncated-playlist',
     tag:'EXT-X-STREAM-INF',line:nextVariant.line,nextLine:lineNumber,reason:'variant-uri-missing-before-next-tag'});
    nextVariant=null;
   }
  }
  if(line.startsWith('#EXT-X-STREAM-INF:')){
   const quoted=new Set(),a=attributes(line.slice(18),quoted);
   checkBandwidth(a,'EXT-X-STREAM-INF',lineNumber);
   validateAttributes(a,quoted,'EXT-X-STREAM-INF',lineNumber);
   nextVariant={attributes:a,line:lineNumber,closedCaptionsNone:a['CLOSED-CAPTIONS']==='NONE'&&!quoted.has('CLOSED-CAPTIONS')};
  }
  else if(line.startsWith('#EXT-X-I-FRAME-STREAM-INF:')){
   const quoted=new Set(),a=attributes(line.slice(26),quoted),tag='EXT-X-I-FRAME-STREAM-INF';
   checkBandwidth(a,tag,lineNumber);
   validateAttributes(a,quoted,tag,lineNumber);
   if(required(a,'URI',tag,lineNumber)){
    reserve();
    variants.push({id:String(variants.length),url:hlsURI(a.URI,base),...a,type:'iframe'});
   }
  }
  else if(line.startsWith('#EXT-X-MEDIA:')){
   const quoted=new Set(),a=attributes(line.slice(13),quoted);
   reserve();
   checkRendition(a,lineNumber);
   validateAttributes(a,quoted,'EXT-X-MEDIA',lineNumber);
   renditions.push({...a,url:a.URI&&a.TYPE!=='CLOSED-CAPTIONS'?hlsURI(a.URI,base):null});
  }
  else if(line.startsWith('#EXT-X-MEDIA-SEQUENCE:')){
   const raw=line.slice(22);
   if(!/^\d+$/.test(raw))throw Error('Invalid media sequence');
   const next=number(raw,'media sequence');
   if(sequenceDeclared||mediaSeen||skipped>0){
    addGap({kind:'invalid-media-sequence-position',reason:sequenceDeclared?'duplicate':'after-media',ignored:next});
   }else{sequence=currentSequence=next;}
   sequenceDeclared=true;
  }
  else if(line.startsWith('#EXT-X-DISCONTINUITY-SEQUENCE:')){
   const raw=line.slice(30);
   if(discontinuitySeen||mediaSeen||discontinuity||!hlsUnsigned.test(raw))throw Error('Invalid HLS discontinuity sequence or position');
   discontinuityBase=number(raw,'discontinuity sequence');
   discontinuitySeen=true;
  }
  else if(line.startsWith('#EXT-X-VERSION:')){
   const raw=line.slice(15);
   if(!hlsUnsigned.test(raw)||Number(raw)<1||!Number.isSafeInteger(Number(raw)))addGap({kind:'invalid-hls-version',line:lineNumber});
   else version=Number(raw);
  }
  else if(line.startsWith('#EXT-X-PLAYLIST-TYPE:')){
   const type=line.slice(21);
   if(!['EVENT','VOD'].includes(type))addGap({kind:'invalid-hls-playlist-type',line:lineNumber});
   else playlistType=type;
  }
  else if(line==='#EXT-X-I-FRAMES-ONLY'){iframeOnly=true;requireVersion('iframeOnly');}
  else if(line.startsWith('#EXT-X-START:')){
   const a=attributes(line.slice(13));
   if(!/^-?\d+(?:\.\d+)?$/.test(a['TIME-OFFSET']??''))addGap({kind:'invalid-hls-start',line:lineNumber});
  }
  else if(line.startsWith('#EXT-X-PART-INF:')){
   const quoted=new Set(),a=attributes(line.slice(16),quoted),raw=a['PART-TARGET'];
   if(quoted.has('PART-TARGET')||!hlsDecimal.test(raw??'')||!(Number(raw)>0&&Number.isFinite(Number(raw))))addGap({kind:'invalid-hls-part-target',line:lineNumber});
   else partTarget=Number(raw);
  }
  else if(line.startsWith('#EXT-X-SERVER-CONTROL:')){
   const quoted=new Set(),a=attributes(line.slice(22),quoted),raw=a['PART-HOLD-BACK'];
   if(raw!==undefined){
    if(quoted.has('PART-HOLD-BACK')||!hlsDecimal.test(raw)||!Number.isFinite(Number(raw)))addGap({kind:'invalid-hls-part-hold-back',line:lineNumber});
    else partHoldBack=Number(raw);
   }
  }
  else if(line==='#'+hlsTargetTag||line.startsWith('#'+hlsTargetTag+':')){
   if(targetLine!==null){
    duplicateTarget=true;
    addGap({kind:'duplicate-hls-target-duration',tag:hlsTargetTag,line:lineNumber,firstLine:targetLine});
   }else targetLine=lineNumber;
   const raw=line.slice(hlsTargetTag.length+2);
   if(!/^\d{1,20}$/.test(raw)||BigInt(raw)>maxHlsDecimalInteger)
    addGap({kind:'invalid-hls-target-duration',tag:hlsTargetTag,line:lineNumber,reason:'decimal-integer-required'});
   else if(!duplicateTarget)targetDuration=BigInt(raw);
  }
  else if(line.startsWith('#EXTINF:')){
   const rawDuration=line.slice(8).split(',',1)[0];
   if(!line.includes(','))addGap({kind:'invalid-hls-segment-duration-syntax',line:lineNumber});
   if(rawDuration.includes('.'))requireVersion('decimalDuration');
   if(duration!==null||!/^\d+(?:\.\d+)?$/.test(rawDuration))throw Error('Invalid segment duration');
   duration=Number(rawDuration);
   if(!Number.isFinite(duration)||duration<0)throw Error('Invalid segment duration');
   const [integer,fraction]=rawDuration.split('.',2),whole=integer.replace(/^0+(?=\d)/,'');
   durationNanoseconds=/[1-9]/.test(fraction?.slice(9)??'')?null:
    BigInt(whole)*1000000000n+BigInt((fraction??'').slice(0,9).padEnd(9,'0'));
   // Compare decimal declarations exactly, including values just below the half-second boundary.
   roundedDuration=whole.length>20?maxHlsDecimalInteger+1n:BigInt(whole)+(fraction?.[0]>='5'?1n:0n);
   durationLine=lineNumber;
  }
  else if(line.startsWith('#EXT-X-BYTERANGE:')){
   requireVersion('byteRange');
   if(range){
    addGap({kind:'overwritten-hls-declaration',tag:'EXT-X-BYTERANGE',line:range.line,nextLine:lineNumber,reason:'multiple-byte-ranges-for-one-segment'});
    range.conflicted=true;
   }else range={value:line.slice(17),line:lineNumber,conflicted:false};
  }
  else if(line.startsWith('#EXT-X-MAP:')){
   hasMap=true;
   const quoted=new Set(),a=attributes(line.slice(11),quoted),url=hlsURI(a.URI,base);
   validateAttributes(a,quoted,'EXT-X-MAP',lineNumber);
   if(pendingParts)addGap({kind:'hls-map-inside-partial-segment',line:lineNumber,sequence:currentSequence});
   if(keyContext?.METHOD==='AES-128'&&!keyContext.IV)addGap({kind:'hls-encrypted-map-without-iv',line:lineNumber});
   try{
    if(a.BYTERANGE!==undefined&&!quoted.has('BYTERANGE'))throw Error('Expected quoted range');
    mapContext={url,range:a.BYTERANGE===undefined?null:parseRange(a.BYTERANGE,null,url),keyContextSha256};
    invalidMap=false;
    add({role:'initialization',...mapContext});
   }catch(e){
    if(e.diagnostic)throw e;
    mapContext=null;
    invalidMap=true;
    addGap({kind:'invalid-hls-byte-range',tag:'EXT-X-MAP',line:lineNumber});
   }
  }
  else if(line.startsWith('#EXT-X-KEY:')){
   const quoted=new Set(),a=attributes(line.slice(11),quoted);
   if(!['NONE','AES-128','SAMPLE-AES'].includes(a.METHOD))throw Error('Invalid or unsupported HLS key METHOD');
   if(a.METHOD==='NONE'){
    if(Object.keys(a).length!==1)addGap({kind:'invalid-hls-key-with-method-none',line:lineNumber});
    keyContext=null;
    keyContextSha256=null;
   }else{
    if(!a.URI)throw Error('HLS key URI required');
    validateAttributes(a,quoted,'EXT-X-KEY',lineNumber);
    if(a.IV!==undefined&&!/^0[xX][0-9a-fA-F]{1,32}$/.test(a.IV))addGap({kind:'invalid-hls-key-iv',line:lineNumber});
    if(a.IV!==undefined)requireVersion('keyIV');
    if(a.KEYFORMAT!==undefined||a.KEYFORMATVERSIONS!==undefined)requireVersion('keyFormat');
    keyContext=a;
    keyContextSha256=createHash('sha256').update(JSON.stringify(Object.entries(a).sort())).digest('hex');
    encrypted=true;
    addGap({kind:'encrypted-content',reason:'Key material is not collected/decrypted by this collector'});
   }
  }
  else if(line.startsWith('#EXT-X-SKIP:')){
   const quoted=new Set(),a=attributes(line.slice(12),quoted),raw=a['SKIPPED-SEGMENTS'];
   if(singleTags.has('EXT-X-SKIP')||mediaSeen||quoted.has('SKIPPED-SEGMENTS')||!hlsUnsigned.test(raw??''))throw Error('Invalid HLS SKIP declaration or position');
   singleTags.add('EXT-X-SKIP');
   skipped=number(raw,'skipped segments');
   currentSequence+=skipped;
   if(!Number.isSafeInteger(currentSequence))throw Error('HLS sequence overflow');
   addGap({kind:'delta-playlist-history',segments:skipped});
  }
  else if(line==='#EXT-X-GAP'){nextGap=true;addGap({kind:'declared-segment-gap',sequence:currentSequence});}
  else if(line==='#EXT-X-DISCONTINUITY'){if(pendingParts)addGap({kind:'hls-discontinuity-inside-partial-segment',line:lineNumber,sequence:currentSequence});discontinuity++;if(!Number.isSafeInteger(discontinuityBase+discontinuity))throw Error('HLS discontinuity overflow');}
  else if(line==='#EXT-X-ENDLIST')endList=true;
  else if(line.startsWith('#EXT-X-PROGRAM-DATE-TIME:')){
   timeline.declarations++;
   if(pendingDate){dateIssue('multiple-declarations-for-segment',lineNumber,currentSequence);pendingDate.state='conflict';continue;}
   const value=line.slice('#EXT-X-PROGRAM-DATE-TIME:'.length);
   pendingDate={line:lineNumber,value:value.length<=128?value:null,
    ...(value.length<=128?parseProgramDateTime(value):{state:'invalid'})};
   if(pendingDate.state!=='declared')dateIssue(pendingDate.state,lineNumber,currentSequence);
  }
  else if(line.startsWith('#EXT-X-PART:')){
   mediaSeen=true;
   if(!Number.isSafeInteger(currentSequence))throw Error('HLS sequence overflow');
   const quoted=new Set(),a=attributes(line.slice(12),quoted),url=hlsURI(a.URI,base),part=partDuration(a.DURATION);
   let gap=a.GAP==='YES';
   if(quoted.has('DURATION')||a.INDEPENDENT!==undefined&&(quoted.has('INDEPENDENT')||!['YES','NO'].includes(a.INDEPENDENT)))addGap({kind:'invalid-hls-part-attributes',line:lineNumber});
   if(a.GAP!==undefined&&!['YES','NO'].includes(a.GAP))throw Error('Invalid HLS part GAP');
   if(gap)addGap({kind:'declared-part-gap',sequence:currentSequence,part:pendingParts});
   pendingParts++;
   pendingPartDuration+=part;
   if(!Number.isFinite(pendingPartDuration))throw Error('HLS duration overflow');
   let r=null;
   if(a.BYTERANGE!==undefined&&(!a.BYTERANGE||!quoted.has('BYTERANGE'))){
    addGap({kind:'invalid-hls-byte-range',tag:'EXT-X-PART',line:lineNumber});
    gap=true;
   }else if(a.BYTERANGE!==undefined)r=parseRange(a.BYTERANGE,previousPart,url);
   partEntries.push({line:lineNumber,sequence:currentSequence,part:pendingParts-1,duration:part,gap,independent:a.INDEPENDENT==='YES'});
   add({role:'partial-segment',url,duration:part,sequence:currentSequence,part:pendingParts-1,discontinuity:discontinuityBase+discontinuity,localDiscontinuity:discontinuity,range:r,gap:gap||invalidMap,initialization:mapContext,keyContextSha256});
   previousPart={url,end:r?.end};
  }
  else if(line.startsWith('#EXT-X-')&&!/^#EXT-X-(?:VERSION|PLAYLIST-TYPE|INDEPENDENT-SEGMENTS|PROGRAM-DATE-TIME|START|SERVER-CONTROL|PART-INF)(?::|$)/.test(line)){const tag=line.split(':',1)[0];if(tag==='#EXT-X-SESSION-KEY'&&encrypted!==true)encrypted=null;addGap({kind:'unsupported-hls-tag',tag});}
  else if(!line.startsWith('#')){
   if(masterTag&&!mediaTag&&!nextVariant){
    addGap({kind:'orphan-hls-variant-uri',line:lineNumber,reason:'uri-has-no-pending-variant-declaration'});
    continue;
   }
   const url=hlsURI(rawLine,base);
   if(nextVariant){reserve();variants.push({id:String(variants.length),url,...nextVariant.attributes,...(nextVariant.closedCaptionsNone?{closedCaptionsNone:true}:{})});nextVariant=null;continue;}
   const ambiguousPredecessor=range&&!range.conflicted&&/^\d+$/.test(range.value)&&
    previousSegment?.ambiguousRange&&previousSegment.url===url;
   if(ambiguousPredecessor)addGap({kind:'unresolved-hls-byte-range',tag:'EXT-X-BYTERANGE',line:range.line,
    reason:'implicit-offset-follows-ambiguous-range',sequence:currentSequence});
   const ambiguousRange=Boolean(range?.conflicted||ambiguousPredecessor);
   const r=range&&!ambiguousRange?parseRange(range.value,previousSegment,url):null;
   if(duration===null)throw Error('HLS media segment missing EXTINF');
   mediaSeen=true;
   if(!Number.isSafeInteger(currentSequence))throw Error('HLS sequence overflow');
   add({role:'media',url,range:r,duration,start:time,sequence:currentSequence,discontinuity:discontinuityBase+discontinuity,localDiscontinuity:discontinuity,gap:nextGap||ambiguousRange||invalidMap,initialization:mapContext,keyContextSha256});
   if(pendingDate){
    const {epoch,...declaration}=pendingDate;
    if(declaration.state==='declared'&&timeline.anchors.length<128){
     if(anchorEpochs.has(epoch)||previousAnchor?.discontinuity===discontinuity&&Math.abs(Number(epoch-previousAnchor.epoch)/1e6-(time-previousAnchor.start)*1000)>1){
      declaration.state='conflict';dateIssue('conflicting-segment-anchor',declaration.line,currentSequence);
     }
     if(durationNanoseconds===null){
      dateIssue('segment-duration-precision-unverified',declaration.line,currentSequence);
     }else{
      const end=epoch+durationNanoseconds;
      if(end>epoch&&anchoredIntervals.some(interval=>
        interval.end>interval.start&&interval.start<end&&epoch<interval.end)){
       declaration.state='conflict';dateIssue('overlapping-program-intervals',declaration.line,currentSequence);
      }
      anchoredIntervals.push({start:epoch,end,discontinuity});
     }
     anchorEpochs.add(epoch);
     previousAnchor={epoch,start:time,discontinuity};
    }
    if(timeline.anchors.length<128)timeline.anchors.push({...declaration,sequence:currentSequence,discontinuity:discontinuityBase+discontinuity});
    else timeline.truncated=true;
    pendingDate=null;
   }
   segmentDurations.push({line:durationLine,sequence:currentSequence,duration,roundedDuration});
   currentSequence++;
   time+=duration;
   if(!Number.isFinite(time))throw Error('HLS duration overflow');
   previousSegment={url,end:r?.end,ambiguousRange};
   previousPart=null;
   range=null;
   duration=durationLine=durationNanoseconds=null;
   nextGap=false;
   pendingPartDuration=0;
   pendingParts=0;
  }
 }
 if(nextVariant)addGap({kind:'truncated-playlist',tag:'EXT-X-STREAM-INF',line:nextVariant.line,reason:'variant-uri-missing-at-end'});
 if(range)addGap({kind:'truncated-playlist',tag:'EXT-X-BYTERANGE',line:range.line,reason:'segment-uri-missing-at-end'});
 if(durationLine!==null)addGap({kind:'truncated-playlist',tag:'EXTINF',line:durationLine,reason:'segment-uri-missing-at-end'});
 if(pendingParts){time+=pendingPartDuration;if(!Number.isFinite(time))throw Error('HLS duration overflow');addGap({kind:'partial-segment-only',sequence:currentSequence,parts:pendingParts,meaning:'Trailing partial segments do not establish a completed segment.'});}
 if(playlistType==='VOD'&&!endList)addGap({kind:'hls-vod-without-endlist'});
 if(hasMap)requireVersion(iframeOnly?'iframeMap':'map');
 const effectiveVersion=version??1;
 if(effectiveVersion<minimumVersion)addGap({kind:'insufficient-hls-version',version:effectiveVersion,declaredVersion:version,minimumVersion});
 if(partEntries.length&&partTarget===null)addGap({kind:'missing-hls-part-target'});
 if(partTarget!==null){
  if(partHoldBack===null||partHoldBack<2*partTarget)addGap({kind:'missing-or-short-hls-part-hold-back'});
  for(const [i,part] of partEntries.entries()){
   const next=partEntries[i+1];
   if(part.duration>partTarget||!part.gap&&!part.independent&&next?.sequence===part.sequence&&part.duration<0.85*partTarget)
    addGap({kind:'hls-part-duration-outside-target',...part,target:partTarget});
  }
 }
 const mixed=masterTag!==undefined&&mediaTag!==undefined;
 if(mixed)addGap({kind:'mixed-hls-playlist',masterTag,mediaTag,reason:'master-and-media-tags-must-not-coexist'});
 if(!masterTag){
  if(targetLine===null)addGap({kind:'missing-hls-target-duration',tag:hlsTargetTag});
  if(targetDuration!==null&&!duplicateTarget)for(const segment of segmentDurations){
   if(segment.roundedDuration>targetDuration)addGap({kind:'hls-segment-exceeds-target-duration',tag:hlsTargetTag,
    line:segment.line,sequence:segment.sequence,duration:segment.duration,targetDuration:targetDuration.toString()});
  }
 }
 if(pendingDate)dateIssue('declaration-without-complete-segment',pendingDate.line,currentSequence);
 const programTimeline={state:!timeline.declarations?'not-declared':issueCount?'unverified':timeline.truncated?'partial':'declared',
  ...timeline,issueCount,precision:{intervalOverlap:'exact nanoseconds for supported explicit anchors and segment durations',
   sequentialOffsetToleranceMilliseconds:1},
  basis:'Explicit playlist declarations for complete segments. No inferred timestamps, sample clock or server time verified.'};
 return {kind:mixed?'hls-mixed':masterTag?'hls-master':'hls-media',source:base,variants,renditions,resources,encrypted,sequence,discontinuityBase,skipped,endList,version,effectiveVersion,minimumVersion,playlistType,targetDuration:targetDuration?.toString()??null,partTarget,iframeOnly,duration:time,programTimeline,counts:{listedSegments:resources.filter(x=>x.role==='media').length,listedParts:resources.filter(x=>x.role==='partial-segment').length,trailingParts:pendingParts},coverage:{terminal:!mixed&&endList,completeInventory:!mixed&&endList&&!gaps.some(x=>x.kind!=='encrypted-content'),scope:mixed?'invalid-mixed-playlist':endList?'listed-vod-resources':'current-live-manifest-window',duration:'Sum of listed complete-segment durations plus trailing partial durations; overlapping parts of completed segments are not added twice. This is not verified playback duration.',gaps}};
}
function partDuration(value){if(!hlsDecimal.test(value??''))throw Error('Invalid partial segment duration');const n=Number(value);if(!Number.isFinite(n)||n<=0)throw Error('Invalid partial segment duration');return n;}
function parseRange(s,previous,url){const m=/^(\d+)(?:@(\d+))?$/.exec(s);if(!m)throw Error('Invalid HLS byte range');const length=number(m[1],'range length',1),start=m[2]!==undefined?number(m[2],'range offset'):previous?.url===url&&Number.isSafeInteger(previous.end)?previous.end+1:null;if(start===null)throw Error('Implicit byte range lacks same-resource predecessor');const end=start+(length-1);if(!Number.isSafeInteger(end))throw Error('HLS range exceeds supported integer bounds');return {start,end};}
function exactIsoDuration(value){
 if(value===undefined)return null;
 if(typeof value==='string'&&value.length>2048)throw Error('ISO duration precision limit');
 if(typeof value==='string')value=value.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g,'');
 const match=typeof value==='string' && /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(value);
 if(!match||match[0].length!==value.length||!match.slice(1).some(part=>part!==undefined)||value.endsWith('T'))throw Error('Unsupported ISO duration');
 const [,days='0',hours='0',minutes='0',seconds='0']=match;
 const [whole,fraction='']=seconds.split('.');
 const precision=fraction.length;
 const scale=10n**BigInt(precision);
 const integer=BigInt(days)*86400n+BigInt(hours)*3600n+BigInt(minutes)*60n+BigInt(whole);
 const duration={ticks:integer*scale+BigInt(fraction),scale,precision};
 if(!Number.isFinite(durationSeconds(duration)))throw Error('ISO duration overflow');
 return duration;
}
const durationSeconds=duration=>duration===null?null:Number(`${duration.ticks}e-${duration.precision}`);
const zeroDuration={ticks:0n,scale:1n,precision:0};
function dashDurationIdentity(duration){
 if(duration.ticks===0n)return '0';
 const coefficient=duration.ticks.toString(),withoutTrailingZeros=coefficient.replace(/0+$/,'');
 const normalizedZeros=Math.min(duration.precision,coefficient.length-withoutTrailingZeros.length);
 return `${coefficient.slice(0,coefficient.length-normalizedZeros)}e-${duration.precision-normalizedZeros}`;
}
export function isoDuration(value){return durationSeconds(exactIsoDuration(value));}
function combineDuration(left,right,sign=1n){
 const {scale,precision}=left.precision>=right.precision?left:right;
 return {ticks:left.ticks*(scale/left.scale)+sign*right.ticks*(scale/right.scale),scale,precision};
}
function exactDashTicks(duration,timescale,offset,label){
 const ticks=duration.ticks*BigInt(timescale)+BigInt(offset)*duration.scale;
 if(ticks>BigInt(Number.MAX_SAFE_INTEGER)*duration.scale)throw Error(label);
 return {ticks,scale:duration.scale};
}
function segmentCountBefore(end,start,step){
 const span=end.ticks-BigInt(start)*end.scale,segment=BigInt(step)*end.scale;
 return span>0n?(span+segment-1n)/segment:0n;
}
const a=(obj,key,fallback)=>obj?.['@_'+key]??fallback;
const textOf=v=>typeof v==='object'?v?.['#text']:v;
const baseOf=(obj,parent)=>{const value=textOf(arr(obj?.BaseURL)[0]);return value?absolute(String(value),parent):parent;};
// Alternatives are described only at each level against the selected parent, not
// expanded into a potentially exponential cross-product or automatically fetched.
function baseChoice(obj,parent,level){
 const declarations=arr(obj?.BaseURL);
 return {level,selected:0,alternatives:declarations.map((v,index)=>{
  const serviceLocation=a(v,'serviceLocation',null);
  try{return {url:textOf(v)?absolute(String(textOf(v)),parent):parent,serviceLocation};}
  catch(e){if(!index)throw e;return {url:null,state:'unsupported-alternative',serviceLocation};}
 })};
}
const dashNamespace='urn:mpeg:dash:schema:mpd:2011';
const xlinkNamespace='http://www.w3.org/1999/xlink';
const dashResolveToZero='urn:mpeg:dash:resolve-to-zero:2013';
const dashLinkedElements=new Set(['Period','AdaptationSet','SegmentList','EventStream','InitializationSet','Preselection']);
function projectDashXml(text){
 const ordered=parseSafeXML087(text,{preserveOrder:true});
 const rawRoot=ordered.find(entry=>!Object.keys(entry)[0].startsWith('?'));
 let rootNamespace;
 function project(entry,inherited,root=false){
  const [qualified]=Object.keys(entry),attributes=entry[':@']??{},namespaces=Object.create(inherited);
  for(const [key,value] of Object.entries(attributes)){
   if(key==='@_xmlns')namespaces['']=value;
   else if(key.startsWith('@_xmlns:'))namespaces[key.slice(8)]=value;
  }
  const separator=qualified.indexOf(':'),prefix=separator<0?'':qualified.slice(0,separator),name=qualified.slice(separator+1);
  const namespace=namespaces[prefix]??(prefix?null:'');
  if(root){
   if(name!=='MPD'||namespace!==dashNamespace&&namespace!=='')throw Error('DASH MPD root namespace required');
   rootNamespace=namespace;
  }else if(namespace!==rootNamespace)return null;
  const node=Object.create(null);
  for(const [key,value] of Object.entries(attributes)){
   if(key==='@_xmlns'||key.startsWith('@_xmlns:'))continue;
   const attribute=key.slice(2),separator=attribute.indexOf(':');
   if(separator<0)node[key]=value;
   else if(namespaces[attribute.slice(0,separator)]===xlinkNamespace&&attribute.slice(separator+1)==='href'){
    if(node['@_xlink:href']!==undefined)throw Error('Duplicate expanded DASH XLink attribute');
    if(value===dashResolveToZero&&dashLinkedElements.has(name))return null;
    node['@_xmlns:xlink']=xlinkNamespace;
    node['@_xlink:href']=value;
   }
  }
  for(const child of entry[qualified]){
   if(child['#text']!==undefined){node['#text']=(node['#text']??'')+child['#text'];continue;}
   if(Object.keys(child)[0].startsWith('?'))continue;
   const result=project(child,namespaces);
   if(!result)continue;
   const [local,value]=result;
   if(node[local]===undefined)node[local]=value;
   else if(Array.isArray(node[local]))node[local].push(value);
   else node[local]=[node[local],value];
  }
  return [name,node];
 }
 const root=rawRoot&&project(rawRoot,Object.create(null),true);
 if(!root)throw Error('MPD root required');
 return {mpd:root[1],namespace:rootNamespace||null};
}
const dashScopeElements=['MPD','Period','AdaptationSet','Representation'];
export function dashSegmentListScopeKeys({periodIndex,adaptationIndex,representationIndex}){
 return [JSON.stringify([periodIndex,adaptationIndex,representationIndex]),
  JSON.stringify([periodIndex,adaptationIndex]),JSON.stringify([periodIndex]),'[]'];
}
function unresolvedXlinks(tree,addGap){
 const stack=[{value:tree,namespaces:Object.create(null),scope:[],structural:true,element:null}];
 const segmentListScopes=new Set();
 while(stack.length){
  const {value,namespaces,scope,structural,element,directSegmentList}=stack.pop();
  if(!value||typeof value!=='object')continue;
  const ns=Object.assign(Object.create(null),namespaces);
  for(const [key,uri] of Object.entries(value))if(key.startsWith('@_xmlns:'))ns[key.slice(8)]=uri;
  for(const [key,child] of Object.entries(value)){
   if(key.startsWith('@_')){
    const prefix=/^@_([^:]+):href$/.exec(key)?.[1];
    if(prefix&&ns[prefix]==='http://www.w3.org/1999/xlink'){
     const [,periodIndex,adaptationIndex,representationIndex]=scope;
     const location={scope:dashScopeElements[scope.length-1]??'document'};
     if(periodIndex!==undefined)location.periodIndex=periodIndex;
     if(adaptationIndex!==undefined)location.adaptationIndex=adaptationIndex;
     if(representationIndex!==undefined)Object.assign(location,{representationIndex,representationKey:JSON.stringify(scope.slice(1))});
     if(directSegmentList){
      location.segmentListScopeKey=JSON.stringify(scope.slice(1));
      segmentListScopes.add(location.segmentListScopeKey);
     }
     addGap({kind:'unresolved-dash-xlink',element,...location,reason:'XLink was not resolved; no linked resource was fetched.'});
    }
   }else if(key!=='#text'){
    const inPath=structural&&key===dashScopeElements[scope.length];
    for(const [index,value] of arr(child).entries()){
     stack.push({value,namespaces:ns,scope:inPath?[...scope,index]:scope,structural:inPath,element:key,
      directSegmentList:structural&&scope.length>0&&key==='SegmentList'});
    }
   }
  }
 }
 return segmentListScopes;
}
const dashTemplateToken=/\$\$|\$(RepresentationID|Bandwidth|Number|Time)(?:%0(\d+)d)?\$|\$/g;
function dashTemplateUses(template,...keys){
 for(const [,key] of (template??'').matchAll(dashTemplateToken))if(keys.includes(key))return true;
 return false;
}
function substitute(template,values){
 return template.replace(dashTemplateToken,(token,key,padding)=>{
  if(token==='$$')return '$';
  if(!key)throw Error('Unsupported DASH template variable');
  if(values[key]===undefined)throw Error('Missing DASH template value');
  const width=padding?number(padding,'DASH padding',1):0;
  if(width>20)throw Error('DASH padding limit');
  return String(values[key]).padStart(width,'0');
 });
}
function mergedElement(...items){const present=items.filter(x=>x&&typeof x==='object');return present.length?Object.assign({},...present):null;}
function dashRange(value){if(value===undefined)return null;const m=/^(\d+)-(\d+)$/.exec(value);if(!m)throw Error('Invalid DASH range');const start=number(m[1],'range'),end=number(m[2],'range');if(end<start)throw Error('Invalid DASH range order');return {start,end};}

function dashDependencyRange(value,declaration,gap,url){
 if(value!==undefined&&/^(?:\d+-|-\d+)$/.test(value)){
  const offset=number(value.replace('-',''),'range');
  const rangeExpression=value.startsWith('-')?`-${offset}`:`${offset}-`;
  gap('unresolved-dash-dependency-range',{declaration,rangeExpression,...(url?{url}:{}),reason:'closed-byte-range-required'});
  return null;
 }
 return dashRange(value);
}

function dashURLDependency(node,declaration,base,declaredBase,gap){
 const source=a(node,'sourceURL'),rangeValue=a(node,'range');
 let url,reason;
 if(source===undefined&&(!declaredBase||rangeValue===undefined)){
  reason=declaredBase?'implicit-url-without-range':'no-declared-base-url';
 }else{
  try{url=absolute(source??base,base);}
  catch{reason='invalid-or-unsupported-resource-url';}
 }
 const range=dashDependencyRange(rangeValue,declaration,gap,url);
 if(reason){gap('unresolved-dash-dependency-url',{declaration,range,reason});return null;}
 return rangeValue===undefined||range!==null?{url,range,declaration}:null;
}

function dashTemplateDependency(template,declaration,base,values,gap){
 try{return {url:absolute(substitute(template,values),base),declaration};}
 catch{
  gap('unresolved-dash-dependency-url',{declaration,reason:'invalid-or-unsupported-resource-template'});
  return null;
 }
}

const lastSegmentScheme='http://dashif.org/guidelines/last-segment-number';
function dashEndNumbers(levels){
 const declarations=[];
 for(const level of levels)for(const descriptor of arr(level.SupplementalProperty)){
  if(a(descriptor,'schemeIdUri')?.trim().toLowerCase()===lastSegmentScheme)
   declarations.push(dashInteger(a(descriptor,'value'),'last segment number'));
 }
 return declarations;
}

function reportDashPeriodEdges(first,lastEnd,{dynamic,scale,pto,pd,gap}){
 if(dynamic||pd?.ticks===0n||first===undefined)return;
 if(first>pto)gap('gap-at-dash-period-start',{timescale:scale,presentationTimeOffset:pto,firstSegmentTime:first});
 if(pd!==null){
  const boundary=pd.ticks*BigInt(scale)+BigInt(pto)*pd.scale;
  if(BigInt(lastEnd)*pd.scale<boundary)
   gap('gap-at-dash-period-end',{timescale:scale,presentationTimeOffset:pto,lastSegmentEnd:Number(lastEnd),periodDuration:durationSeconds(pd)});
 }
}

function expandDashTimeline(timeline,timing){
 const {startNumber,endNumber,scale,pto,pd,maxEntries,maxTimelineRepeats,gap,checkEdges=true}=timing;
 const entries=arr(timeline?.S),segments=[];
 if(!entries.length)gap('empty-dash-timeline');
 if(timeline?.Pattern!==undefined){gap('unsupported-dash-timeline-pattern');return segments;}
 let clock=0,n=startNumber,lastEnd;
 for(const [index,entry] of entries.entries()){
  if(['n','k','p','pE','ssp'].some(key=>a(entry,key)!==undefined)){
   gap('unsupported-dash-timeline-addressing',{index});break;
  }
  const d=dashInteger(a(entry,'d'),'timeline duration',1),t=dashInteger(a(entry,'t',clock),'timeline start');
  if(index&&t<clock){gap('conflicting-dash-timeline',{index,expectedStart:clock,declaredStart:t});break;}
  if(index&&t>clock)gap('gap-in-dash-timeline',{index,expectedStart:clock,declaredStart:t});
  clock=t;
  let repeat=dashInteger(a(entry,'r',0),'repeat',-Number.MAX_SAFE_INTEGER);
  const next=entries[index+1];
  if(repeat<0){
   const nextTime=a(next,'t');
   if(next!==undefined&&nextTime===undefined){gap('unbounded-timeline',{index,reason:'next-start-missing'});break;}
   const nextClock=nextTime===undefined?null:dashInteger(nextTime,'next time');
   const end=nextClock!==null?{ticks:BigInt(nextClock),scale:1n}:
    pd!==null?exactDashTicks(pd,scale,pto,'DASH timeline boundary overflow'):null;
   if(end!==null){
    const count=segmentCountBefore(end,clock,d);
    if(count===0n){gap('conflicting-dash-timeline',{index,declaredStart:clock,repeatBoundary:nextClock??durationSeconds({ticks:end.ticks,precision:pd.precision})});break;}
    repeat=Number(count)-1;
   }
   else if(endNumber!==null)repeat=endNumber-n;
   else{gap('unbounded-timeline',{index});repeat=0;}
  }
  const limit=endNumber===null?repeat:Math.min(repeat,endNumber-n);
  if(limit>maxTimelineRepeats)throw Error('DASH repeat limit');
  if(segments.length+limit+1>maxEntries)throw inventoryLimit('DASH timeline resource limit',maxEntries);
  for(let r=0;r<=limit;r++){
   if(!Number.isSafeInteger(clock)||!Number.isSafeInteger(clock+d)||!Number.isSafeInteger(n))throw Error('DASH timeline overflow');
   segments.push({time:clock,end:clock+d,duration:d/scale,number:n++});
   clock+=d;
    lastEnd=clock;
  }
  if(limit<repeat||(endNumber!==null&&n>endNumber&&next!==undefined)){
   gap('conflicting-dash-end-number',{index,endNumber});break;
  }
 }
 if(endNumber!==null&&n<=endNumber)gap('dash-end-number-not-reached',{endNumber,lastNumber:segments.at(-1)?.number??null});
 if(checkEdges)reportDashPeriodEdges(segments[0]?.time,lastEnd,timing);
 return segments;
}

function expandDashDuration(tpl,timing){
 const {startNumber,endNumber,scale,pto,pd,maxEntries,gap}=timing;
 const d=dashInteger(a(tpl,'duration'),'duration',1),delta=dashInteger(a(tpl,'eptDelta',0),'eptDelta',-Number.MAX_SAFE_INTEGER);
 if(!Number.isSafeInteger(pto+delta))throw Error('Invalid DASH eptDelta');
 if(pd===null&&endNumber===null){gap('unknown-duration');return [];}
 const ticks=pd===null?null:exactDashTicks(pd,scale,0,'DASH duration overflow');
 const impliedCount=ticks===null?null:segmentCountBefore(ticks,delta,d);
 const declaredCount=endNumber===null?null:BigInt(endNumber)-BigInt(startNumber)+1n;
 if(declaredCount!==null&&impliedCount!==null&&declaredCount>impliedCount)
  gap('conflicting-dash-end-number',{endNumber,lastNumberByDuration:impliedCount?Number(BigInt(startNumber)+impliedCount-1n):null});
 const exactCount=declaredCount===null||impliedCount!==null&&impliedCount<declaredCount?impliedCount:declaredCount;
 if(exactCount>BigInt(maxEntries))throw inventoryLimit('DASH resource limit',maxEntries);
 if(delta>0||delta<=-d)gap('simple-addressing-period-boundary');
 const count=Number(exactCount),segments=[];
 for(let k=0;k<count;k++){
  const n=startNumber+k,time=pto+delta+k*d,urlTime=pto+k*d;
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(time)||!Number.isSafeInteger(time+d)||!Number.isSafeInteger(urlTime))throw Error('DASH timeline overflow');
  segments.push({number:n,time,end:time+d,urlTime,duration:d/scale});
 }
 if(count)reportDashPeriodEdges(segments[0].time,BigInt(segments.at(-1).time)+BigInt(d),timing);
 return segments;
}

function dashSegmentListIntervals(list,count,timing){
 const scale=dashInteger(a(list,'timescale',1),'timescale',1);
 const startNumber=dashInteger(a(list,'startNumber',1),'startNumber',1);
 const pto=dashInteger(a(list,'presentationTimeOffset',0),'presentationTimeOffset');
 if(list.SegmentTimeline!==undefined){
  const timeline=expandDashTimeline(list.SegmentTimeline,{...timing,startNumber,endNumber:null,scale,pto,checkEdges:false});
  if(timeline.length!==count)
   timing.gap('dash-segment-list-timeline-count-mismatch',{listedSegments:count,timelineSegments:timeline.length});
  return {intervals:timeline.slice(0,count),scale,pto};
 }
 const duration=dashInteger(a(list,'duration'),'duration',1);
 // In duration-based SegmentList addressing the MPD start is relative to
 // segment number 1. PTO maps media timestamps, not this MPD position.
 const first=BigInt(startNumber-1)*BigInt(duration);
 const end=first+BigInt(count)*BigInt(duration);
 if(end>BigInt(Number.MAX_SAFE_INTEGER))throw Error('DASH segment list timing overflow');
 const intervals=Array.from({length:count},(_,index)=>{
  const time=Number(first)+index*duration;
  return {time,end:time+duration,duration:duration/scale};
 });
 return {intervals,scale,pto:0};
}

function checkDashSegmentListTiming(list,count,{periodStartSeconds,pd,dynamic,maxEntries,maxTimelineRepeats,gap,allowInvalidDashSegmentListTiming}){
 let incomplete=false;
 const report=(kind,details)=>{incomplete=true;gap(kind,details);};
 if(count===0){
  report('empty-dash-segment-list');
  return {coverage:{state:'incomplete'},segments:[]};
 }
 if(list.SegmentTimeline===undefined&&a(list,'duration')===undefined)
  return {coverage:{state:'unverified',reason:'segment-list-timing-undeclared'},segments:[]};
 let timing;
 try{
  timing=dashSegmentListIntervals(list,count,{pd,dynamic,maxEntries,maxTimelineRepeats,gap:report});
 }catch(error){
  if(!allowInvalidDashSegmentListTiming||!(error instanceof DashIntegerError))throw error;
  report('invalid-dash-segment-list-timing',{field:error.field});
  return {coverage:{state:'incomplete',reason:'segment-list-timing-invalid'},segments:[]};
 }
 const {intervals,scale,pto}=timing;
 let outsideSegments=0,firstOutsideSegmentIndex,firstInside,lastInside;
 const segments=intervals.map((interval,segmentIndex)=>{
  const startTicks=BigInt(interval.time)-BigInt(pto);
  const segment={start:periodStartSeconds===null?null:periodStartSeconds+Number(startTicks)/scale,duration:interval.duration};
  const periodIntersection=dashPeriodIntersection(interval,{scale,pto,pd,dynamic,periodStartSeconds});
  if(periodIntersection===undefined)return segment;
  if(periodIntersection===null){
   outsideSegments++;
   firstOutsideSegmentIndex??=segmentIndex;
   return {...segment,periodIntersection};
  }
  firstInside??=interval;
  lastInside=interval;
  return {...segment,periodIntersection};
 });
 reportDashPeriodEdges((firstInside??intervals[0])?.time,(lastInside??intervals.at(-1))?.end,{pd,dynamic,scale,pto,gap:report});
 if(!dynamic&&outsideSegments)
  report('dash-segment-list-outside-period',{
   listedSegments:count,outsideSegments,firstOutsideSegmentIndex,periodDuration:durationSeconds(pd)
  });
 const coverage=incomplete?{state:'incomplete'}:dynamic||pd===null?
  {state:'unverified',reason:dynamic?'dynamic-period':'unknown-period-duration'}:{state:'declared-period-covered'};
 return {coverage,segments};
}
function dashPeriodIntersection(interval,{scale,pto,pd,dynamic,periodStartSeconds}){
 if(dynamic||pd===null||interval.end===undefined)return undefined;
 const offset=BigInt(pto),start=BigInt(interval.time)-offset,end=BigInt(interval.end)-offset;
 const clippedStart=start<0n?0n:start,relativeEnd=end*pd.scale,periodEnd=pd.ticks*BigInt(scale);
 const clipsEnd=relativeEnd>periodEnd,clippedEnd=clipsEnd?periodEnd:relativeEnd;
 const span=clippedEnd-clippedStart*pd.scale;
 if(span<=0n)return null;
 return {start:periodStartSeconds===null?null:periodStartSeconds+Number(clippedStart)/scale,
  duration:clipsEnd?durationSeconds({ticks:span,precision:pd.precision})/scale:Number(end-clippedStart)/scale};
}
function dashAvailabilitySettings(segmentInfo,levels){
 const declarations=[segmentInfo,...levels.map(level=>arr(level.BaseURL)[0])];
 let offset=0,complete=true;
 for(const declaration of declarations){
  const raw=a(declaration,'availabilityTimeOffset');
  const completeValue=a(declaration,'availabilityTimeComplete');
  if(raw!==undefined){
   if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!Number.isFinite(offset+Number(raw)))return {state:'unsupported-availability-offset'};
   offset+=Number(raw);
  }
  if(completeValue!==undefined&&!['true','1','false','0'].includes(completeValue))return {state:'unsupported-availability-completeness'};
  if(completeValue==='false'||completeValue==='0')complete=false;
 }
 return {state:'declared',offset,complete};
}

export function parseDASH(text,base,{maxEntries=10000,maxTimelineRepeats=10000,allowInvalidDashSegmentListTiming=false,isolateInvalidDashRepresentations=false}={}){
 if(typeof text!=='string'||Buffer.byteLength(text)>2097152||/<!DOCTYPE|<!ENTITY/i.test(text)||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>100000||!Number.isSafeInteger(maxTimelineRepeats)||maxTimelineRepeats<1||maxTimelineRepeats>100000||typeof allowInvalidDashSegmentListTiming!=='boolean')throw Error('Invalid DASH input/budget or DTD');
 const {mpd,namespace}=projectDashXml(text);
 const resources=[],representations=[],periodInventory=[],gaps=[],duration=exactIsoDuration(a(mpd,'mediaPresentationDuration'));
 const type=a(mpd,'type','static'),dynamic=type==='dynamic';
 const revision={id:a(mpd,'id',null),publishTime:a(mpd,'publishTime',null),availabilityStartTime:a(mpd,'availabilityStartTime',null),
  timeShiftBufferDepth:isoDuration(a(mpd,'timeShiftBufferDepth')),minimumUpdatePeriod:isoDuration(a(mpd,'minimumUpdatePeriod'))};
 const locationNodes=arr(mpd.Location);
 if(locationNodes.length>maxEntries)throw inventoryLimit('DASH update location limit',maxEntries);
 const locations=locationNodes.map(value=>{
  const location=textOf(value);
  try{return {url:absolute(location,base)};}catch{return {url:null,state:'unsupported-location'};}
 });
 const manifestRequestURL=URL.parse(base)?.href.split('#',1)[0];
 let periodStart=zeroDuration,latestPeriodEnd=null,latestPeriodIndex=null,previousPeriodEnd=null;
 const addGap=x=>{if(gaps.length>=maxEntries)throw inventoryLimit('DASH gap limit',maxEntries);gaps.push(x);};const add=x=>{if(resources.length>=maxEntries)throw inventoryLimit('DASH resource limit',maxEntries);resources.push(x);};
 const linkedSegmentListScopes=unresolvedXlinks({MPD:mpd},addGap);let baseMetadataCount=0;
 const periods=arr(mpd.Period);
 if(periods.length>maxEntries)throw inventoryLimit('DASH period limit',maxEntries);
 const multiRepresentation=isolateInvalidDashRepresentations||periods.reduce((count,p)=>
  count+arr(p.AdaptationSet).reduce((sum,adapt)=>sum+arr(adapt.Representation).length,0),0)>1;
 if(!['dynamic','static'].includes(type))addGap({kind:'unsupported-dash-presentation-type',type});
 if(locations.some(location=>!location.url))addGap({kind:'unusable-dash-update-location'});
 let nextStartKnown=true;
 for(const [pi,p]of periods.entries()){
  const explicitStart=exactIsoDuration(a(p,'start'));
  const startKnown=explicitStart!==null||nextStartKnown;
  periodStart=explicitStart??periodStart;
  const nextBoundary=exactIsoDuration(a(periods[pi+1],'start'))??(pi===periods.length-1?duration:null);
   let pd=exactIsoDuration(a(p,'duration'))??(nextBoundary===null||!startKnown?null:combineDuration(nextBoundary,periodStart,-1n));
  const periodStartSeconds=startKnown?durationSeconds(periodStart):null;
   if(pd!==null&&pd.ticks<0n){
    if(dynamic||pi!==periods.length-1)throw Error('Invalid DASH period order');
    addGap({kind:'conflicting-dash-presentation-duration',period:pi,start:periodStartSeconds,presentationDuration:durationSeconds(duration)});
    pd=null;
   }
   if(!dynamic&&pi===0&&periodStart.ticks>0n)
    addGap({kind:'gap-before-first-dash-period',period:pi,start:periodStartSeconds});
  if(startKnown&&latestPeriodEnd!==null&&combineDuration(periodStart,latestPeriodEnd,-1n).ticks<0n)
   addGap({kind:'conflicting-dash-period-timing',period:pi,priorPeriod:latestPeriodIndex,start:periodStartSeconds,priorEnd:durationSeconds(latestPeriodEnd)});
   else if(startKnown&&previousPeriodEnd!==null&&combineDuration(periodStart,previousPeriodEnd,-1n).ticks>0n)
    addGap({kind:'gap-between-dash-periods',period:pi,priorPeriod:pi-1,start:periodStartSeconds,priorEnd:durationSeconds(previousPeriodEnd)});
  if(pd===null&&pi<periods.length-1)addGap({kind:'unknown-period-boundary',period:pi});
  if(!startKnown)addGap({kind:'unknown-dash-period-start',period:pi});
  if(p.ImportedMPD!==undefined)addGap({kind:'unsupported-imported-dash-period',period:pi});
  const hasRepresentations=arr(p.AdaptationSet).some(adapt=>arr(adapt.Representation).length);
  if(!hasRepresentations&&p.ImportedMPD===undefined)addGap({kind:'empty-dash-period',period:pi});
  periodInventory.push({periodIndex:pi,id:a(p,'id',null),start:periodStartSeconds,duration:durationSeconds(pd),
   timing:startKnown&&pd!==null?'bounded':'unverified',
   state:pd?.ticks===0n?'zero-duration':p.ImportedMPD!==undefined?'imported':hasRepresentations?'listed':'empty'});
  if(pd?.ticks===0n)addGap({kind:'zero-duration-dash-period',period:pi});
  for(const [ai,adapt]of arr(p.AdaptationSet).entries()){
   const reps=arr(adapt.Representation);
   if(reps.length>maxEntries-representations.length)throw inventoryLimit('DASH representation limit',maxEntries);
   if(!reps.length)continue;
   const components=arr(adapt.ContentComponent);
   const componentValue=field=>{
    const first=a(components[0],field,null);
    return first!==null&&components.every(component=>a(component,field,null)===first)?first:null;
   };
   const language=a(adapt,'lang')??componentValue('lang'),contentType=a(adapt,'contentType')??componentValue('contentType');
   for(const [ri,rep]of reps.entries()){
   const declaredId=a(rep,'id'),id=String(a(rep,'id',`${pi}-${ai}-${ri}`));
   const common={representationKey:JSON.stringify([pi,ai,ri]),periodIndex:pi,adaptationIndex:ai,representationIndex:ri,
    period:String(a(p,'id',pi)),adaptation:String(a(adapt,'id',ai)),representation:id,language,
    mimeType:a(rep,'mimeType',a(adapt,'mimeType',null)),contentType,
    codecs:a(rep,'codecs',a(adapt,'codecs',null)),bandwidth:a(rep,'bandwidth',null),
    declaredTrackIds:[a(p,'id',null),a(adapt,'id',null),declaredId??null],periodStart:periodStartSeconds};
   const values={RepresentationID:declaredId,Bandwidth:a(rep,'bandwidth')};
   const entry={...common,baseURL:null,baseURLChoices:[],dependencyIds:(a(rep,'dependencyId','').match(/\S+/g)??[]),
    periodStartIdentity:startKnown?dashDurationIdentity(periodStart):null,
    baseURLChoiceMeaning:'Declared alternatives resolved against the selected parent only; no cross-product or fallback attempted.'};
   representations.push(entry);
   const gap=(kind,details={})=>addGap({kind,representation:id,representationKey:common.representationKey,...details});
   if(common.language!==null&&!/^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8})*$/.test(common.language)){
    gap('invalid-dash-language-declaration');
    entry.language=common.language=null;
   }
   if(pd?.ticks===0n)continue;
   const initialResources=resources.length;
   let stage='base-url';
   try{
   let rb=base;
   for(const [level,obj] of [['MPD',mpd],['Period',p],['AdaptationSet',adapt],['Representation',rep]]){
    const count=arr(obj?.BaseURL).length;
    baseMetadataCount+=count;
    if(baseMetadataCount>maxEntries)throw inventoryLimit('DASH BaseURL metadata limit',maxEntries);
    if(count){entry.baseURLChoices.push(baseChoice(obj,rb,level));rb=baseOf(obj,rb);}
   }
   entry.baseURL=rb;
   stage='addressing';
   const levels=[rep,adapt,p,mpd],addressing=['SegmentTemplate','SegmentList','SegmentBase'];
   let selectedKind=null;const inherited=[],segmentListDependencies=[];
   const scopeKeys=linkedSegmentListScopes.size?dashSegmentListScopeKeys(common):null;
   let ambiguous=false;
   for(const [levelIndex,level] of levels.entries()){
    const declared=addressing.filter(k=>level[k]!==undefined);
    if(!declared.length)continue;
    if(declared.length>1||declared.some(kind=>Array.isArray(level[kind]))){ambiguous=true;break;}
    if(!selectedKind)selectedKind=declared[0];
    if(declared[0]!==selectedKind)break;
    inherited.unshift(level[selectedKind]);
    if(selectedKind==='SegmentList'&&scopeKeys&&linkedSegmentListScopes.has(scopeKeys[levelIndex]))
     segmentListDependencies.push(scopeKeys[levelIndex]);
   }
   // A same-type list can contribute inherited fields. An unresolved list
   // above a different addressing kind is outside this representation's plan.
   if(scopeKeys&&ambiguous)representations.at(-1).segmentListDependencyScopeKeys=scopeKeys.filter(key=>linkedSegmentListScopes.has(key));
   else if(segmentListDependencies.length)representations.at(-1).segmentListDependencyScopeKeys=segmentListDependencies;
   if(ambiguous){gap('ambiguous-dash-addressing');continue;}
   const segmentInfo=selectedKind?mergedElement(...inherited)??{}:null;
   const timingValue=(field,defaultValue)=>{
    const raw=String(a(segmentInfo,field,defaultValue)).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g,'');
    return /^\+?\d+$/.test(raw)?raw.replace(/^\+?0*(?=\d)/,''):null;
   };
   entry.sampleTimeline={addressing:selectedKind??'BaseURL',
    timescale:timingValue('timescale',1),presentationTimeOffset:timingValue('presentationTimeOffset',0)};
   if(dynamic)entry.availability=common.availability=dashAvailabilitySettings(segmentInfo,levels);
   const tpl=selectedKind==='SegmentTemplate'?segmentInfo:null;
   const list=selectedKind==='SegmentList'?segmentInfo:null;
   if(rep.ContentProtection||adapt.ContentProtection||p.ContentProtection)gap('encrypted-content');
   if(entry.dependencyIds.length)gap('unverified-dash-representation-dependencies',{dependencyIds:entry.dependencyIds});
   const declaredBase=levels.some(level=>textOf(arr(level.BaseURL)[0]));
   const declaredIndexRange=a(segmentInfo,'indexRange');
   const indexRangeDeclaration=`${selectedKind}@indexRange`;
   const inheritedIndexRange=dashDependencyRange(declaredIndexRange,indexRangeDeclaration,gap,selectedKind==='SegmentBase'&&declaredBase?rb:null);
   const endNumbers=dashEndNumbers(levels);
   if(endNumbers.length&&!tpl)gap('unsupported-dash-end-number-addressing');
   if(values.Bandwidth!==undefined)values.Bandwidth=dashInteger(values.Bandwidth,'bandwidth');
   if(values.Bandwidth>4294967295)gap('dash-bandwidth-outside-uint32');

   for(const [element,role,attribute] of [
    ['Initialization','initialization','initialization'],
    ['BitstreamSwitching','bitstream-switching','bitstreamSwitching'],
    ['RepresentationIndex','index',null]
   ]){
    const nodes=arr(segmentInfo?.[element]);
    const template=attribute===null?undefined:a(tpl,attribute);
    if(!nodes.length&&template===undefined)continue;
    const declaration=`${selectedKind}/${element}`;
    if(nodes.length>1||nodes.length&&template!==undefined)
     gap('ambiguous-dash-dependency',{declaration,role,reason:'multiple-declarations'});
    for(const node of nodes){
     const resource=dashURLDependency(node,declaration,rb,declaredBase,gap);
     if(resource)add({...common,role,...resource,...(element==='RepresentationIndex'?{indexScope:'representation'}:{})});
    }
    if(template!==undefined){
     const templateDeclaration=`SegmentTemplate@${attribute}`;
     if(declaredId===undefined&&dashTemplateUses(template,'RepresentationID'))
      gap('missing-dash-representation-id',{declaration:templateDeclaration});
     else{
      const resource=dashTemplateDependency(template,templateDeclaration,rb,values,gap);
      if(resource)add({...common,role,...resource});
     }
    }
    if(element==='RepresentationIndex'&&selectedKind!=='SegmentBase')
     gap('unsupported-indexed-addressing',{declaration,reason:'representation-index-content-not-interpreted'});
   }

   const unresolvedIndexRange=()=>{
    if(inheritedIndexRange!==null)gap('unresolved-dash-dependency-url',{
     declaration:indexRangeDeclaration,range:inheritedIndexRange,reason:'media-resource-unresolved'
    });
   };
   if(tpl){
    const scale=dashInteger(a(tpl,'timescale',1),'timescale',1),media=a(tpl,'media'),index=a(tpl,'index');
    if(scale>4294967295)gap('dash-timescale-outside-uint32');
    if(Array.isArray(tpl.SegmentTimeline)){gap('ambiguous-dash-segment-timeline');continue;}
    if(tpl.SegmentTimeline!==undefined&&a(tpl,'duration')!==undefined)gap('dash-duration-with-segment-timeline');
    const startNumber=dashInteger(a(tpl,'startNumber',1),'startNumber'),pto=dashInteger(a(tpl,'presentationTimeOffset',0),'presentationTimeOffset');
    if(a(tpl,'endNumber')!==undefined)endNumbers.push(dashInteger(a(tpl,'endNumber'),'endNumber'));
    const endNumber=endNumbers[0]??null;
    if(endNumbers.some(n=>n!==endNumber||n<startNumber)){gap('conflicting-dash-end-number');unresolvedIndexRange();continue;}
    if(declaredId===undefined&&[media,index].some(template=>dashTemplateUses(template,'RepresentationID'))){gap('missing-dash-representation-id');unresolvedIndexRange();continue;}
    const segmentIndexTemplate=dashTemplateUses(index,'Number','Time');
    const indexGap=(kind,details={})=>gap(kind,{attribute:'SegmentTemplate@index',...details});
    if(index!==undefined&&!segmentIndexTemplate){
     add({...common,role:'index',url:absolute(substitute(index,values),rb),indexScope:'representation'});
     indexGap('unsupported-indexed-addressing',{reason:'representation-index-content-not-interpreted'});
    }
    if(!media){
     unresolvedIndexRange();
     if(index===undefined||segmentIndexTemplate)gap('missing-template');
     if(!segmentIndexTemplate)continue;
    }
    if(tpl.SegmentTimeline===undefined&&a(tpl,'duration')===undefined&&(index!==undefined||declaredIndexRange!==undefined||tpl.RepresentationIndex!==undefined)){
     if(segmentIndexTemplate)indexGap('unresolved-dash-index-template',{reason:'segment-timing-undeclared'});
     if(media){
      if(!segmentIndexTemplate&&index===undefined)gap('unresolved-dash-media-template',{reason:'segment-timing-undeclared'});
      unresolvedIndexRange();
     }
     continue;
    }
    const timing={startNumber,endNumber,scale,pto,pd,dynamic,maxEntries:maxEntries-resources.length,maxTimelineRepeats,gap};
    const segments=tpl.SegmentTimeline!==undefined?expandDashTimeline(tpl.SegmentTimeline,timing):expandDashDuration(tpl,timing);
    if(media&&!segments.length)unresolvedIndexRange();
    const seenAddresses=new Set();
    for(const s of segments){
     const periodIntersection=dashPeriodIntersection(s,{scale,pto,pd,dynamic,periodStartSeconds});
     if(periodIntersection===null)gap('dash-template-segment-outside-period',{number:s.number});
     const segmentValues={...values,Number:s.number,Time:s.urlTime??s.time};
     if(media){
      const url=absolute(substitute(media,segmentValues),rb);
      if(periodIntersection!==null&&seenAddresses.has(url))gap('ambiguous-dash-media-address',{number:s.number,url});
      else{
       if(periodIntersection!==null)seenAddresses.add(url);
       add({...common,role:'media',url,duration:s.duration,start:periodStartSeconds===null?null:periodStartSeconds+(s.time-pto)/scale,number:s.number,
        ...(periodIntersection===undefined?{}:{periodIntersection}),
        ...(inheritedIndexRange===null?{}:{indexRange:inheritedIndexRange,indexRangeDeclaration})});
      }
     }
     if(segmentIndexTemplate)add({...common,role:'index',url:absolute(substitute(index,segmentValues),rb),number:s.number,
      ...(periodIntersection===undefined?{}:{periodIntersection})});
    }
   }else if(list){
    const urls=arr(list.SegmentURL);
    if(!urls.length)unresolvedIndexRange();
    if(urls.length>maxEntries-resources.length)throw inventoryLimit('DASH resource limit',maxEntries);
    const {coverage,segments}=checkDashSegmentListTiming(list,urls.length,{periodStartSeconds,pd,dynamic,maxEntries,maxTimelineRepeats,gap,allowInvalidDashSegmentListTiming});
    representations.at(-1).timingCoverage=coverage;
    for(const [segmentIndex,s] of urls.entries()){
     const media=a(s,'media'),index=a(s,'index'),indexRangeValue=a(s,'indexRange'),mediaRangeValue=a(s,'mediaRange');
     const segmentGap=(kind,details)=>gap(kind,{...details,segmentIndex});
     const indexRange=dashDependencyRange(indexRangeValue,'SegmentURL@indexRange',segmentGap);
     const range=dashDependencyRange(mediaRangeValue,'SegmentURL@mediaRange',segmentGap);
     const unresolvedIndex=indexRangeValue!==undefined&&indexRange===null;
     const explicitInlineRange=index===undefined?indexRange:null;
     const inlineRange=explicitInlineRange??inheritedIndexRange;
     if(explicitInlineRange&&inheritedIndexRange&&(explicitInlineRange.start!==inheritedIndexRange.start||explicitInlineRange.end!==inheritedIndexRange.end))
      gap('ambiguous-dash-index-ranges',{declaration:indexRangeDeclaration,segmentIndex,indexRange:explicitInlineRange,inheritedIndexRange});
     if(inlineRange!==null&&range!==null&&(inlineRange.start<range.start||inlineRange.end>range.end))
      gap('dash-inline-index-outside-media-range',{segmentIndex,indexRange:inlineRange,mediaRange:range});
     let mediaURL,unresolvedMediaReason;
     if(media===undefined&&!declaredBase)unresolvedMediaReason='no-declared-base-url';
     else if(media===undefined&&mediaRangeValue===undefined)unresolvedMediaReason='implicit-url-without-range';
     else if(mediaRangeValue===undefined||range!==null){
      try{mediaURL=absolute(media??rb,rb);}
      catch{unresolvedMediaReason='invalid-or-unsupported-resource-url';}
      if(mediaURL&&range===null&&mediaURL.split('#',1)[0]===manifestRequestURL)
       unresolvedMediaReason='whole-manifest-is-not-media';
     }
     if(unresolvedMediaReason)segmentGap('unresolved-dash-dependency-url',{
      declaration:'SegmentURL@media',range,reason:unresolvedMediaReason
     });
     else if(mediaURL&&(index!==undefined||!unresolvedIndex))
      add({...common,role:'media',url:mediaURL,range,segmentIndex,...segments[segmentIndex],...(periodStartSeconds===null?{start:null}:{}),
       ...(inlineRange===null?{}:{indexRange:inlineRange}),
       ...(explicitInlineRange===null&&inheritedIndexRange!==null?{indexRangeDeclaration}:{})});
     if(index!==undefined&&!unresolvedIndex)add({...common,role:'index',url:absolute(index,rb),range:indexRange,segmentIndex,
      ...(segments[segmentIndex]?.periodIntersection===undefined?{}:{periodIntersection:segments[segmentIndex].periodIntersection})});
    }
   }else if(selectedKind==='SegmentBase'){
    if(inheritedIndexRange!==null){
     if(declaredBase)add({...common,role:'index',url:rb,range:inheritedIndexRange,indexScope:'representation',declaration:indexRangeDeclaration});
     else unresolvedIndexRange();
    }
    gap('unsupported-indexed-addressing',{reason:'representation-index-content-not-interpreted'});
   }else if(rep.BaseURL||adapt.BaseURL){add({...common,role:'media',url:rb});}else gap('unsupported-addressing');
   }catch(error){
    if(error.diagnostic||!multiRepresentation||!(error instanceof DashIntegerError||error instanceof TypeError||
     /^(?:Unsupported manifest resource|Manifest resource URI required|Unsupported DASH template variable|Missing DASH template value|DASH padding limit|Invalid DASH padding)$/.test(error.message)))throw error;
    resources.length=initialResources;
    gap('invalid-dash-representation-addressing',{stage,...(error.field?{field:error.field}:{})});
   }
  }
  }
  nextStartKnown=startKnown&&pd!==null;
  if(pd!==null){
   periodStart=combineDuration(periodStart,pd);
   if(!Number.isFinite(durationSeconds(periodStart)))throw Error('ISO duration overflow');
   if(latestPeriodEnd===null||combineDuration(periodStart,latestPeriodEnd,-1n).ticks>0n){
    latestPeriodEnd=periodStart;
    latestPeriodIndex=pi;
   }
  }
   previousPeriodEnd=pd===null?null:periodStart;
 }
  if(!dynamic&&duration!==null&&previousPeriodEnd!==null&&combineDuration(previousPeriodEnd,duration,-1n).ticks!==0n)
   addGap({kind:'conflicting-dash-presentation-duration',period:periods.length-1,lastPeriodEnd:durationSeconds(previousPeriodEnd),presentationDuration:durationSeconds(duration)});
 const occurrences=new Map();
 for(const rep of representations){
  const key=JSON.stringify([rep.periodIndex,rep.representation]);
  let group=occurrences.get(key);
  if(!group){group=[];occurrences.set(key,group);}
  group.push(rep);
 }
 for(const group of occurrences.values()){
  if(group.length<2)continue;
  const first=group[0];
  addGap({kind:'ambiguous-dash-representation-id',id:first.representation,period:first.period,
   periodIndex:first.periodIndex,representationKeys:group.map(rep=>rep.representationKey),
   reason:'same-period-occurrence-equivalence-unverified'});
 }
 if(!representations.length)addGap({kind:'no-representations'});if(dynamic)addGap({kind:'dynamic-availability-window',reason:'No claim of all historical/future live segments'});
 return {kind:'dash',source:base,dynamic,type,revision,namespace,manifestSha256:createHash('sha256').update(text).digest('hex'),
  duration:durationSeconds(duration??(!dynamic&&nextStartKnown?previousPeriodEnd:null)),periods:periodInventory,locations,
  representations,resources,coverage:{terminal:!dynamic,completeInventory:!dynamic&&!gaps.some(x=>x.kind!=='encrypted-content'),scope:dynamic?'manifest-live-window':'listed-static-presentation',gaps}};
}
export function parseAssetManifest(input,base,options={}){
 const format=options.format||(typeof input==='string'&&input.trimStart().startsWith('#EXTM3U')?'hls':typeof input==='string'&&input.trimStart().startsWith('<')?'dash':'gltf');
 if(format==='hls')return parseHLS(input,base,options);if(format==='dash')return parseDASH(input,base,options);if(format!=='gltf')throw Error('Unknown asset manifest format');
 const limit=options.maxEntries??10000;if(!Number.isSafeInteger(limit)||limit<1||limit>100000)throw Error('Invalid glTF budget');if(typeof input==='string'&&Buffer.byteLength(input)>2097152)throw Error('glTF input budget');const doc=typeof input==='string'?parseJSON066(input,{maxBytes:2097152,phase:'parse'}):input;if(typeof input!=='string')inspectData066(doc,{maxBytes:2097152,phase:'input'});if(doc?.asset?.version!=='2.0')throw Error('glTF2.0 required');if(!Array.isArray(doc.extensionsRequired??[]))throw Error('Invalid glTF extensions');if((doc.extensionsRequired||[]).length>limit)throw inventoryLimit('glTF extension limit',limit);if((doc.extensionsRequired||[]).some(x=>typeof x!=='string'||x.length>256))throw Error('Invalid glTF extensions');const resources=[],warnings=[];let scanned=0,uriBytes=0;for(const [role,items]of [['buffer',doc.buffers],['image',doc.images]]){if(items!==undefined&&!Array.isArray(items))throw Error('Invalid glTF resources');for(const [i,x]of (items||[]).entries()){if(++scanned>limit)throw inventoryLimit('glTF dependency budget',limit);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid glTF resource');
 if(role==='buffer'&&(x.byteLength===undefined||x.byteLength===0))
  warnings.push({kind:x.byteLength===undefined?'missing-buffer-length':'zero-buffer-length',index:i});
 if(x.uri!==undefined){if(typeof x.uri!=='string'||(uriBytes+=Buffer.byteLength(x.uri))>2097152)throw Error('Invalid glTF URI budget');if(x.byteLength!==undefined&&(!Number.isSafeInteger(x.byteLength)||x.byteLength<0))throw Error('Invalid glTF byte length');resources.push({role,id:String(i),url:absolute(x.uri,base),expected:x.byteLength!==undefined&&x.byteLength>0?{bytes:x.byteLength}:{}});}}}const gaps=(doc.extensionsRequired||[]).map(name=>({kind:'extension-review-required',name}));return {kind:'gltf',source:base,resources,...(warnings.length?{warnings}:{}),extensionsRequired:doc.extensionsRequired||[],coverage:{terminal:true,completeInventory:gaps.length===0,scope:'declared buffer/image URIs; not application-specific extensions or undisclosed resources',gaps}};
}
