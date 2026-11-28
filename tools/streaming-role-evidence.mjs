const manifestMimes=new Map([
 ['application/dash+xml','dash'],['application/vnd.apple.mpegurl','hls'],['application/x-mpegurl','hls'],
 ['audio/mpegurl','hls'],['audio/x-mpegurl','hls']
]);
const subtitleMimes=new Set(['text/vtt','application/ttml+xml','application/x-subrip']);
const webvttHeader=/^WEBVTT(?:[\t ]|\r|\n|$)/;
const webvttCue=/^(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}[\t ]+-->[\t ]+(?:\d{2,}:)?[0-5]\d:[0-5]\d\.\d{3}(?:[\t ]|$)/;
const subtitleCue=/^(?:[^\r\n]+\r?\n)?(?:\d{2}:)?\d{2}:\d{2}[,.]\d+\s+-->/;

function decodePrefix(body,encoding,complete){
 try{return new TextDecoder(encoding,{fatal:true}).decode(body,{stream:!complete});}
 catch{return '';}
}

function xmlPrefix(body,text,complete){
 const prefix=body.subarray(0,4).toString('hex');
 if(prefix.startsWith('feff')||prefix.startsWith('003c'))return decodePrefix(body,'utf-16be',complete).trimStart();
 if(prefix.startsWith('fffe')||prefix.startsWith('3c00'))return decodePrefix(body,'utf-16le',complete).trimStart();
 return text.trimStart();
}

function xmlRoot(prefix){
 while(prefix.startsWith('<?')||prefix.startsWith('<!--')){
  const endTag=prefix.startsWith('<?')?'?>':'-->';
  const end=prefix.indexOf(endTag,2);
  if(end<0)return null;
  prefix=prefix.slice(end+endTag.length).trimStart();
 }
 const tag=/^<(?:(?<prefix>[A-Za-z_][\w.-]*):)?(?<name>[A-Za-z_][\w.-]*)(?=[\s/>])/.exec(prefix);
 if(!tag)return null;
 const {name,prefix:namespacePrefix}=tag.groups;
 if(name!=='tt')return {name};
 const namespaceAttribute=namespacePrefix?'xmlns:'+namespacePrefix:'xmlns';
 let rest=prefix.slice(tag[0].length),namespace=null;
 while(true){
  const attribute=/^\s+([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(rest);
  if(!attribute)break;
  if(attribute[1]===namespaceAttribute)namespace=attribute[2]??attribute[3];
  rest=rest.slice(attribute[0].length);
 }
 return {name,namespace};
}

function vttFragment(text,complete){
 const blocks=text.split(/\r\n?|\n/).join('\n').split(/\n{2,}/).filter(Boolean);
 for(const [i,block] of blocks.entries()){
  const lines=block.split('\n');
  const first=lines[0];
  if(webvttCue.test(first)||!first.includes('-->')&&webvttCue.test(lines[1]??''))return 'matched';
  if(/^NOTE(?:[\t ]|$)/.test(first)&&!block.includes('-->'))continue;
  if(/^(?:STYLE|REGION)[\t ]*$/.test(first)&&!block.includes('-->')&&lines.slice(1).some(line=>line.trim()))continue;
  if(!complete&&i===blocks.length-1)return 'unverified';
  return 'conflict';
 }
 return complete?'matched':'unverified';
}

function imageHeader(body,root){
 const head=body.subarray(0,12).toString('hex');
 const ascii=body.toString('latin1',0,16);
 if(head.startsWith('89504e470d0a1a0a')||head.startsWith('ffd8ff')||head.startsWith('00000100')||
    /^GIF8[79]a/.test(ascii)||/^RIFF....WEBP/s.test(ascii)||root==='svg')return true;
 if(body.length>=14&&ascii.startsWith('BM')&&body.readUInt32LE(10)>=14)return true;
 if(ascii.slice(4,8)!=='ftyp')return false;
 const end=Math.min(body.readUInt32BE(0),body.length);
 for(let offset=8;offset+4<=end;offset+=4){
  if(offset===12)continue; // Minor version, not a brand.
  if(/^(?:avif|avis|mif1|msf1|hei[cfmsx]|hev[cfmsx])$/.test(body.toString('latin1',offset,offset+4)))return true;
 }
 return false;
}

function containerEvidence(body){
 if(body.length>=8&&(/^(?:ftyp|styp|moof|moov|mdat|sidx)$/.test(body.toString('latin1',4,8))||
   body.readUInt32BE(0)===0x1a45dfa3||body.toString('latin1',0,3)==='ID3'))return 'container-header';
 if(body.length>=188&&body[0]===0x47&&(body.length<376||body[188]===0x47))return 'mpeg-ts-sync';
 return null;
}

// Read only complete box headers within the prefix. Never search for bare codec
// strings in payload data, which could belong to another track or arbitrary text.
function boxes(body,start=0,end=body.length,allowMediaPrefix=false){
 const entries=[];
 for(let at=start;at+8<=end&&entries.length<512;){
  let size=body.readUInt32BE(at),data=at+8;
  const type=body.toString('latin1',at+4,data);
  if(size===1){if(at+16>end)break;const extended=body.readBigUInt64BE(data);size=extended>BigInt(end-at)?end-at+1:Number(extended);data+=8;}
  if(allowMediaPrefix&&type==='mdat'&&data<end&&(size===0||size>end-at)){
   entries.push({type,data,end});break;
  }
  if(size<data-at||at+size>end)break;
  entries.push({type,data,end:at+size});at+=size;
 }
 return entries;
}

function subtitleBoxes(body){
 const top=boxes(body,0,body.length,true);
 const children=(parent,type,skip=0)=>parent&&boxes(body,parent.data+skip,parent.end).find(box=>box.type===type);
 const movie=top.find(box=>box.type==='moov');
 const tracks=[];
 if(movie)for(const track of boxes(body,movie.data,movie.end).filter(box=>box.type==='trak')){
  const header=children(track,'tkhd'),media=children(track,'mdia');
  const handler=children(media,'hdlr');
  if(!header||!handler||handler.data+12>handler.end||!['text','subt','sbtl'].includes(body.toString('latin1',handler.data+8,handler.data+12)))continue;
  const version=body[header.data];
  const idOffset=header.data+(version===1?20:12);
  if(version>1||idOffset+4>header.end)continue;
  const descriptions=children(children(children(media,'minf'),'stbl'),'stsd');
  if(!descriptions||descriptions.data+8>descriptions.end)continue;
  const entries=boxes(body,descriptions.data+8,descriptions.end);
  if(entries.length!==body.readUInt32BE(descriptions.data+4))continue;
  const formats=[...new Set(entries.map(box=>box.type))];
  const id=body.readUInt32BE(idOffset);
  if(id&&formats.length===1&&['wvtt','stpp'].includes(formats[0]))tracks.push({id,format:formats[0]});
 }
 const fragmentIds=[];
 for(const fragment of top.filter(box=>box.type==='moof'))for(const track of boxes(body,fragment.data,fragment.end).filter(box=>box.type==='traf')){
  const header=children(track,'tfhd');
  if(header&&header.data+8<=header.end)fragmentIds.push(body.readUInt32BE(header.data+4));
 }
 return {tracks,fragmentIds,hasPayload:top.some(box=>box.type==='mdat'&&box.end>box.data)};
}

export function classifyStreamingRole(body,asset,resource,{hasWebVttMap=false,subtitleTracks=[]}={}){
 const mime=String(asset.contentType??'').split(';',1)[0].trim().toLowerCase();
 const declaredMime=resource.mimeType?.toLowerCase()??'';
 const declaredType=resource.contentType?.toLowerCase();
 const imageRole=declaredType==='image'||declaredMime.startsWith('image/');
 const declaredTextCodecs=String(resource.codecs??'').split(',').map(codec=>codec.trim().toLowerCase().split('.')[0]).filter(codec=>['wvtt','stpp'].includes(codec));
 const subtitleRole=resource.trackType==='SUBTITLES'||declaredType==='text'||subtitleMimes.has(declaredMime)||declaredMime.startsWith('text/')||declaredTextCodecs.length>0;
 const avRole=['AUDIO','VIDEO','VARIANT','IFRAME'].includes(resource.trackType)||['audio','video'].includes(declaredType)||/^(?:audio|video)\//.test(declaredMime);
 const evidence=(state,proof,details)=>({state,proof,mime,...details});
 const unsupported=(proof,details)=>evidence('rejected',proof,{reason:'non-media-response',...details});
 const subtitlePayload=subtitleRole&&['media','partial-segment','initialization'].includes(resource.role);
 const acceptsMappedVtt=hasWebVttMap&&['media','partial-segment'].includes(resource.role)&&!avRole&&!imageRole;
 const expected=acceptsMappedVtt?'webvtt':declaredMime==='text/vtt'?'webvtt':declaredMime==='application/ttml+xml'?'ttml':declaredMime==='application/x-subrip'?'subrip':null;
 const roleUnverified=proof=>evidence('unverified',proof,subtitlePayload?{requiredRole:'subtitle'}:undefined);
 const subtitleMatch=(format,proof,extra)=>avRole||imageRole||(expected?format!==expected:declaredTextCodecs.length>0)
  ?unsupported('subtitle-format-conflict',{format,expectedFormat:expected}):evidence('recognized',proof,{format,...extra});
 if(!asset.bytes)return acceptsMappedVtt?evidence('recognized','webvtt-initialization-and-empty-segment',{format:'webvtt'}):
  evidence('rejected','empty-body',{reason:'empty-streaming-resource'});
 const complete=body.length===asset.bytes;
 const text=decodePrefix(body,'utf-8',complete);
 const startsFile=!(resource.range?.start>0);
 const head=xmlPrefix(body,text,complete);
 const root=xmlRoot(head);
 const manifestKind=/^#EXTM3U(?:\r?\n|$)/.test(text.trimStart())?'hls':root?.name==='MPD'?'dash':null;
 const mimeManifest=manifestMimes.get(mime);
 if(manifestKind||mimeManifest)return evidence('rejected',manifestKind?'manifest-body-header':'manifest-media-type',{
  reason:'manifest-used-as-media',manifestKind:manifestKind??mimeManifest
 });
 if(/^<(?:!doctype\s+html\b|html\b|head\b|body\b)/i.test(head)||
    /^[\[{]\s*(?:["}\]]|\d|true\b|false\b|null\b)/.test(head)||
    /^(?:text\/html|application\/(?:[\w.-]+\+)?json|application\/xhtml\+xml)$/.test(mime))
  return unsupported('document-signature-or-media-type');
 if(/^%PDF-/.test(head)||mime==='application/pdf')return unsupported('pdf-signature-or-media-type');

 // A range can begin at an initialization header or fragment boundary inside the parent file.
 const format=webvttHeader.test(text.trimStart())?'webvtt':root?.name==='tt'&&root.namespace==='http://www.w3.org/ns/ttml'?'ttml':null;
 if(format)return subtitleMatch(format,'subtitle-header');

 const image=imageHeader(body,root?.name);
 const container=containerEvidence(body);
 if(image||mime.startsWith('image/')&&!container){
  if(avRole||subtitleRole||!imageRole)return unsupported('image-for-other-media-role');
  return evidence(image?'recognized':'unverified',image?'image-header':'declared-image-media-type');
 }
 if(container){
  if(imageRole)return unsupported('container-for-image-role');
  if(!subtitlePayload&&!acceptsMappedVtt)return evidence('recognized',container);
  if(expected)return unsupported('container-for-standalone-subtitles',{expectedFormat:expected});
  const {tracks:observedTracks,fragmentIds,hasPayload}=subtitleBoxes(body);
  const formatMatches=track=>!declaredTextCodecs.length||declaredTextCodecs.includes(track.format);
  const tracks=observedTracks.filter(formatMatches);
  if(tracks.length&&(resource.role==='initialization'||hasPayload)&&(!fragmentIds.length||fragmentIds.every(id=>tracks.some(track=>track.id===id))))
   return evidence('recognized','iso-bmff-subtitle-track',{subtitleTracks:tracks});
  if(hasPayload&&fragmentIds.length&&fragmentIds.every(id=>subtitleTracks.some(track=>track.id===id&&formatMatches(track))))
   return evidence('recognized','iso-bmff-subtitle-initialization-and-track-id');
  return roleUnverified('container-does-not-establish-subtitle-track');
 }
 if(acceptsMappedVtt&&text){
  const result=vttFragment(text,complete);
  if(result==='matched')return evidence('recognized','webvtt-initialization-and-structure',{format:'webvtt'});
  if(result==='unverified')return roleUnverified('webvtt-prefix-limit');
  return unsupported('invalid-mapped-webvtt-structure');
 }
 if(subtitleCue.test(head))return subtitleMatch('subrip','subtitle-cue-header');
 if(!startsFile&&subtitleMimes.has(mime)&&!root)return avRole||imageRole?unsupported('subtitle-for-other-media-role'):
  roleUnverified('subtitle-range-without-header');
 if(/^(?:text\/|application\/(?:xml|[\w.-]+\+xml|x-subrip)$)/.test(mime)||/^<\?|^<!--|^<[A-Za-z_:][\w:.-]*[\s/>]/.test(head))
  return unsupported('text-or-xml-document');
 return roleUnverified(startsFile?'unknown-media-signature':'fragment-without-file-header');
}
