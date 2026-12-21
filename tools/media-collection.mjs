import {mkdir,writeFile,readFile,open,lstat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import {acquireAsset,assetURL,publicURL} from './asset-transfer.mjs';
import {collectMediaAssetsSchema124} from './media-contracts124.mjs';
import {dashSegmentListScopeKeys,hlsRenditionGroupKey,hlsRenditionNameKey,hlsRenditionTypes,isHlsTargetDurationGap,parseAssetManifest} from './media-manifests.mjs';
import {dataError066} from './data-boundary066.mjs';
import {projectRetryAfter} from './retry-after.mjs';
import {classifyStreamingRole} from './streaming-role-evidence.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const safeURL=v=>v.startsWith('data:')?'data:<embedded>':publicURL(v);
const resourceIdentity=(resource,asset)=>new URL(asset.internalFinalURL??resource.url).href;
const streamingDependency=role=>['media','partial-segment','initialization','index','bitstream-switching'].includes(role);
const manifestFingerprint=asset=>asset.sha256?asset.bytes+':'+asset.sha256:null;
async function readAssetBytes(file,position,length){
 const f=await open(file,'r');
 try{
  const data=Buffer.alloc(length);
  let at=0;
  while(at<length){
   const {bytesRead}=await f.read(data,at,length-at,position+at);
   if(!bytesRead)throw Error('Acquired resource changed before role check');
   at+=bytesRead;
  }
  return data;
 }finally{await f.close();}
}
function publicMetadata(value){if(Array.isArray(value))return value.map(publicMetadata);if(!value||typeof value!=='object')return value;return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,typeof v==='string'&&['url','URI','baseURL','source','finalResource'].includes(k)?(v.startsWith('http')||v.startsWith('data:')?safeURL(v):v.split('?')[0]):publicMetadata(v)]));}
function decodeEmbedded075(encoded,isBase64,remaining){
 if(isBase64){const maxEncoded=Math.ceil(remaining/3)*4,octets=decodeEmbedded075(encoded,false,maxEncoded),text=octets.toString('latin1');if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text))throw dataError066('invalid-base64',{phase:'transport'});const size=text.length/4*3-(text.endsWith('==')?2:text.endsWith('=')?1:0);if(size>remaining)throw dataError066('bytes-budget',{phase:'transport',limit:remaining,observed:size});const data=Buffer.from(text,'base64');if(data.toString('base64')!==text)throw dataError066('invalid-base64',{phase:'transport'});return data;}
 let size=0;for(let i=0;i<encoded.length;){if(encoded[i]==='%'){if(!/^[0-9a-fA-F]{2}$/.test(encoded.slice(i+1,i+3)))throw dataError066('invalid-percent-escape',{phase:'transport'});size++;i+=3;}else{const cp=encoded.codePointAt(i);if(cp>=0xd800&&cp<=0xdfff)throw dataError066('invalid-data-uri-character',{phase:'transport'});size+=Buffer.byteLength(String.fromCodePoint(cp),'utf8');i+=cp>0xffff?2:1;}if(size>remaining)throw dataError066('bytes-budget',{phase:'transport',limit:remaining,observed:size});}const out=Buffer.allocUnsafe(size);let at=0;for(let i=0;i<encoded.length;){if(encoded[i]==='%'){out[at++]=parseInt(encoded.slice(i+1,i+3),16);i+=3;}else{const cp=encoded.codePointAt(i),ch=String.fromCodePoint(cp);at+=out.write(ch,at,'utf8');i+=ch.length;}}return out;
}
const Ajv=createRequire(new URL('../runtime/package.json',import.meta.url))('ajv');
const collectionSchemaValidator=new Ajv({strict:false,ownProperties:true}).compile(collectMediaAssetsSchema124);
const bounded=(n,min,max,name)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Invalid '+name);};
function collectionOptions(options){
 if(!options||typeof options!=='object'||Array.isArray(options))throw Error('Media collection options must be an object');
 if(options.acknowledgeCost!==true)throw Error('Full asset/variant collection requires acknowledgeCost:true');
 // These hooks are available to in-process callers. The public JSON schema covers the request itself.
 const {download,signal,onProgress,...request}=options;
 if(!collectionSchemaValidator(request)){
  const violations=collectionSchemaValidator.errors.map(error=>({path:error.instancePath,
   property:error.params.additionalProperty??error.params.missingProperty,rule:error.keyword}));
  const selectionConflict=violations.some(({path,rule})=>path==='/selection'&&rule==='oneOf');
  throw Object.assign(Error('Invalid media collection options'+(selectionConflict?' (unsupported or contradictory media selection)':'')+': '+violations.map(({path,property,rule})=>
   [path||'/',property,rule].filter(Boolean).join(' ')).join(', ')),{code:'INVALID_REQUEST',validationErrors:violations});
 }
 if(!path.isAbsolute(request.directory))throw Error('Absolute fresh collection directory required');
 assetURL(request.url);
 if(download!==undefined&&typeof download!=='function'||onProgress!==undefined&&typeof onProgress!=='function'||
    signal!==undefined&&!(signal instanceof AbortSignal))throw Error('Invalid media collection hooks');
 return request;
}
const languageKey=tag=>tag?.replace(/[A-Z]/g,char=>char.toLowerCase());
function collectionFailure(error,fallback){
 const result={error:error.code||fallback},diagnostic=error.diagnostic;
 if(diagnostic?.kind==='data-boundary066'){
  result.diagnostic=diagnostic.reason==='manifest-inventory-budget'?{...diagnostic,field:'maxManifestEntries'}:diagnostic;
 }
 const retryAfter=projectRetryAfter(error.acquisition?.retryAfter??error.retryAfter);
 if(retryAfter)result.retryAfter=retryAfter;
 return result;
}
function languageDecision(languages,language,declaredVideo){
 if(languages===undefined)return {included:true,reason:'language-filter-not-requested'};
 if(language)return languages.has(languageKey(language))?{included:true,reason:'language-match'}:{included:false,reason:'language-filter'};
 return declaredVideo?{included:true,reason:'unlabeled-video'}:{included:false,reason:'language-unavailable'};
}
function declaredDashVideo({contentType,mimeType}){
 const content=contentType?.toLowerCase(),mime=mimeType?.toLowerCase().split('/',1)[0];
 return (content==='video'||mime==='video')&&(!content||content==='video')&&(!mime||mime==='video');
}
function hlsVariantKey(variant){
 // The resolved URL includes its query. Attribute order and a repeated raw URI
 // spelling do not affect the observed declaration identity.
 const {id,url,URI,...attributes}=variant;
 return JSON.stringify([url,Object.keys(attributes).sort().map(name=>[name,attributes[name]])]);
}
function selectHlsVariants(source,offered,selection,pins,manifest,gaps){
 if(selection.mode==='all')return {variants:offered,incomplete:false,omitted:[]};
 const byKey=new Map();
 for(const offer of offered){
  const key=hlsVariantKey(offer),matching=byKey.get(key);
  if(matching)matching.push(offer);
  else byKey.set(key,[offer]);
 }
 let matches=[],incomplete=false;
 if(!pins.has(source)){
  const ids=new Set(selection.variantIds),available=new Set(offered.map(v=>v.id));
  matches=offered.filter(v=>ids.has(v.id)).map(v=>({id:v.id,offer:v}));
  pins.set(source,matches.map(({id,offer})=>{
   const key=hlsVariantKey(offer);
   return {id,key,initiallyAmbiguous:byKey.get(key).length>1};
  }));
  for(const id of ids)if(!available.has(id)){
   gaps.push({kind:'selected-variant-not-found',id,manifest});
  }
 }else{
  for(const {id,key,initiallyAmbiguous} of pins.get(source)){
   const matching=byKey.get(key)??[];
   if(!initiallyAmbiguous&&matching.length===1)matches.push({id,offer:matching[0]});
   else{
    incomplete=true;
    gaps.push({kind:matching.length?'selected-hls-variant-identity-ambiguous':'selected-hls-variant-identity-unavailable',
     manifest,id,...(matching.length?{observedIds:matching.map(v=>v.id)}:{}),
     ...(initiallyAmbiguous?{reason:'first-observation-was-ambiguous'}:{})});
   }
  }
 }
 const used=new Set(matches.map(({offer})=>offer));
 return {
  variants:matches.map(({id,offer})=>({...offer,id,observedId:offer.id})),
  omitted:offered.filter(v=>!used.has(v)).map(v=>({id:v.id,observedId:v.id,reason:'variant-filter'})),
  incomplete
 };
}
function hlsRenditionBinding(r){
 const source=r.url??(r.URI===undefined?null:r.URI);
 return JSON.stringify([languageKey(r.LANGUAGE),source,r['INSTREAM-ID']]);
}
function pinHlsRenditions(renditions,decisions,dependencies,source,pins,manifest,gaps){
 const offers=new Map();
 for(const [index,r] of renditions.entries()){
  const key=hlsRenditionNameKey(r),matches=offers.get(key);
  if(matches)matches.push(index);
  else offers.set(key,[index]);
 }
 const first=pins.get(source);
 if(!first){
  const initial=new Map();
  for(const [index,r] of renditions.entries())if(decisions[index].included){
   const key=hlsRenditionNameKey(r);
   initial.set(key,{type:r.TYPE,groupId:r['GROUP-ID'],name:r.NAME,language:r.LANGUAGE,
    binding:hlsRenditionBinding(r),initiallyAmbiguous:!r.NAME||offers.get(key).length!==1});
  }
  pins.set(source,initial);
  return false;
 }
 const accepted=new Set(),blocked=new Map();
 let incomplete=false;
 for(const [key,{binding,initiallyAmbiguous,...identity}] of first){
  if(!dependencies.has(hlsRenditionGroupKey(identity.type,identity.groupId)))continue;
  const matches=offers.get(key)??[];
  const [index]=matches;
  const ambiguous=initiallyAmbiguous||matches.length>1;
  if(!ambiguous&&index!==undefined&&decisions[index].included&&hlsRenditionBinding(renditions[index])===binding){
   accepted.add(index);
   continue;
  }
  incomplete=true;
  const kind=ambiguous?'selected-hls-rendition-identity-ambiguous':'selected-hls-rendition-identity-unavailable';
  blocked.set(key,kind);
  gaps.push({kind,manifest,...identity,observedIndices:matches,
   ...(initiallyAmbiguous?{reason:'first-observation-was-ambiguous'}:{})});
 }
 for(const [index,r] of renditions.entries())if(decisions[index].included&&!accepted.has(index)){
  const key=hlsRenditionNameKey(r);
  const kind=blocked.get(key)??'unbound-hls-rendition';
  decisions[index]={included:false,reason:kind};
  if(!blocked.has(key)){
   incomplete=true;
   gaps.push({kind,manifest,type:r.TYPE,groupId:r['GROUP-ID'],name:r.NAME,language:r.LANGUAGE,observedIndex:index});
  }
 }
 return incomplete;
}
function hlsRenditions(variants,renditions,selection,gaps,{source,pins,manifest}){
 const dependencies=new Map();
 const offeredGroups=new Set(renditions.map(r=>hlsRenditionGroupKey(r.TYPE,r['GROUP-ID'])));
 const nameCounts=new Map();
 for(const rendition of renditions){
  const name=hlsRenditionNameKey(rendition);
  nameCounts.set(name,(nameCounts.get(name)??0)+1);
 }
 for(const variant of variants)for(const type of hlsRenditionTypes){
  const groupId=variant[type];if(groupId===undefined||type==='CLOSED-CAPTIONS'&&variant.closedCaptionsNone)continue;
  const key=hlsRenditionGroupKey(type,groupId);if(!dependencies.has(key))dependencies.set(key,[]);dependencies.get(key).push(variant.id);
  if(!offeredGroups.has(key))gaps.push({kind:'rendition-group-not-found',variantId:variant.id,type,groupId});
 }
 const eligible=renditions.filter(r=>selection.mode==='all'&&(r.TYPE!=='CLOSED-CAPTIONS'||!variants.some(v=>v.closedCaptionsNone))||
  dependencies.has(hlsRenditionGroupKey(r.TYPE,r['GROUP-ID'])));
 if(selection.languages){
  const advertised=new Set(eligible.map(r=>languageKey(r.LANGUAGE)));
  for(const language of selection.languages)if(!advertised.has(languageKey(language)))gaps.push({kind:'requested-language-not-advertised',language,scope:'selected-variant-dependencies'});
 }
 const eligibleSet=new Set(eligible),languages=selection.languages===undefined?undefined:new Set(selection.languages.map(languageKey)),selected=[],groups=new Map();
 const decisions=renditions.map(r=>{
  if(!eligibleSet.has(r))return {included:false,reason:'outside-selected-variant-dependencies'};
  if(nameCounts.get(hlsRenditionNameKey(r))>1)return {included:false,reason:'ambiguous-hls-rendition-name'};
  return languageDecision(languages,r.LANGUAGE,r.TYPE==='VIDEO');
 });
 const pinnedIncomplete=selection.mode==='selected'&&pinHlsRenditions(renditions,decisions,dependencies,source,pins,manifest,gaps);
 const incomplete=pinnedIncomplete||decisions.some(d=>d.reason==='ambiguous-hls-rendition-name');
 for(const [index,r] of renditions.entries()){
  const key=hlsRenditionGroupKey(r.TYPE,r['GROUP-ID']);if(!groups.has(key))groups.set(key,{type:r.TYPE,groupId:r['GROUP-ID'],referencedByVariants:dependencies.get(key)||[],selected:[],omitted:[]});
  const group=groups.get(key),entry={index,name:r.NAME??null,language:r.LANGUAGE??null,url:r.url??null,inBand:!r.url};
  const decision=decisions[index];
  if(decision.included){
   selected.push(r);
   group.selected.push({...entry,selectionReason:decision.reason});
  }else group.omitted.push({...entry,reason:decision.reason});
 }
 for(const [key,ids] of dependencies)if(!groups.has(key)){const [type,groupId]=JSON.parse(key);groups.set(key,{type,groupId,referencedByVariants:ids,selected:[],omitted:[],reason:'group-not-advertised'});}
 return {selected,incomplete,groups:[...groups.values()].map(g=>({...g,state:g.selected.length?'selected':'omitted',reason:g.reason||(g.selected.length?(g.selected.every(r=>r.selectionReason==='unlabeled-video')?'unlabeled-video':'matching-renditions'):g.omitted[0]?.reason||'empty-group')}))};
}

const hlsItemIdentity=resource=>JSON.stringify([resource.role,resource.sequence??null,resource.part??null]);
const hlsDeclaration=r=>JSON.stringify([r.url,r.range,r.duration,r.discontinuity,r.initialization,r.keyContextSha256,r.gap]);
const dashItemIdentity=(r,track)=>JSON.stringify([track.key,r.role,r.number??r.start??r.segmentIndex??null]);
const dashDeclaration=r=>JSON.stringify([r.url,r.range,r.start,r.duration,r.indexRange]);
const hasDashId=id=>typeof id==='string'&&id.trim()!=='';
function dashTrackObservations(manifest,selected,ordinal){
 const occurrences=new Map(),duplicates=new Set(),initializations=new Map();
 const bind=(key,occurrence)=>{
  if(occurrences.has(key)&&occurrences.get(key)!==occurrence)duplicates.add(key);
  else occurrences.set(key,occurrence);
 };
 const adaptationIdentity=(period,id)=>JSON.stringify(['adaptation',period,id]);
 const representationIdentity=(period,id)=>JSON.stringify(['representation',period,id]);
 const periodIdentity=id=>JSON.stringify(['period',id]);
 for(const p of manifest.periods)if(hasDashId(p.id))bind(periodIdentity(p.id),p.periodIndex);
 for(const r of manifest.representations){
  const [,adaptationId,representationId]=r.declaredTrackIds;
  if(hasDashId(adaptationId))bind(adaptationIdentity(r.periodIndex,adaptationId),r.adaptationIndex);
  if(hasDashId(representationId))bind(representationIdentity(r.periodIndex,representationId),r.representationKey);
 }
 for(const r of manifest.resources)if(['initialization','bitstream-switching'].includes(r.role)){
  const dependencies=initializations.get(r.representationKey)??new Set();
  dependencies.add(JSON.stringify([r.role,r.url,r.range??null]));
  initializations.set(r.representationKey,dependencies);
 }
 return new Map(selected.map(r=>{
  const [periodId,adaptationId,representationId]=r.declaredTrackIds;
  const unambiguousPeriod=hasDashId(periodId)&&!duplicates.has(periodIdentity(periodId));
  const duplicateId=[periodIdentity(periodId),adaptationIdentity(r.periodIndex,adaptationId),
   representationIdentity(r.periodIndex,representationId)].some(key=>duplicates.has(key));
  const missingId=r.declaredTrackIds.some(id=>!hasDashId(id));
  const positions=[r.periodIndex,r.adaptationIndex,r.representationIndex];
  const parts=r.declaredTrackIds.map((id,index)=>hasDashId(id)?['declared',id]:['position',positions[index]]);
  const key=JSON.stringify(duplicateId?['ambiguous',ordinal,r.representationKey]:parts);
  const declaration={periodStart:r.periodStartIdentity,timeline:r.sampleTimeline??null,codecs:r.codecs,
   contentType:r.contentType,mimeType:r.mimeType,language:r.language,bandwidth:r.bandwidth,
   initialization:[...(initializations.get(r.representationKey)??[])].sort()};
  return [r.representationKey,{key,periodId:unambiguousPeriod?periodId:null,
   identity:duplicateId?'duplicate-id':missingId?'missing-id':'declared-ids',declaration,
   fingerprint:sha(JSON.stringify(declaration))}];
 }));
}
function streamingSnapshot(manifest,finalURL,selected,ordinal){
 const hls=manifest.kind==='hls-media';
 const items=new Map(),tracks=new Map();
 const dashObservations=hls?null:dashTrackObservations(manifest,selected,ordinal);
 for(const resource of manifest.resources){
  if(resource.periodIntersection===null)continue;
  const dashTrack=dashObservations?.get(resource.representationKey);
  if(hls?resource.sequence!==undefined:dashTrack.identity!=='duplicate-id'){
   const identity=hls?hlsItemIdentity(resource):dashItemIdentity(resource,dashTrack);
   items.set(identity,hls?hlsDeclaration(resource):dashDeclaration(resource));
  }
  if(!hls&&dashTrack.identity!=='duplicate-id'&&resource.role==='media'&&Number.isFinite(resource.start)&&Number.isFinite(resource.duration)){
   const key=dashTrack.key,track=tracks.get(key)??{start:Infinity,end:-Infinity};
   track.start=Math.min(track.start,resource.start);
   track.end=Math.max(track.end,resource.start+resource.duration);
   tracks.set(key,track);
  }
 }
 return {kind:manifest.kind,revision:manifest.revision,finalURL,sequence:manifest.sequence,playlistType:manifest.playlistType,
  targetDuration:manifest.targetDuration,partTarget:manifest.partTarget,epoch:0,items,tracks,dashObservations,
  dashByTrack:dashObservations?new Map([...dashObservations.values()].map(x=>[x.key,x])):null,
  dashPeriodStarts:dashObservations?new Map([...dashObservations.values()].filter(x=>x.periodId!==null)
   .map(x=>[x.periodId,x.declaration.periodStart])):null,
  firstSequence:manifest.resources.find(r=>r.role==='media')?.sequence,
  lastSequence:manifest.resources.findLast(r=>r.role==='media')?.sequence};
}
function compareStreamingSnapshots(previous,current,report){
 if(!previous)return true;
 const change=(kind,details)=>{
  report(kind,details);
  current.epoch=current.kind==='dash'?previous.epoch+1:current.epoch+1;
 };
 current.epoch=previous.epoch;
 const declaredMigration=current.kind==='dash'&&previous.kind==='dash'&&previous.updateLocations?.includes(current.finalURL)&&
  previous.revision.id!==null&&previous.revision.id===current.revision.id;
 if(previous.kind!==current.kind||previous.finalURL!==current.finalURL&&!declaredMigration){
  change('streaming-manifest-source-changed');
  return false;
 }
 if(current.kind==='hls-media'){
  if(current.sequence<previous.sequence){
   change('hls-media-sequence-rewound',{previous:previous.sequence,observed:current.sequence});
   return false;
  }
  if(previous.lastSequence!==undefined&&current.firstSequence>previous.lastSequence+1)
   report('hls-unobserved-sequences',{first:previous.lastSequence+1,last:current.firstSequence-1});
  if(previous.targetDuration!==current.targetDuration)report('hls-target-duration-changed',{previous:previous.targetDuration,observed:current.targetDuration});
  if(previous.partTarget!==current.partTarget)report('hls-part-target-changed',{previous:previous.partTarget,observed:current.partTarget});
  if(previous.playlistType!==current.playlistType)change('hls-playlist-type-changed');
  if(previous.playlistType==='EVENT'&&current.sequence>previous.sequence)change('hls-event-removed-prefix');
  if(previous.playlistType==='VOD'&&current.items.size!==previous.items.size)change('hls-vod-mutated');
 }else{
  const before=previous.revision,now=current.revision;
  if(before.id!==now.id||before.availabilityStartTime!==now.availabilityStartTime&&before.availabilityStartTime&&now.availabilityStartTime)
   change('dash-presentation-identity-changed');
  const older=Date.parse(before.publishTime),newer=Date.parse(now.publishTime);
  if(Number.isFinite(newer)&&newer<older){
   change('dash-publish-time-rewound',{previous:before.publishTime,observed:now.publishTime});
   return false;
  }
  const changedAtSamePublish=Number.isFinite(newer)&&newer===older&&
   (current.items.size!==previous.items.size||[...current.items].some(([id,entry])=>previous.items.get(id)!==entry)||
    current.dashByTrack.size!==previous.dashByTrack.size||[...current.dashByTrack].some(([key,track])=>
     track.identity!=='duplicate-id'&&track.fingerprint!==previous.dashByTrack.get(key)?.fingerprint));
  if(changedAtSamePublish)change('dash-conflicting-publish-time',{publishTime:now.publishTime});
  const changedFields=new Set();
  let changedTracks=0,unverifiedTracks=0;
  for(const [key,track] of current.dashByTrack){
   const prior=previous.dashByTrack.get(key);
   if(!prior||prior.fingerprint===track.fingerprint)continue;
   changedTracks++;
   if(track.identity!=='declared-ids')unverifiedTracks++;
   for(const field of Object.keys(track.declaration))if(JSON.stringify(track.declaration[field])!==JSON.stringify(prior.declaration[field]))
    changedFields.add(field);
  }
  if(changedTracks)change('dash-track-declaration-changed',{tracks:changedTracks,unverifiedTracks,fields:[...changedFields].sort()});
  const changedPeriods=[...current.dashPeriodStarts].filter(([id,start])=>
   previous.dashPeriodStarts.has(id)&&previous.dashPeriodStarts.get(id)!==start).length;
  if(changedPeriods&&!changedFields.has('periodStart'))change('dash-period-start-changed',{periods:changedPeriods});
  for(const [track,span] of current.tracks){
   const prior=previous.tracks.get(track);
   if(prior&&span.start>prior.end+1e-6)report('dash-unobserved-interval',{start:prior.end,end:span.start});
  }
 }
 let conflicts=0;
 for(const [identity,declaration] of current.items)
  if(previous.items.has(identity)&&previous.items.get(identity)!==declaration)conflicts++;
 if(conflicts)change(current.kind==='hls-media'?'hls-conflicting-overlap':'dash-conflicting-overlap',{items:conflicts});
 return true;
}
function nominalDashAvailability(revision,resource){
 const schedule=resource.availability;
 if(!schedule||resource.role!=='media')return undefined;
 const observed=Date.now(),start=Date.parse(revision.availabilityStartTime);
 const nominal={clock:'collector-wall-clock-unverified',observedAt:new Date(observed).toISOString(),state:'unverified'};
 if(schedule.state!=='declared'||!Number.isFinite(start)||!Number.isFinite(resource.start)||!Number.isFinite(resource.duration))
  return {...nominal,reason:schedule.state==='declared'?'segment-or-epoch-timing-missing':schedule.state};
 const end=start+(resource.start+resource.duration)*1000;
 const notBefore=end-schedule.offset*1000;
 const expires=revision.timeShiftBufferDepth===null?null:end+revision.timeShiftBufferDepth*1000;
 const utc=value=>Number.isFinite(value)&&Math.abs(value)<=8640000000000000?new Date(value).toISOString():null;
 const notBeforeUTC=utc(notBefore),expiresUTC=utc(expires);
 if(!notBeforeUTC||expires!==null&&!expiresUTC)return {...nominal,reason:'availability-time-out-of-bounds'};
 return {...nominal,notBeforeUTC,expiresUTC,declaredComplete:schedule.complete,
  state:observed<notBefore?'future':expires!==null&&observed>expires?'expired':'within-declared-window'};
}
export async function readManifestFile(file,{maxBytes=2097152,format}={}){
 const f=await open(file,'r');
 try{
  const stat=await f.stat();
  if(!stat.isFile())throw Error('Manifest regular file required');
  const head=Buffer.alloc(20);
  const {bytesRead}=await f.read(head,0,20,0);
  if(bytesRead>=4&&head.readUInt32LE(0)===0x46546c67){
   if(bytesRead!==20||head.readUInt32LE(4)!==2||head.readUInt32LE(8)!==stat.size||head.readUInt32LE(16)!==0x4e4f534a)throw Error('Invalid GLB2 header/JSON chunk');
   const length=head.readUInt32LE(12);
   if(!length||length%4||length>maxBytes||length+20>stat.size)throw Error('Invalid GLB metadata size or budget exceeded');
   const data=Buffer.alloc(length),r=await f.read(data,0,length,20);
   if(r.bytesRead!==length)throw Error('GLB metadata incomplete');
   const chunkHeader=Buffer.alloc(8);
   let offset=length+20,chunks=1,embeddedBinaryRetained=false;
   while(offset<stat.size){
    if(++chunks>4096||(await f.read(chunkHeader,0,8,offset)).bytesRead!==8)throw Error('Invalid GLB chunk table');
    const bytes=chunkHeader.readUInt32LE(0),type=chunkHeader.readUInt32LE(4);
    if(bytes%4||offset+8+bytes>stat.size||type===0x4e4f534a)throw Error('Invalid GLB chunk boundary');
    if(type===0x004e4942){if(embeddedBinaryRetained||chunks!==2)throw Error('Invalid GLB binary chunk placement');embeddedBinaryRetained=true;}
    offset+=8+bytes;
   }
   const after=await f.stat();
   if(after.size!==stat.size||after.mtimeMs!==stat.mtimeMs||after.ctimeMs!==stat.ctimeMs)throw Error('GLB changed during metadata read');
   return {text:new TextDecoder('utf-8',{fatal:true}).decode(data).replace(/ +$/,''),format:'gltf',container:{type:'GLB2',bytes:stat.size,embeddedBinaryRetained,coverage:'Header and chunk boundaries only; binary content not validated'}};
  }
  if(stat.size>maxBytes)throw Error('Manifest exceeds metadata budget');
  const data=Buffer.alloc(stat.size+1),r=await f.read(data,0,data.length,0);
  if(r.bytesRead!==stat.size)throw Error('Manifest changed or incomplete');
  const preserveBom=format==='hls'||format===undefined&&data.subarray(0,10).toString('hex')==='efbbbf234558544d3355';
  return {text:new TextDecoder('utf-8',{fatal:true,ignoreBOM:preserveBom}).decode(data.subarray(0,r.bytesRead)),format};
 }finally{await f.close();}
}
export async function collectMediaAssets(options={}){
 const {url,directory,format,transport,selection={mode:'all'},maxFiles=500,maxManifestEntries=10000,maxBytes=536870912,
  maxDepth=6,timeoutMs=30000,liveCaptureMs=0,pollMs=1000,allowedOrigins,headers={},originHeaders={},shareHeaders=false,
  includeOutsidePeriod=false}=collectionOptions(options);
 const {download=acquireAsset,signal,onProgress}=options;
 if(transport==='browser'&&download===acquireAsset)throw Error('Browser media collection requires a claimed browser target');
 const byOccurrence=selection.representationKeys!==undefined;
 await mkdir(directory,{recursive:false,mode:0o700});
 const ledger=[],manifests=[],gaps=[],resolvedSelection=[],memo=new Map(),active=new Set(),hlsPins=new Map(),hlsRenditionPins=new Map();
 const streamingHistory=new Map(),manifestIdentityHistory=new Map(),terminalChildren=new Map();
 const pendingFailures=new Map(),pendingParts=new Map(),recoveryHistory=[];
 let bytes=0,index=0,selectionResolved=false,references=0,referenceLimit=false,networkAttempts=0,refreshPass=false;
 let terminalObservation=null;
 const refresh={attempted:0,rootObservations:0,stopReason:null,nextOpportunity:null};
 const maxReferences=maxFiles+maxManifestEntries,started=Date.now(),clockStart=performance.now();
 const origins=allowedOrigins||[new URL(url).origin],sourceOrigin=new URL(url).origin;
 const deadline=clockStart+timeoutMs,liveDeadline=clockStart+liveCaptureMs;
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal?.aborted)controller.abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,timeoutMs);
 const headersForOrigin=origin=>({...((origin===sourceOrigin||shareHeaders)?headers:{}),...(originHeaders[origin]||{})});
 const interruption=()=>signal?.aborted?'cancelled':controller.signal.aborted||performance.now()>=deadline?'deadline':
  refreshPass&&performance.now()>=liveDeadline?'live-window-ended':null;
 const manifestHashes=new Map(),latestManifests=new Map(),originCooldowns=new Map();
 function recordRetryAfter(e){
  const retry=projectRetryAfter(e.acquisition?.retryAfter??e.retryAfter);
  if(!retry?.origin||!['valid','above-budget'].includes(retry.state))return;
  const notBefore=retry.delayMs===undefined?Infinity:performance.now()+Math.max(0,Date.parse(retry.notBeforeUTC)-Date.now());
  if(notBefore>(originCooldowns.get(retry.origin)?.notBefore??0))
   originCooldowns.set(retry.origin,{notBefore,retry});
 }
 function checkCooldown(origin){
  const cooldown=originCooldowns.get(origin);
  if(cooldown&&performance.now()<cooldown.notBefore)
   throw Object.assign(Error('Transfer deferred by Retry-After'),{code:'RETRY_AFTER_DEFERRED',retryAfter:cooldown.retry});
 }
 const manifestRequestKey=(source,child)=>JSON.stringify([source,child?.type??null,child?.groupId??null,child?.name??null]);
 const resourceKey=(resource,context)=>sha(JSON.stringify([resource.url,resource.range||null,context]));
 function settle(map,key,observedManifest){
  const events=map.get(key);
  if(!events)return;
  for(const event of events){event.resolvedAtManifest=observedManifest;recoveryHistory.push(event);}
  map.delete(key);
 }
 function recordPending(map,key,event){
  const events=map.get(key)??[];
  events.push(event);
  map.set(key,events);
 }
 async function streamingEvidence(resource,asset,key,{reused=false,hasWebVttMap=false,subtitleTracks}={}){
  const identity=resourceIdentity(resource,asset),snapshot=latestManifests.get(identity);
  const knownKind=manifestHashes.get(manifestFingerprint(asset));
  let kind=knownKind,proof=knownKind?(snapshot?.sha256===asset.sha256?'same-final-resource-and-digest':'manifest-digest-match'):null;
  if(!kind&&resource.range&&snapshot&&resource.range.end<snapshot.bytes&&asset.sha256){
   const {start,end}=resource.range;
   const slice=await readAssetBytes(snapshot.output,start,end-start+1);
   if(sha(slice)===asset.sha256){kind=snapshot.kind;proof='same-final-resource-and-range-digest';}
  }
  const evidence=kind?{state:'rejected',reason:'manifest-used-as-media',proof,manifestKind:kind}:
   classifyStreamingRole(await readAssetBytes(asset.output,0,Math.min(asset.bytes,8192)),asset,resource,{hasWebVttMap,subtitleTracks});
  if(evidence.state==='unverified'&&evidence.requiredRole==='subtitle')
   gaps.push({kind:'subtitle-role-unverified',resource:{...resource,url:safeURL(resource.url)},proof:evidence.proof});
  if(evidence.state!=='rejected')return evidence;
  const {reason,state,...details}=evidence;
  const safeResource={...resource,url:safeURL(resource.url)};
  gaps.push({kind:reason,resource:safeResource,...details,finalResource:safeURL(identity)});
  ledger.push({resource:safeResource,state:'rejected',reason,key,bytes:asset.bytes,
   sha256:asset.sha256,roleEvidence:evidence,...(!reused?{retainedFile:asset.output}:{})});
  return evidence;
 }
 function stopBeforeSelectedItem(manifest,scope,count){
  const stopped=interruption();
  // A refresh admitted before the live horizon may still reconcile its
  // already retained resources. It cannot start another transfer.
  const kind=(stopped==='live-window-ended'&&scope==='resources'?null:stopped)??(referenceLimit?'reference-budget':null);
  if(!kind)return false;
  gaps.push({kind,manifest,scope,unprocessed:count});
  return true;
 }
 async function acquire(resource,{manifest=false,fresh=false,context=null,verifyRole=false,hasWebVttMap=false,subtitleTracks}={}){
  const stopped=interruption();
  if(stopped&&stopped!=='live-window-ended')throw Error('Collection deadline or cancellation');
  if(references>=maxReferences){referenceLimit=true;throw dataError066('collection-reference-budget',{phase:'transport',limit:maxReferences});}
  references++;
  const key=resourceKey(resource,context);
  const priorManifest=verifyRole&&!resource.range?latestManifests.get(resourceIdentity(resource,{})):null;
  if(priorManifest&&(await streamingEvidence(resource,priorManifest,key,{reused:true,hasWebVttMap,subtitleTracks})).state==='rejected')return null;
  if(!fresh&&memo.has(key)){
   const reused=memo.get(key),expect=resource.expected||{};
   const roleEvidence=verifyRole?await streamingEvidence(resource,reused,key,{reused:true,hasWebVttMap,subtitleTracks}):undefined;
   if(roleEvidence?.state==='rejected')return null;
   if(expect.bytes!==undefined&&expect.bytes!==reused.bytes||expect.sha256!==undefined&&expect.sha256.toLowerCase()!==reused.sha256?.toLowerCase()||expect.mimeType!==undefined&&expect.mimeType.toLowerCase()!==String(reused.contentType||'').split(';')[0].trim().toLowerCase())throw Error('Reused resource expectation mismatch or unavailable');
   ledger.push({resource:{...resource,url:safeURL(resource.url)},state:'reused',output:reused.output,bytes:reused.bytes,key,roleEvidence,freshness:context?'same manifest sequence context; source immutability unverified':'source immutability unverified'});
   return {...reused,roleEvidence};
  }
  if(stopped==='live-window-ended'||interruption()==='live-window-ended')
   throw Object.assign(Error('Live capture window ended before request'),{code:'LIVE_WINDOW_ENDED'});
  if(!resource.url.startsWith('data:'))checkCooldown(new URL(resource.url).origin);
  if(index>=maxFiles)throw dataError066('collection-files-budget',{phase:'transport',limit:maxFiles,field:'maxFiles'});
  if(bytes>=maxBytes)throw dataError066('collection-bytes-budget',{phase:'transport',limit:maxBytes,field:'maxBytes'});if(interruption())throw Error('Collection deadline or cancellation');const output=path.join(directory,`${String(index++).padStart(6,'0')}-${manifest?'manifest':'asset'}.bin`);let result;
  if(resource.url.startsWith('data:')){const comma=resource.url.indexOf(',');if(comma<0)throw Error('Invalid embedded dataURI');const metadata=resource.url.slice(5,comma),encoded=resource.url.slice(comma+1),remaining=maxBytes-bytes,isBase64=/;base64$/i.test(metadata);if(encoded.length>(isBase64?Math.ceil(remaining/3)*12:remaining*3))throw dataError066('bytes-budget',{phase:'transport',limit:maxBytes});const embedded=decodeEmbedded075(encoded,isBase64,remaining);if(resource.range&&resource.range.end>=embedded.length)throw Error('Embedded media range exceeds the decoded resource');const data=resource.range?embedded.subarray(resource.range.start,resource.range.end+1):embedded;const digest=sha(data),contentType=metadata.split(';',1)[0]||'text/plain';if(resource.expected?.bytes!==undefined&&data.length!==resource.expected.bytes||resource.expected?.sha256&&digest!==resource.expected.sha256.toLowerCase()||resource.expected?.mimeType&&contentType.toLowerCase()!==resource.expected.mimeType.toLowerCase())throw Error('Embedded resource expectation mismatch');await writeFile(output,data,{flag:'wx',mode:0o600});result={output,bytes:data.length,sha256:digest,contentType,state:'complete',representation:resource.range?'selected decoded embedded byte range':'decoded-embedded-dataURI'};
  }else try{
   const remaining=Math.floor(deadline-performance.now());
   if(remaining<=0||interruption())throw Error('Collection deadline');
   networkAttempts++;
   result=await download({url:resource.url,output,range:resource.range,expected:resource.expected||{},
    headers:headersForOrigin(new URL(resource.url).origin),headersForOrigin,allowedOrigins:origins,maxBytes:maxBytes-bytes,
    timeoutMs:Math.max(100,remaining),acknowledgeRequest:true,signal:controller.signal,requestGuard:origin=>{
     if(interruption())throw Error('Collection deadline or cancellation');
     checkCooldown(origin);
    }});
  }catch(e){recordRetryAfter(e);let retained=0;try{const st=await lstat(output+'.part');if(st.isFile())retained=st.size;}catch{}bytes+=retained;if(retained)ledger.push({resource:{...resource,url:safeURL(resource.url)},state:'partial',output:output+'.part',bytes:retained,key});throw e;}
  bytes+=result.bytes;
  const roleEvidence=verifyRole?await streamingEvidence(resource,result,key,{hasWebVttMap,subtitleTracks}):undefined;
  const rejected=roleEvidence?.state==='rejected';
  if(!rejected)memo.set(key,result);
  if(!rejected)ledger.push({resource:{...resource,url:safeURL(resource.url)},state:'acquired',output:result.output,bytes:result.bytes,sha256:result.sha256,representation:result.representation,key,roleEvidence});
  if(onProgress)await onProgress({files:index,bytes});
  return rejected?null:{...result,roleEvidence};
 }
 async function visit(source,depth,fmt,fresh=false,child=null){
  if(depth>maxDepth)throw Error('Manifest dependency depth reached');
  if(active.has(source))throw Error('Manifest dependency cycle');
  const identity=manifestRequestKey(depth===0?url:source,child);
  if(fresh&&terminalChildren.has(identity))return terminalChildren.get(identity);
  active.add(source);
  try{
   const asset=await acquire({url:source,role:'manifest'},{manifest:true,fresh}),
    raw=await readManifestFile(asset.output,{format:fmt}),finalURL=resourceIdentity({url:source},asset),
    m=parseAssetManifest(raw.text,finalURL,{format:raw.format,maxEntries:maxManifestEntries,isolateInvalidDashRepresentations:true});
   const ordinal=manifests.length;
   manifests.push({source:safeURL(source),finalResource:safeURL(finalURL),snapshotAt:new Date().toISOString(),sha256:asset.sha256,
    manifestSha256:m.manifestSha256,kind:m.kind,revision:m.revision,locations:m.locations,targetDuration:m.targetDuration,
    version:m.version,effectiveVersion:m.effectiveVersion,minimumVersion:m.minimumVersion,
    playlistType:m.playlistType,container:raw.container||null,coverage:m.coverage,
    ...(m.programTimeline?{programTimeline:m.programTimeline}:{}),representations:m.representations||m.variants||[],
    periods:m.periods,offeredRenditions:m.renditions?.map(x=>({...x,url:x.url?safeURL(x.url):null}))});
   if(depth===0){
    refresh.rootObservations++;
    // Parsing the final playlist and acquiring its last resource are
    // separate events. Preserve the observation across a transport timeout.
    if(m.kind==='hls-media'&&m.coverage.terminal===true){
     terminalObservation={kind:m.kind,observation:refresh.rootObservations,
      withinCaptureWindow:liveCaptureMs>0?performance.now()<liveDeadline:null};
    }
   }
   const earlier=manifestIdentityHistory.get(identity);
   if(earlier&&earlier.kind!==m.kind||
    earlier?.kind==='hls-master'&&earlier.finalURL!==finalURL){
    const kind=earlier.kind==='hls-master'&&hlsPins.has(source)&&earlier.kind!==m.kind?'selected-hls-master-kind-changed':'streaming-manifest-source-changed';
    gaps.push({kind,manifest:ordinal,priorKind:earlier.kind,observedKind:m.kind});
    return {...m,coverage:{...m.coverage,terminal:true}};
   }
   if(child&&(m.kind!=='hls-media'||Boolean(m.iframeOnly)!==(child.type==='IFRAME'))){
    for(const gap of m.coverage.gaps||[])gaps.push({manifest:ordinal,...gap});
    gaps.push({kind:'hls-child-manifest-role-mismatch',manifest:ordinal,expectedRole:child.type,observedKind:m.kind,iframeOnly:m.iframeOnly});
    return {...m,coverage:{...m.coverage,terminal:true}};
   }
   manifestIdentityHistory.set(identity,{kind:m.kind,finalURL});
   if(m.kind==='dash'||m.kind.startsWith('hls-')){
    if(asset.sha256)manifestHashes.set(manifestFingerprint(asset),m.kind);
    latestManifests.set(resourceIdentity({url:source},asset),{kind:m.kind,sha256:asset.sha256,bytes:asset.bytes,output:asset.output});
   }
   const previous=streamingHistory.get(identity),streaming=m.kind==='hls-media'||m.kind==='dash';
   let snapshot=null;
   const observeSnapshot=(resources,selected=[])=>{
    snapshot=streamingSnapshot({...m,resources},finalURL,selected,ordinal);
    if(m.kind==='dash')snapshot.updateLocations=m.locations.filter(location=>location.url).map(location=>location.url);
    const continuity=compareStreamingSnapshots(previous,snapshot,(kind,details)=>gaps.push({kind,manifest:ordinal,...details}));
    manifests[ordinal].epoch=snapshot.epoch;
    if(m.kind==='dash'){
     const uncertain=[...snapshot.dashObservations.entries()].filter(([,track])=>track.identity!=='declared-ids');
     manifests[ordinal].continuity={state:uncertain.length?'identity-unverified':'explicit-track-identifiers',
      unverifiedTracks:uncertain.map(([representationKey,track])=>({representationKey,reason:track.identity}))};
    }
    if(!continuity){
     if(previous?.finalURL===finalURL&&previous.kind===m.kind)return {...m,coverage:{...m.coverage,terminal:false}};
     if(child)return {...m,coverage:{...m.coverage,terminal:true}};
    }
    streamingHistory.set(identity,snapshot);
    return null;
   };
   if(m.kind==='hls-media'){
    const stopped=observeSnapshot(m.resources);
    if(stopped)return stopped;
   }
   if(m.kind!=='dash')settle(pendingFailures,identity,ordinal);
   if(m.kind!=='dash')for(const gap of m.coverage.gaps||[]){
    const entry={manifest:ordinal,...gap};
    if(gap.kind==='partial-segment-only')recordPending(pendingParts,JSON.stringify([identity,snapshot?.epoch,gap.sequence]),entry);
    else gaps.push(entry);
   }
   if(byOccurrence&&(m.kind!=='dash'||m.dynamic)){
    selectionResolved=true;
    const reason='representation-keys-require-static-dash';
    gaps.push({kind:reason,manifest:ordinal,observedKind:m.kind});
    resolvedSelection.push({manifest:ordinal,kind:m.kind,state:'unsupported-selection',reason});
    return m;
   }
   if(m.kind!=='hls-master'&&hlsPins.has(source)){
    const reason='selected-hls-master-kind-changed';
    gaps.push({kind:reason,manifest:ordinal,observedKind:m.kind});
    resolvedSelection.push({manifest:ordinal,kind:m.kind,state:'invalid-manifest',reason});
    return m;
   }
   if(m.kind==='hls-mixed'){
    resolvedSelection.push({manifest:ordinal,kind:m.kind,state:'invalid-manifest',reason:'mixed-hls-playlist'});
    return m;
   }
   const languageSelection=depth===0&&m.kind==='hls-media'&&selection.languages!==undefined?
    {state:'language-unverified',reason:'no-language-metadata'}:null;
   if(languageSelection)gaps.push({kind:languageSelection.state,manifest:ordinal,scope:'direct-hls-media-playlist',reason:languageSelection.reason});
   if(depth===0&&selection.mode==='selected'&&!['hls-master','dash'].includes(m.kind)){
    if(languageSelection)resolvedSelection.push({manifest:ordinal,kind:m.kind,state:'unavailable-variant-selection',languageSelection});
    return m;
   }
   if(byOccurrence&&m.manifestSha256!==selection.manifestSha256.toLowerCase()){
    selectionResolved=true;
    const reason='dash-manifest-selection-revision-mismatch';
    gaps.push({kind:reason,manifest:ordinal,observedManifestSha256:m.manifestSha256});
    resolvedSelection.push({manifest:ordinal,kind:m.kind,state:'obsolete-selection',reason});
    return m;
   }
   if(m.kind==='hls-master'){
    selectionResolved=true;
    const {variants,incomplete,omitted}=selectHlsVariants(source,m.variants,selection,hlsPins,ordinal,gaps);
    let allTerminal=!incomplete,children=0;
    if(selection.mode==='all'&&!variants.length)gaps.push({kind:'selected-variant-not-found',manifest:ordinal});
    const renditionSelection=hlsRenditions(variants,m.renditions||[],selection,gaps,{source,pins:hlsRenditionPins,manifest:ordinal});
    if(renditionSelection.incomplete)allTerminal=false;
    resolvedSelection.push({manifest:ordinal,kind:m.kind,variants:variants.map(v=>({id:v.id,url:v.url,
     ...(selection.mode==='selected'?{observedId:v.observedId}:{})})),omittedVariants:omitted,renditionGroups:renditionSelection.groups});
    let firstTarget;
    for(const [i,v] of variants.entries()){
     if(stopBeforeSelectedItem(ordinal,'variants',variants.length-i)){allTerminal=false;break;}
     const expected={type:v.type==='iframe'?'IFRAME':v.RESOLUTION?'VIDEO':'VARIANT'};
     try{
      children++;
      const observed=await visit(v.url,depth+1,'hls',fresh,expected);
      if(!observed.coverage.terminal)allTerminal=false;
      if(expected.type!=='IFRAME'&&observed.kind==='hls-media'&&!observed.iframeOnly&&observed.targetDuration!==null){
       if(firstTarget!==undefined&&firstTarget!==observed.targetDuration)
        gaps.push({kind:'hls-variant-target-duration-conflict',manifest:ordinal,variantId:v.id,expected:firstTarget,observed:observed.targetDuration});
       firstTarget??=observed.targetDuration;
      }
     }catch(e){allTerminal=false;recordPending(pendingFailures,manifestRequestKey(v.url,expected),
      {kind:'manifest-unavailable',url:safeURL(v.url),...collectionFailure(e,'MANIFEST_UNAVAILABLE')});}
    }
    const renditions=renditionSelection.selected;
    for(const [i,r] of renditions.entries()){
     if(stopBeforeSelectedItem(ordinal,'renditions',renditions.length-i)){allTerminal=false;break;}
     if(!r.url){if(r.TYPE==='SUBTITLES')gaps.push({kind:'rendition-uri-missing',type:r.TYPE,groupId:r['GROUP-ID'],language:r.LANGUAGE});continue;}
     const expected={type:r.TYPE,groupId:r['GROUP-ID'],name:r.NAME};
     try{children++;if(!(await visit(r.url,depth+1,'hls',fresh,expected)).coverage.terminal)allTerminal=false;}
     catch(e){allTerminal=false;recordPending(pendingFailures,manifestRequestKey(r.url,expected),
      {kind:'rendition-unavailable',type:r.TYPE,groupId:r['GROUP-ID'],language:r.LANGUAGE,...collectionFailure(e,'RENDITION_UNAVAILABLE')});}
    }
    m.coverage.terminal=children>0&&allTerminal;m.coverage.terminalBasis='All selected child manifests observed as terminal';
   }else{let resources=m.resources;
    if(m.kind==='dash'){
     selectionResolved=true;
     const chosenIds=selection.mode==='selected'&&!byOccurrence?new Set(selection.variantIds):null;
     const chosenKeys=byOccurrence?new Set(selection.representationKeys):null;
     const conflictingKeys=new Set();
     if(chosenIds){
      const offered=new Set(m.representations.map(rep=>rep.representation));
      for(const id of chosenIds)if(!offered.has(id))gaps.push({kind:'selected-representation-not-found',id,manifest:ordinal});
      for(const gap of m.coverage.gaps){
       if(gap.kind==='ambiguous-dash-representation-id'&&chosenIds.has(gap.id))
        for(const key of gap.representationKeys)conflictingKeys.add(key);
      }
     }
     if(chosenKeys){
      const offered=new Set(m.representations.map(rep=>rep.representationKey));
      for(const key of chosenKeys)if(!offered.has(key))
       gaps.push({kind:'selected-representation-key-not-found',representationKey:key,manifest:ordinal});
     }
     const candidates=m.representations.filter(rep=>
      (!chosenIds||chosenIds.has(rep.representation)&&!conflictingKeys.has(rep.representationKey))&&
      (!chosenKeys||chosenKeys.has(rep.representationKey)));
     if(selection.languages){
      const advertised=new Set(candidates.map(r=>languageKey(r.language)));
      for(const language of selection.languages)if(!advertised.has(languageKey(language)))gaps.push({kind:'requested-language-not-advertised',language,scope:'selected-representations',manifest:ordinal});
     }
     const languages=selection.languages===undefined?undefined:new Set(selection.languages.map(languageKey));
     const decisions=new Map(candidates.map(r=>[r.representationKey,languageDecision(languages,r.language,declaredDashVideo(r))]));
     const selected=candidates.filter(r=>decisions.get(r.representationKey).included).map(r=>({...r,selectionReason:decisions.get(r.representationKey).reason}));
     const keys=new Set(selected.map(r=>r.representationKey));
     const hasLinkedList=m.coverage.gaps.some(gap=>gap.segmentListScopeKey!==undefined);
     const knownListScopes=hasLinkedList?new Set(m.representations.flatMap(dashSegmentListScopeKeys)):null;
     const selectedListScopes=hasLinkedList?new Set(selected.flatMap(r=>r.segmentListDependencyScopeKeys??[])):null;
     for(const gap of m.coverage.gaps||[]){
      if(gap.kind==='ambiguous-dash-representation-id'&&(chosenKeys||chosenIds&&!chosenIds.has(gap.id)))continue;
      if(gap.representationKey!==undefined){
       if(!keys.has(gap.representationKey))continue;
      }
      const listScope=gap.segmentListScopeKey;
      if(listScope!==undefined&&knownListScopes.has(listScope)&&!selectedListScopes.has(listScope))continue;
      gaps.push({manifest:ordinal,...gap});
     }
     resources=['static','dynamic'].includes(m.type)?resources.filter(x=>keys.has(x.representationKey)):[];
     const stopped=observeSnapshot(resources,selected);
     if(stopped)return stopped;
     settle(pendingFailures,identity,ordinal);
     let state=selected.length?'resolved':candidates.length?'empty-intersection':'empty-selection';
     let reason=selected.length?null:candidates.length?'representation-language-intersection-empty':'no-matching-representations';
     if(conflictingKeys.size){
      state=selected.length?'partially-resolved':'ambiguous-selection';
      reason='ambiguous-dash-representation-id';
     }
     resolvedSelection.push({manifest:ordinal,kind:m.kind,state,reason,representations:selected,
      omittedRepresentations:m.representations.filter(rep=>!keys.has(rep.representationKey)).map(rep=>({...rep,
       reason:conflictingKeys.has(rep.representationKey)?'ambiguous-dash-representation-id':decisions.get(rep.representationKey)?.reason??'variant-filter'})),
      identityMeaning:'variantIds select unambiguous IDs independently per period. representationKeys select exact occurrences in the observed static DASH manifest.'});
    }else{
     resolvedSelection.push({manifest:ordinal,kind:m.kind,resources:resources.length,state:resources.length?'resolved':'empty-selection',reason:resources.length?null:'manifest-lists-no-resources',
      ...(languageSelection?{languageSelection}:{})});
    }

    const subtitleInitializations=new Map();
    const mapKey=entry=>JSON.stringify([entry.url,entry.range??null,entry.keyContextSha256??null]);
    for(const [i,resource] of resources.entries()){
     if(stopBeforeSelectedItem(ordinal,'resources',resources.length-i))break;
     if(m.kind==='dash'&&resource.periodIntersection===null&&!includeOutsidePeriod)continue;
     if(resource.gap||!resource.url){gaps.push({kind:'declared-gap-or-unsupported-resource',resource:{...resource,url:resource.url?safeURL(resource.url):null}});continue;}
     const dashTrack=snapshot?.dashObservations?.get(resource.representationKey);
     const context=dashTrack?[identity,snapshot.epoch,dashItemIdentity(resource,dashTrack),dashDeclaration(resource),dashTrack.fingerprint,
      ['media','index'].includes(resource.role)&&!Number.isFinite(resource.start)&&resource.number===undefined?m.manifestSha256:null]:
      snapshot?[identity,finalURL,snapshot.epoch,hlsItemIdentity(resource),hlsDeclaration(resource),null]:null;
     const key=resourceKey(resource,context);
     try{
      const nominalAvailability=m.kind==='dash'?nominalDashAvailability(m.revision,resource):undefined;
      const initialization=m.kind==='dash'?subtitleInitializations.get(resource.representationKey):
       resource.initialization&&subtitleInitializations.get(mapKey(resource.initialization));
      const trackType=child?.type??(m.iframeOnly?'IFRAME':undefined);
      const asset=await acquire({...resource,trackType,nominalAvailability,manifest:ordinal,epoch:snapshot?.epoch},{context,
       hasWebVttMap:initialization?.format==='webvtt',subtitleTracks:initialization?.subtitleTracks,
       verifyRole:streaming&&streamingDependency(resource.role)});
      if(asset){
       if(resource.role==='initialization'&&asset.roleEvidence?.state==='recognized')
        subtitleInitializations.set(m.kind==='dash'?resource.representationKey:mapKey(resource),asset.roleEvidence);
       settle(pendingFailures,key,ordinal);
       if(m.kind==='hls-media'&&resource.role==='media')settle(pendingParts,JSON.stringify([identity,snapshot.epoch,resource.sequence]),ordinal);
      }
      if(asset&&m.kind==='dash'&&resource.indexRange&&!resource.range&&asset.bytes<=resource.indexRange.end)
       gaps.push({kind:'dash-inline-index-outside-acquired-media',manifest:ordinal,resource:{...resource,url:safeURL(resource.url)},acquiredBytes:asset.bytes});
     }
     catch(e){recordPending(pendingFailures,key,{kind:e.code==='LIVE_WINDOW_ENDED'?'live-window-ended':'resource-unavailable',
      resource:{...resource,manifest:ordinal,url:safeURL(resource.url)},...collectionFailure(e,'RESOURCE_UNAVAILABLE')});}
    }
    if(child&&m.kind==='hls-media'&&m.playlistType==='VOD'&&m.coverage.completeInventory&&source===finalURL&&
       resources.every(resource=>!resource.gap&&memo.has(resourceKey(resource,[identity,finalURL,snapshot.epoch,hlsItemIdentity(resource),hlsDeclaration(resource),null]))))
     terminalChildren.set(identity,m);
   }return m;
  }finally{active.delete(source);}}
 let root;
 try{
  root=await visit(url,0,format);
  let refreshSource=url;
  while(!byOccurrence&&!referenceLimit&&liveCaptureMs>0&&!root.coverage.terminal&&['dash','hls-master','hls-media'].includes(root.kind)&&index<maxFiles){
   const kind=interruption();
   if(kind){if(kind!=='live-window-ended'&&!gaps.some(x=>x.kind===kind))gaps.push({kind,scope:'live-window'});break;}
   const location=root.kind==='dash'&&root.locations.find(entry=>entry.url&&origins.includes(new URL(entry.url).origin));
   if(location)refreshSource=location.url;
   else if(root.kind==='dash'&&root.locations.some(entry=>entry.url)&&!gaps.some(gap=>gap.kind==='dash-update-location-origin-not-allowed'))
    gaps.push({kind:'dash-update-location-origin-not-allowed'});
   const cooldown=originCooldowns.get(new URL(refreshSource).origin);
   const delay=Math.max(pollMs,(root.revision?.minimumUpdatePeriod??0)*1000,
    cooldown?cooldown.notBefore-performance.now():0);
   const remaining=Math.min(liveDeadline,deadline)-performance.now();
   if(delay>=remaining){
    refresh.stopReason='next-refresh-outside-budget';
    refresh.nextOpportunity={afterMs:Number.isFinite(delay)?Math.ceil(delay):null,remainingMs:Math.max(0,Math.floor(remaining)),
     originCooldown:!!cooldown&&cooldown.notBefore>performance.now()};
    break;
   }
   await sleep(delay,undefined,{signal:controller.signal});
   refreshPass=true;
   const ended=interruption();
   if(ended){if(ended!=='live-window-ended')gaps.push({kind:ended,scope:'live-window'});break;}
   refresh.attempted++;
   try{root=await visit(refreshSource,0,format,true);}
   catch(e){
    if(e.diagnostic||interruption())throw e;
    recordPending(pendingFailures,manifestRequestKey(url,null),
     {kind:'manifest-refresh-unavailable',url:safeURL(refreshSource),...collectionFailure(e,'MANIFEST_UNAVAILABLE')});
   }
  }
 }catch(e){refresh.stopReason=interruption()??'collection-error';gaps.push({kind:refresh.stopReason,...collectionFailure(e,'COLLECTION_ERROR')});}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 refresh.stopReason??=interruption()??(byOccurrence?'pinned-occurrence':liveCaptureMs===0?'refresh-not-requested':
  root?.coverage.terminal?'terminal-manifest':!['dash','hls-master','hls-media'].includes(root?.kind)?'not-refreshable':
  referenceLimit?'reference-limit':index>=maxFiles?'file-limit':'live-window-ended');
 for(const events of [...pendingFailures.values(),...pendingParts.values()])gaps.push(...events);
 if(controller.signal.aborted&&!gaps.some(x=>x.kind==='cancelled'||x.kind==='deadline'))gaps.push({kind:signal?.aborted?'cancelled':'deadline'});
 if(selection.mode==='selected'&&!selectionResolved)gaps.push({kind:'selected-variant-inventory-unavailable'});
 const nonTerminal=manifests.filter(x=>x.kind!=='hls-master'&&!x.coverage.terminal).length>0,unresolved=gaps.filter(x=>!['encrypted-content','dynamic-availability-window'].includes(x.kind));
 const acquired=ledger.flatMap((x,i)=>['acquired','reused'].includes(x.state)&&x.resource.role!=='manifest'?[{ledgerIndex:i,state:x.state,...x.resource}]:[]);
 const mediaResources=new Set(acquired.filter(x=>['media','partial-segment'].includes(x.role)).map(x=>ledger[x.ledgerIndex].key)).size;
 const noResources=manifests.some(x=>['dash','hls-master','hls-media','hls-mixed'].includes(x.kind))?mediaResources===0:acquired.length===0,emptyIntersection=resolvedSelection.some(x=>x.state==='empty-intersection');
 const acquisitionGaps=unresolved.filter(x=>!['language-unverified','insufficient-hls-version'].includes(x.kind)&&!isHlsTargetDurationGap(x));
 const incompleteAcquisition=acquisitionGaps.length>0;
 const incompleteTransfer=acquisitionGaps.some(x=>x.kind!=='subtitle-role-unverified');
 const ambiguousSelection=resolvedSelection.some(x=>x.state==='ambiguous-selection');
 const acquisitionState=noResources?'no-media-acquired':incompleteAcquisition?'partial':'listed-resources-acquired',acquisitionReason=noResources?(ambiguousSelection?'ambiguous-dash-representation-id':emptyIntersection?'empty-intersection':resolvedSelection.some(x=>x.state==='empty-selection')?'manifest-lists-no-selected-resources':'no-selected-media-resource-transfer-succeeded'):null;
 const languageSelection=resolvedSelection.find(entry=>entry.languageSelection)?.languageSelection;
 const selectionReceipt={requested:selection,resolved:resolvedSelection,acquired:{resources:acquired,mediaResources,nonManifestResources:acquired.length},state:noResources&&emptyIntersection?'empty-intersection':languageSelection?.state??acquisitionState,reason:languageSelection?.reason??acquisitionReason,...(languageSelection?{languageSelection}:{}),playableProgram:'unverified'};
 const result=publicMetadata({kind:'media-asset-collection',state:unresolved.length?'partial':noResources?'no-media-acquired':nonTerminal?'window-captured':'complete-listed-selection',directory,selection,selectionReceipt,coverage:{refresh,...(terminalObservation?{terminalObservation}:{}),selection:selectionReceipt.state,media:{state:acquisitionState,reason:acquisitionReason,mediaResources,nonManifestResources:acquired.length},playableProgram:'unverified'},files:ledger.filter(x=>x.state==='acquired').length,attemptedFiles:index,bytes,budgets:{maxFiles,maxManifestEntries,maxBytes,maxReferences,references,referenceLimit,networkAttempts,manifestObservations:manifests.length},startedAt:new Date(started).toISOString(),endedAt:new Date().toISOString(),manifests,ledger,gaps,recoveryHistory,checks:{transfer:noResources?'no-media-acquired':incompleteTransfer?'incomplete':'all-listed-acquired',reuseFreshness:ledger.some(x=>x.state==='reused'&&!x.resource.url.startsWith('data:'))?'unverified for reused network resources':'no reused network resources',selection:selectionReceipt.state,playableProgram:'unverified',decode:'not-checked',publisherIntent:'not-established'},meaning:'The receipt separates requested filters, resolved identities/groups and acquired resource ledger entries. Empty selections can be valid; no-media-acquired never establishes media completeness. Reused network resource freshness is unverified. Listed selection completeness is not proof of a playable program, undisclosed source, publisher intent, encryption keys, all historical live content or decoder validity.'});await writeFile(path.join(directory,'collection.json'),JSON.stringify(result,null,2),{flag:'wx',mode:0o600});return result;
}
export async function inspectAssetManifestFile({file,url,includeSensitiveURLs=false,acknowledgeSensitive=false,...options}={}){
 if(typeof includeSensitiveURLs!=='boolean'||includeSensitiveURLs&&acknowledgeSensitive!==true)throw Error('Sensitive URL output requires explicit acknowledgement');
 if(typeof file!=='string'||!path.isAbsolute(file))throw Error('Absolute local manifest path required');
 bounded(options.maxBytes??2097152,1,2097152,'maxBytes');
 const raw=await readManifestFile(file,options),result=parseAssetManifest(raw.text,url,{...options,format:raw.format});
 return includeSensitiveURLs?result:publicMetadata(result);
}
export const mediaCollectionMethods={async collectMediaAssets(tabId,options={}){
 collectionOptions(options);
 this.warn('HIGH BANDWIDTH / LOCAL STORAGE: collects selected manifests, variants and dependencies; limits and gaps remain explicit.');
 const transport=options.transport??'browser';
 return collectMediaAssets({...options,download:o=>this.downloadMediaAsset(tabId,{...o,transport,acknowledgeBrowserTrust:options.acknowledgeBrowserTrust})});
}};
