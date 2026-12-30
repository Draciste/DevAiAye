import {recordBundleError} from './bundle-receipt.mjs';
import {parseImageManifest} from './source-adapters.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,lstat,open,mkdtemp,rename,link,unlink,rmdir,opendir} from 'node:fs/promises';
import path from 'node:path';
import {equalJSONSnapshots086,jsonSnapshot086} from './json-equality086.mjs';
import {sliceUTF16} from './utf16-slice.mjs';
import {loadSharp} from './sharp-runtime.mjs';

const BUNDLE_MANIFEST_LIMIT=2*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const safeInt=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const bad=m=>{throw Error(m)};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const keys=(o,allowed)=>{if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)))bad('Invalid options');};
const boundedJSON=o=>{const b=Buffer.from(JSON.stringify(o));if(b.length>2*1024*1024)bad('Input exceeds 2 MiB');return JSON.parse(b)};
const number=n=>typeof n==='number'&&Number.isFinite(n);
function url(s){const u=new URL(s);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash)bad('HTTP(S) URL without credentials or fragment required');return u}
function abs(s){if(typeof s!=='string'||!path.isAbsolute(s))bad('Absolute local path required');return s}
function ints(o,names){return names.every(k=>safeInt(o?.[k],0,1000000000))}
export function normalizeSpatialTask({geometry,viewport,orientation,times}={}){
 let g=null,v=null,o=null,t=null;if(geometry!==undefined){keys(geometry,['type','coordinates','crs','axisOrder']);const {type,coordinates:c,crs,axisOrder}=geometry;if(!['point','bbox'].includes(type)||!['EPSG:4326','EPSG:3857'].includes(crs)||!['xy','yx'].includes(axisOrder)||!Array.isArray(c)||c.length!==(type==='point'?2:4)||c.some(x=>!number(x)))bad('Unsupported geometry, CRS or axis order');const p=axisOrder==='xy'?c.slice():type==='point'?[c[1],c[0]]:[c[1],c[0],c[3],c[2]];if(crs==='EPSG:4326'){for(let i=0;i<p.length;i+=2)if(p[i]<-180||p[i]>180||p[i+1]<-90||p[i+1]>90)bad('Longitude/latitude out of range')}else if(p.some(x=>Math.abs(x)>20037508.34278925))bad('Web Mercator coordinate out of range');if(type==='bbox'&&(p[1]>p[3]||(crs!=='EPSG:4326'&&p[0]>p[2])))bad('Invalid bounding box');g={type,crs,axisOrder:'xy',coordinates:p,wrapsAntimeridian:type==='bbox'&&crs==='EPSG:4326'&&p[0]>p[2],projection:'none; axis reorder only'};}
 if(viewport!==undefined){keys(viewport,['cssWidth','cssHeight','dpr','pointCss']);if(!number(viewport.cssWidth)||!number(viewport.cssHeight)||viewport.cssWidth<=0||viewport.cssHeight<=0||!number(viewport.dpr)||viewport.dpr<=0||viewport.dpr>16)bad('Invalid CSS viewport or DPR');let devicePoint=null;if(viewport.pointCss!==undefined){const p=viewport.pointCss;if(!Array.isArray(p)||p.length!==2||p.some(x=>!number(x))||p[0]<0||p[1]<0||p[0]>viewport.cssWidth||p[1]>viewport.cssHeight)bad('Invalid viewport CSS point');devicePoint=p.map(x=>x*viewport.dpr);if(devicePoint.some(x=>!Number.isFinite(x)||Math.abs(x)>Number.MAX_SAFE_INTEGER))throw Object.assign(RangeError('viewport.pointCss multiplied by viewport.dpr exceeds the safe coordinate range'),{code:'SPATIAL_POINT_RANGE',dispatch:'not-attempted',effectUnknown:false})}v={...viewport,devicePoint,devicePixels:'computed CSS point × caller-supplied DPR, not a measured canvas backing transform',transform:'no frame offset or CSS transform applied'};}
 if(orientation!==undefined){keys(orientation,['heading','pitch']);if(orientation.heading!==undefined&&(!number(orientation.heading)||orientation.heading< -360||orientation.heading>360)||orientation.pitch!==undefined&&(!number(orientation.pitch)||orientation.pitch< -90||orientation.pitch>90))bad('Invalid orientation');o={...orientation,units:'degrees',convention:'caller-supplied; no engine convention inferred'};}
 if(times!==undefined){keys(times,['requestedPeriod','imageryAcquiredAt','mosaicRange','modelAge','sceneSimulationTime']);t=boundedJSON(times);}
 return {geometry:g,viewport:v,orientation:o,times:t,limits:'No projection, georeferencing, pixel rendering, model discovery or time equivalence inferred.'};
}
export const expansionMedia062Methods={async spatialTask(tabId,{operation,options,geometry,viewport,orientation,times}={}){const normalized=normalizeSpatialTask({geometry,viewport,orientation,times});const m={'observe-dom':'map053State','act-dom':'map053Action','observe-model':'richAppSnapshot','act-model':'richAppAction','maplibre-fit-bounds':'richAppAction'}[operation];if(!m||!options||typeof options!=='object'||Array.isArray(options)||typeof this[m]!=='function')bad('Unsupported spatial operation or unavailable provider');let routed=options;if(operation==='maplibre-fit-bounds'){const g=normalized.geometry;if(!g||g.type!=='bbox'||g.crs!=='EPSG:4326'||g.wrapsAntimeridian||own(options,'method')||own(options,'args'))bad('MapLibre fitBounds requires explicit non-wrapping EPSG:4326 bbox and guarded model options');const [west,south,east,north]=g.coordinates;routed={...options,method:'fitBounds',args:[[[west,south],[east,north]],{duration:0}]};}const observed=await this[m](tabId,routed);return {kind:'spatial-task062',operation,normalizedRequest:normalized,adapter:m,observation:observed,pixelProof:'not-established',meaning:'Caller-declared metadata is not observed model state. Action and postcondition semantics remain those of the selected adapter; canvas change is not semantic proof.'};},
 async acquirePlannedAsset(tabId,{plan,directory,acknowledgeRequest,maxBytes=67108864,transport='browser',reuseDirectory,continueOnMissing=false}={}){if(acknowledgeRequest!==true||!safeInt(maxBytes,1,1073741824)||!['browser','node'].includes(transport)||typeof continueOnMissing!=='boolean')bad('Explicit request acknowledgement and bounded budget required');abs(directory);const p=validatePlan(plan,{forAcquisition:true});
 const prior=reuseDirectory===undefined?null:await loadAcquisition(abs(reuseDirectory),p);
 const retained=new Map();let bytes=0,failed=false;
 if(prior)for(const tile of p.tiles){
  const entry=prior.tiles[tile.index];
  if(entry.state==='acquired'){
   validateAcquiredTile(p,tile,entry);bytes+=entry.bytes;
   if(bytes>maxBytes)bad('Retained tiles exceed the new byte budget');
  }else if(entry.state==='failed'&&![404,410].includes(entry.failure?.httpStatus)){
   bad('Reconcile the previous transfer failure before continuing in a new directory');
  }
 }
 await mkdir(directory,{recursive:false,mode:0o700});
 if(prior)for(const tile of p.tiles){
  const entry=prior.tiles[tile.index];if(entry.state!=='acquired')continue;
  const content=await readRegular(path.join(reuseDirectory,entry.file),16777216);
  if(content.length!==entry.bytes||sha(content)!==entry.sha256)bad('Retained tile hash or size differs from the original receipt');
  await writeFile(path.join(directory,entry.file),content,{flag:'wx',mode:0o600});
  retained.set(tile.index,{...entry,reused:true});
 }
 const tiles=[],warningSeen=new Set(),warnings={emitted:0,duplicatesSuppressed:0},original=this;const warn=(message)=>{let key=null;try{const encoded=JSON.stringify(message);if(typeof encoded==='string')key=sha(encoded)}catch{}if(key!==null&&warningSeen.has(key)){warnings.duplicatesSuppressed++;return}if(key!==null)warningSeen.add(key);warnings.emitted++;if(typeof original.warn==='function')original.warn(message)};
 const proxy=new Proxy(original,{get(target,name){if(name==='warn')return warn;const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(target):value;}});
 for(const tile of p.tiles){if(retained.has(tile.index)){tiles.push(retained.get(tile.index));continue}if(failed){tiles.push({index:tile.index,state:'not-requested',reason:'prior-transfer-failed-reconcile'});continue}const remaining=maxBytes-bytes;if(remaining<=0){tiles.push({index:tile.index,state:'not-requested',reason:'byte-budget'});continue;}const tileBudget=Math.min(remaining,16777216);const output=path.join(directory,`${tile.index}.${p.extension}`);try{const r=await this.downloadMediaAsset.call(proxy,tabId,{url:tile.url,output,transport,allowedOrigins:[new URL(tile.url).origin],maxBytes:tileBudget,acknowledgeRequest:true});if(!safeInt(r.bytes,1,tileBudget)||!/^[a-f0-9]{64}$/.test(r.sha256))throw Error('Missing transfer receipt');bytes+=r.bytes;tiles.push({index:tile.index,state:'acquired',bytes:r.bytes,sha256:r.sha256,file:path.basename(output),capturedAt:new Date().toISOString()});}catch(e){if(safeInt(e.partial?.bytes,0,tileBudget))bytes+=e.partial.bytes;const failure=classifyAssetFailure(e,output);failed=!(continueOnMissing&&[404,410].includes(failure.httpStatus)&&!failure.partialArtifact&&!e.partial?.bytes);tiles.push({index:tile.index,state:'failed',reason:failure.code??'transfer-failed',failure,partialBytes:safeInt(e.partial?.bytes,0,tileBudget)?e.partial.bytes:null,effect:['partial-or-no-transfer','file-acquired-receipt-unavailable'].includes(e.effect)?e.effect:'unknown'});}}const receipt={kind:'asset-acquisition062',planHash:p.planHash,tiles,bytes,warnings,reusedTiles:retained.size,complete:tiles.every(x=>x.state==='acquired'),capturedAt:new Date().toISOString(),scope:'Only explicitly planned tile URLs; no automatic retry or inferred rights.'};await writeFile(path.join(directory,'acquisition062.json'),JSON.stringify(receipt,null,2),{flag:'wx',mode:0o600});return receipt;}};
function classifyAssetFailure(e,output){const code=typeof e?.code==='string'?e.code:'';const status=/^HTTP_STATUS_([1-5][0-9]{2})$/.exec(code);const known=['ASSET_EXPECTATION_MISMATCH','RANGE_NOT_HONORED','EEXIST'].includes(code);const failure={category:status?'http-status':known?'known-transfer-error':'unclassified',code:status||known?code:null,...(status?{httpStatus:Number(status[1]),evidence:'transport-error-code'}:{})};if(e?.partial&&typeof e.partial.output==='string'&&path.resolve(e.partial.output)===path.resolve(output+'.part'))failure.partialArtifact=path.basename(output)+'.part';if(e?.partial&&typeof e.partial.metadata==='string'&&path.resolve(e.partial.metadata)===path.resolve(output+'.part.json'))failure.partialMetadata=path.basename(output)+'.part.json';return failure;}
function canonicalInput(input){keys(input,['manifestText','manifestURL','format','region','level','maxTiles','maxPixels','tileFormat','zoomifyRounding','imageryAcquiredAt','layer','tileMetadata']);return boundedJSON(input)}
// Version 2 seals parsed JSON by sorted object members; arrays retain their order.
function planSeal(plan){
 return sha(plan.version===1?JSON.stringify(plan):JSON.stringify(plan,(_key,value)=>
  value!==null&&typeof value==='object'&&!Array.isArray(value)
   ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value));
}
export function planAssetAcquisition(input){return buildAssetPlan(input);}
function zoomifyTilesBefore(levels,level){
 return levels.slice(0,level).reduce((total,l)=>total+l.columns*l.rows,0);
}
function sameZoomifySelection(ceilLevels,floorLevels,requestedLevel){
 if(ceilLevels.length!==floorLevels.length)return false;
 const level=requestedLevel??ceilLevels.length-1;
 if(!safeInt(level,0,ceilLevels.length-1))return false;
 const ceil=ceilLevels[level],floor=floorLevels[level];
 return ceil.width===floor.width&&ceil.height===floor.height&&zoomifyTilesBefore(ceilLevels,level)===zoomifyTilesBefore(floorLevels,level);
}
function buildAssetPlan(input,version,{historical=false}={}){const req=canonicalInput(input),{manifestText,manifestURL,format}=req;const u=url(manifestURL);if(u.search)bad('Manifest URL query must be absent; signed/query URLs unsupported');const parsed=parseImageManifest(manifestText,{url:u.href,format,zoomifyRounding:req.zoomifyRounding});
 const zoomify=parsed.format==='zoomify';
 version??=zoomify?3:2;
 if(req.zoomifyRounding!==undefined&&(!zoomify||version!==3))bad('zoomifyRounding requires a Zoomify plan');
 if(version===3&&!zoomify)bad('Version 3 is for Zoomify plans');
 if(!['iiif','dzi','zoomify'].includes(parsed.format)||!safeInt(parsed.width,1,100000000)||!safeInt(parsed.height,1,100000000))bad('Supported image-service dimensions required');const maxTiles=req.maxTiles??256,maxPixels=req.maxPixels??16000000;if(!safeInt(maxTiles,1,1000)||!safeInt(maxPixels,1,16000000))bad('Invalid tile/pixel budget');let tw,th,level,scale=1,extension,base,overlap=0,prior=0,width=parsed.width,height=parsed.height,service,iiifTileProfile=null,zoomifyPlanBasis=null;
 if(parsed.format==='dzi'){tw=th=parsed.tileSize;level=req.level??parsed.maxLevel;if(!safeInt(level,0,parsed.maxLevel))bad('Invalid DZI level');scale=2**(parsed.maxLevel-level);width=Math.ceil(width/scale);height=Math.ceil(height/scale);overlap=parsed.overlap;extension=String(parsed.tileFormat||'').toLowerCase();if(!['png','jpg','jpeg'].includes(extension)||!u.pathname.toLowerCase().endsWith('.dzi'))bad('DZI requires .dzi URL and PNG/JPEG tiles');u.pathname=u.pathname.slice(0,-4)+'_files/';base=u.href;}
 else if(zoomify){
  const pyramid=parsed.zoomifyPyramid;
  if(!pyramid.rounding&&pyramid.state==='ambiguous-numtiles'){
   const floorLevels=parseImageManifest(manifestText,{url:u.href,format,zoomifyRounding:'floor'}).levels;
   if(sameZoomifySelection(parsed.levels,floorLevels,req.level))zoomifyPlanBasis='identical-selected-geometry-and-offset';
  }
  if(version===3&&!pyramid.rounding&&!zoomifyPlanBasis)bad('Zoomify pyramid '+pyramid.state+' (NUMTILES '+(parsed.declaredTiles??'unavailable')+
   '; computed floor '+pyramid.candidates[0].tiles+', ceil '+pyramid.candidates[1].tiles+'). Verify the source and set zoomifyRounding to floor or ceil');
  if(version<3&&!historical&&pyramid.rounding!=='ceil'&&!zoomifyPlanBasis)
   bad('Replan legacy Zoomify acquisition with verified NUMTILES or explicit zoomifyRounding');
  const levels=version===3?parsed.levels:parseImageManifest(manifestText,{url:u.href,format,zoomifyRounding:'ceil'}).levels;
  level=req.level??levels.length-1;
  if(!safeInt(level,0,levels.length-1))bad('Invalid Zoomify level');
  const selected=levels[level];
  if(!selected.addressable)
   bad('Selected Zoomify level '+level+' has no tiles under the chosen rounding; the lowest addressable level is '+levels.findIndex(candidate=>candidate.addressable));
  scale=2**(levels.length-1-level);width=selected.width;height=selected.height;tw=th=parsed.tileSize;
  prior=zoomifyTilesBefore(levels,level);
  if(!Number.isSafeInteger(prior+selected.columns*selected.rows))bad('Zoomify tile index exceeds the safe integer range');
  extension='jpg';
  if(!u.pathname.toLowerCase().endsWith('/imageproperties.xml'))bad('Zoomify ImageProperties.xml URL required');
  u.pathname=u.pathname.slice(0,-'ImageProperties.xml'.length);base=u.href;
 }
 else {
  const raw=JSON.parse(manifestText);
  if(!String(raw['@context']??'').includes('/image/3/'))bad('IIIF Image API 3 only');
  if(!historical&&req.level!==undefined&&req.level!==0)bad('IIIF supports only level 0 (full resolution, scale factor 1)');
  for(const k of ['maxWidth','maxHeight','maxArea'])if(raw[k]!==undefined&&!safeInt(raw[k],1,1000000000000000))bad('Invalid IIIF service limit');const r=req.region??{x:0,y:0,width:parsed.width,height:parsed.height};if(!ints(r,['x','y','width','height'])||!r.width||!r.height||r.x+r.width>parsed.width||r.y+r.height>parsed.height||r.width*r.height>maxPixels)bad('Invalid or over-budget ROI in selected-level pixels');const tile=parsed.tiles.find(t=>{if(!t?.scaleFactors?.includes(1)||!safeInt(t.width,1,16384)||!safeInt(t.height,1,16384))return false;const x=Math.floor(r.x/t.width)*t.width,y=Math.floor(r.y/t.height)*t.height,w=Math.min(t.width,parsed.width-x),h=Math.min(t.height,parsed.height-y),cols=Math.floor((r.x+r.width-1)/t.width)-Math.floor(r.x/t.width)+1,rows=Math.floor((r.y+r.height-1)/t.height)-Math.floor(r.y/t.height)+1;return cols*rows<=maxTiles&&w*h<=16000000&&(!raw.maxWidth||w<=raw.maxWidth)&&(!raw.maxHeight||h<=raw.maxHeight)&&(!raw.maxArea||w*h<=raw.maxArea)});if(!tile)bad('No supported full-resolution IIIF tile profile within declared service size limits and budgets among the first 128 profiles and first 128 scale factors per profile');const profileIndex=parsed.tiles.indexOf(tile);iiifTileProfile={index:profileIndex,width:tile.width,height:tile.height,scannedProfiles:parsed.tiles.length,profilesTruncated:Array.isArray(raw.tiles)&&raw.tiles.length>128,scaleFactorsTruncated:Array.isArray(raw.tiles?.[profileIndex]?.scaleFactors)&&raw.tiles[profileIndex].scaleFactors.length>128};tw=tile.width;th=tile.height;level=0;extension=req.tileFormat??'jpg';if(!['jpg','png'].includes(extension))bad('IIIF PNG/JPEG only');if(extension==='png'){
   const contexts=Array.isArray(raw['@context'])?raw['@context']:[raw['@context']];
   const level2=raw.profile==='level2'&&contexts.some(x=>x==='http://iiif.io/api/image/3/context.json'||x==='https://iiif.io/api/image/3/context.json');
   const explicit=[raw.extraFormats,raw.preferredFormats].some(formats=>Array.isArray(formats)&&formats.includes('png')||
    historical&&typeof formats==='string'&&formats.includes('png'));
   if(!level2&&!explicit)bad('IIIF PNG must be declared by Image API 3 level2, extraFormats, or preferredFormats');
  }if(!parsed.serviceId)bad('IIIF service identifier must be declared in the manifest');service=url(parsed.serviceId);if(service.origin!==u.origin||service.search||service.hash)bad('IIIF service must be same origin without query');base=service.href.replace(/\/$/,'')+'/';}
 if(!historical&&req.tileFormat!==undefined&&parsed.format!=='iiif'){
  const expectedFormat=extension==='jpeg'?'jpg':extension;
  if(req.tileFormat!==expectedFormat)
   bad('tileFormat must be '+expectedFormat+' for '+(zoomify?'Zoomify':'this DZI manifest')+'; use a matching request or omit tileFormat');
 }
 if(!safeInt(tw,1,16384)||!safeInt(th,1,16384)||!safeInt(overlap,0,tw))bad('Invalid tile dimensions or overlap');const region=req.region??{x:0,y:0,width,height};if(!ints(region,['x','y','width','height'])||!region.width||!region.height||region.x+region.width>width||region.y+region.height>height||region.width*region.height>maxPixels)bad('Invalid or over-budget ROI in selected-level pixels');const columns=Math.ceil(width/tw),rows=Math.ceil(height/th),tiles=[];const raw=parsed.format==='iiif'?JSON.parse(manifestText):null;
 for(let row=Math.floor(region.y/th);row<=Math.floor((region.y+region.height-1)/th);row++)for(let column=Math.floor(region.x/tw);column<=Math.floor((region.x+region.width-1)/tw);column++){if(tiles.length>=maxTiles)bad('Tile budget exceeded before requests');const x=column*tw,y=row*th,w=Math.min(tw,width-x),h=Math.min(th,height-y);let tileURL;if(parsed.format==='dzi')tileURL=`${base}${level}/${column}_${row}.${extension}`;else if(parsed.format==='zoomify')tileURL=`${base}TileGroup${Math.floor((prior+row*columns+column)/256)}/${level}-${column}-${row}.jpg`;else{if(raw.maxWidth&&w>raw.maxWidth||raw.maxHeight&&h>raw.maxHeight||raw.maxArea&&w*h>raw.maxArea)bad('IIIF advertised service size limit exceeded');tileURL=`${base}${x},${y},${w},${h}/${w},${h}/0/default.${extension}`;}const left=parsed.format==='dzi'?Math.min(overlap,x):0,top=parsed.format==='dzi'?Math.min(overlap,y):0,right=parsed.format==='dzi'?Math.min(overlap,width-(x+w)):0,bottom=parsed.format==='dzi'?Math.min(overlap,height-(y+h)):0;if((w+left+right)*(h+top+bottom)>16000000)bad('Encoded tile exceeds decoder pixel budget before requests');tiles.push({index:tiles.length,row,column,level,x,y,width:w,height:h,encodedWidth:w+left+right,encodedHeight:h+top+bottom,overlapLeft:left,overlapTop:top,url:tileURL});}
 if(req.tileMetadata!==undefined){if(!Array.isArray(req.tileMetadata)||req.tileMetadata.length>tiles.length)bad('Invalid tile metadata');const seen=new Set();for(const m of req.tileMetadata){keys(m,['index','imageryAcquiredAt','layer']);if(!safeInt(m.index,0,tiles.length-1)||seen.has(m.index)||m.imageryAcquiredAt!==undefined&&(typeof m.imageryAcquiredAt!=='string'||m.imageryAcquiredAt.length>128)||m.layer!==undefined&&(typeof m.layer!=='string'||m.layer.length>128))bad('Invalid tile metadata');seen.add(m.index)}}const rounding=version===3?parsed.zoomifyPyramid.rounding??'ceil':'ceil';
 const scaleProvenance={meaning:rounding==='floor'?'Nominal source pixels per selected-level pixel; floored dimensions can give different width/height ratios.':'Nominal source pixels per selected-level pixel; level dimensions are rounded upward, so width/height ratios can differ from the nominal scale.',
  sourcePerLevelWidth:parsed.width/width,sourcePerLevelHeight:parsed.height/height,rounding:'selected-level dimensions '+rounding+'(source dimension / nominal scale)'};
 const p={kind:'asset-plan062',version,input:req,format:parsed.format,level,scale,scaleProvenance,sourceDimensions:{width:parsed.width,height:parsed.height},levelDimensions:{width,height},region,extension,tiles,...(version===3?{zoomifyPyramid:{declaredTiles:parsed.declaredTiles,...parsed.zoomifyPyramid,planBasis:zoomifyPlanBasis??'selected-model'}}:{}),...(iiifTileProfile?{iiifTileProfile}:{}),imageryAcquiredAt:req.imageryAcquiredAt??null,layer:req.layer??null,estimate:{tiles:tiles.length,outputPixels:region.width*region.height,bytes:'unknown before transfer'},limits:'Selected-level pixels; no upscale, georeferencing, imagery-date verification, tile availability or source completeness inferred.'};p.planHash=planSeal(p);return p;}
function validatePlan(plan,{forAcquisition=false}={}){
 if(!plan||typeof plan!=='object')bad('Plan required');
 const supplied=jsonSnapshot086(plan,{maxBytes:8*1024*1024,maxDepth:256});
 if(!supplied.input||![1,2,3].includes(supplied.version))bad('Plan changed or invalid');
 const rebuilt=buildAssetPlan(supplied.input,supplied.version,{historical:!forAcquisition});
 if(!equalJSONSnapshots086(rebuilt,supplied))bad('Plan changed or invalid');
 return rebuilt;
}
async function readRegular(file,limit,{remaining=Infinity,onRead=()=>{}}={}){const pre=await lstat(file);if(!pre.isFile()||pre.isSymbolicLink())bad('Regular non-symlink file required');const h=await open(file,'r');try{const s=await h.stat();if(!s.isFile()||s.dev!==pre.dev||s.ino!==pre.ino||s.size>limit)bad('File unavailable, changed or exceeds limit');if(s.size>remaining)throw Object.assign(Error('Bundle verification budget exhausted'),{code:'BUNDLE_BUDGET_EXHAUSTED'});const b=Buffer.alloc(s.size);let n=0;while(n<b.length){const r=await h.read(b,n,b.length-n,n);if(!r.bytesRead)break;n+=r.bytesRead;onRead(r.bytesRead)}const after=await h.stat();if(n!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs)bad('File changed while reading');return b}finally{await h.close()}}
function parseJson(b){try{return JSON.parse(b.toString('utf8'))}catch{bad('Invalid JSON')}}
const tileName=(plan,tile)=>String(tile.index)+'.'+plan.extension;
function validateAcquiredTile(plan,tile,entry){
 if(entry.file!==tileName(plan,tile)||!safeInt(entry.bytes,1,16777216)||!/^[a-f0-9]{64}$/.test(entry.sha256))bad('Invalid acquisition receipt');
}
async function loadAcquisition(directory,plan){
 const root=await lstat(directory);
 if(!root.isDirectory()||root.isSymbolicLink())bad('Acquisition directory must be a non-symlink directory');
 const receipt=parseJson(await readRegular(path.join(directory,'acquisition062.json'),2*1024*1024));
 if(receipt.kind!=='asset-acquisition062'||receipt.planHash!==plan.planHash||!Array.isArray(receipt.tiles)||
    receipt.tiles.length!==plan.tiles.length||receipt.tiles.some((tile,index)=>tile?.index!==index||
      !['acquired','failed','not-requested'].includes(tile.state)))bad('Acquisition receipt does not match plan');
 return receipt;
}
export async function assembleAsset({plan,directory,output,acknowledgeCost}={}){if(acknowledgeCost!==true)bad('Explicit cost acknowledgement required');abs(directory);abs(output);const p=validatePlan(plan),sharp=loadSharp(),receipt=await loadAcquisition(directory,p);const results=[];let coveredPixels=0;const rgba=Buffer.alloc(p.region.width*p.region.height*4);for(const tile of p.tiles){const entry=receipt.tiles[tile.index];if(!entry||entry.index!==tile.index)bad('Invalid receipt ordering');if(entry.state!=='acquired'){results.push({index:tile.index,state:'missing',reason:entry.reason??entry.state});continue}const expected=tileName(p,tile);validateAcquiredTile(p,tile,entry);try{const b=await readRegular(path.join(directory,expected),16777216);if(b.length!==entry.bytes||sha(b)!==entry.sha256)throw Error('hash-or-size-mismatch');const image=sharp(b,{limitInputPixels:16000000,failOn:'error'});const meta=await image.metadata();if(!['png','jpeg'].includes(meta.format)||meta.width!==tile.encodedWidth||meta.height!==tile.encodedHeight)throw Error('tile-dimensions-or-format-mismatch');const {data,info}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true});if(info.channels!==4||info.width!==tile.encodedWidth||info.height!==tile.encodedHeight)throw Error('decoded-shape-mismatch');const left=Math.max(tile.x,p.region.x),top=Math.max(tile.y,p.region.y),right=Math.min(tile.x+tile.width,p.region.x+p.region.width),bottom=Math.min(tile.y+tile.height,p.region.y+p.region.height);for(let y=top;y<bottom;y++){const src=((y-tile.y+tile.overlapTop)*info.width+(left-tile.x+tile.overlapLeft))*4,dst=((y-p.region.y)*p.region.width+left-p.region.x)*4;data.copy(rgba,dst,src,src+(right-left)*4)}coveredPixels+=(right-left)*(bottom-top);results.push({index:tile.index,state:'assembled',row:tile.row,column:tile.column,level:tile.level,actualWidth:info.width,actualHeight:info.height,plannedFormat:p.extension==='png'?'png':'jpeg',actualFormat:meta.format,formatMatch:meta.format===(p.extension==='png'?'png':'jpeg'),sha256:entry.sha256,capturedAt:entry.capturedAt??null,imageryAcquiredAt:p.input.tileMetadata?.find(x=>x.index===tile.index)?.imageryAcquiredAt??p.imageryAcquiredAt,layer:p.input.tileMetadata?.find(x=>x.index===tile.index)?.layer??p.layer});}catch(e){results.push({index:tile.index,state:'missing',reason:String(e.message).slice(0,160)})}}
 const coverage={coveredPixels,totalPixels:p.region.width*p.region.height,missingTiles:results.filter(x=>x.state!=='assembled').map(x=>x.index),basis:'decoded tile coordinates, regardless of original transparency'};
 const b=coveredPixels?await sharp(rgba,{raw:{width:p.region.width,height:p.region.height,channels:4}}).png().toBuffer():null;
 if(b)await writeFile(output,b,{flag:'wx',mode:0o600});
 const missing=results.filter(x=>x.state!=='assembled'),declaredDates=results.filter(x=>x.state==='assembled').map(x=>x.imageryAcquiredAt),distinctDates=[...new Set(declaredDates.filter(x=>x!=null))],dateConsistency=distinctDates.length>1?'mixed':!declaredDates.length||declaredDates.some(x=>x==null)?'unknown':'uniform-caller-declaration';return {kind:'assembled-asset062',state:!b?'no-tiles-assembled':missing.length?'partial':'complete-selected-roi',...(b?{output,bytes:b.length,sha256:sha(b)}:{}),coverage,dimensions:{width:p.region.width,height:p.region.height},sourceRegion:p.region,level:p.level,scale:p.scale,scaleProvenance:p.scaleProvenance,tiles:results,missingTiles:missing.length,formatDeviations:results.filter(x=>x.state==='assembled'&&!x.formatMatch).length,dates:{imageryAcquiredAt:p.imageryAcquiredAt,consistency:dateConsistency,provenance:'caller-declared, not independently verified'},meaning:'Derived PNG. Format deviations identify actual decoder format versus planned extension; matching dimensions/hash do not prove pixel identity against publisher original. Missing pixels transparent; no interpolation, invented pixels, geographic transform or source completeness claim. Tile capture times differ and declared imagery date does not establish same-time imagery.'};}
const artifactId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(x);
// Preserve portable v1 links. For reserved or case-colliding names switch
// the whole export to ordinal v2 paths. Logical IDs stay case sensitive.
const bundleLeaf=index=>'item-'+String(index+1).padStart(4,'0');
function portableEntries(entries){
 const names=new Set();
 const change=entries.some(a=>{
  if(a.state!=='included')return false;
  const name=a.file.toLowerCase();
  if(names.has(name)||/^(?:con|nul|aux|prn|com\d|lpt\d)$/iu.test(a.id))return true;
  names.add(name);return false;
 });
 if(change)for(const [i,a] of entries.entries()){
  if(a.state==='included')a.file='artifacts/'+bundleLeaf(i)+path.extname(a.file);
 }
 return change?2:1;
}

async function checkDestination(base,prepared){
 const files=path.join(base,'artifacts');
 const dir=await lstat(base),sub=await lstat(files);
 if(!dir.isDirectory()||dir.isSymbolicLink()||!sub.isDirectory()||sub.isSymbolicLink())
  bad('Destination path changed');
 for(const a of prepared){
  if(!a._bytes)continue;
  const actual=await readRegular(path.join(base,a.file),33554432);
  if(actual.length!==a.bytes||sha(actual)!==a.sha256)bad('Destination artifact differs from input');
 }
}

async function publishBundle(directory,prepared,serialized){
 // No rename over the requested directory (it may already be a user's
 // empty folder). Reserve it exclusively only after all staged bytes match.
 const base=path.resolve(directory),parent=path.dirname(base);
 let stage,files,manifest,phase='stage',manifestOwned=false;
 const owned=[];
 let reserved=false, moved=false, committed=false, error;
 const clean=async(file,operation)=>{try{await operation(file);}catch(e){if(e.code!=='ENOENT')throw e;}};
 try{
  stage=await mkdtemp(path.join(parent,'.devaiaye-export-'));
  files=path.join(stage,'artifacts');manifest=path.join(stage,'manifest.json');
  await mkdir(files,{mode:0o700});
  for(const a of prepared){
   if(!a._bytes)continue;
   const file=path.join(stage,a.file);
   await writeFile(file,a._bytes,{flag:'wx',mode:0o600});owned.push(file);
   const actual=await readRegular(file,33554432);
   if(actual.length!==a.bytes||sha(actual)!==a.sha256)bad('Staged artifact differs from input');
  }
  await writeFile(manifest,serialized,{flag:'wx',mode:0o600});manifestOwned=true;
  if(!(await readRegular(manifest,BUNDLE_MANIFEST_LIMIT)).equals(serialized))bad('Staged manifest differs');
  phase='reserve-directory';
  await mkdir(base,{recursive:false,mode:0o700});reserved=true;
  phase='move-artifacts';
  await rename(files,path.join(base,'artifacts'));moved=true;
  phase='check-destination';
  await checkDestination(base,prepared);
  phase='publish-manifest';
  // The reader requires the manifest. Publish it last, without overwriting.
  const final=path.join(base,'manifest.json');
  try{await link(manifest,final);}
  catch(e){
   if(!['ENOTSUP','EOPNOTSUPP','ENOSYS','EPERM','EXDEV','EINVAL'].includes(e.code))throw e;
   await writeFile(final,serialized,{flag:'wx',mode:0o600});
  }
  phase='verify-publication';
  await checkDestination(base,prepared);
  if(!(await readRegular(final,BUNDLE_MANIFEST_LIMIT)).equals(serialized))bad('Published manifest differs');
  phase='verified';committed=true;
 }catch(e){error=e;}
 // Never recursively delete a destination or remove files found there.
 // On a partial publish leave the reserved destination for inspection.
 let residue=false;
 if(stage)try{
  if(!moved){for(const file of owned)await clean(file,unlink);await clean(files,rmdir);}
  if(manifestOwned)await clean(manifest,unlink);
  await rmdir(stage);
 }catch{residue=true;}
 const cleanup=residue?{stagingDirectory:stage,cleanup:'review'}:{cleanup:'done'};
 if(!committed){
  throw recordBundleError(error,{state:reserved?'incomplete':'not-published',phase,directory,artifactsMoved:moved,
   manifestMayExist:['publish-manifest','verify-publication'].includes(phase),...cleanup,
   next:reserved?'Inspect this directory and verify any manifest before retry. Use a fresh destination.':'Check the destination and choose an unused directory.'});
 }
 return {state:'published',phase,artifactsMoved:moved,stagedBytesVerified:true,finalBytesVerified:true,...cleanup};
}

export async function exportEvidenceBundle({directory,artifacts,relations=[],metadata={}}={},{verifyBytes}={}){abs(directory);if(!Array.isArray(artifacts)||!artifacts.length||artifacts.length>200||!Array.isArray(relations)||relations.length>1000)bad('Bounded artifacts and relationships required');const meta=boundedJSON(metadata),ids=new Set(),prepared=[];let total=0;for(const a of artifacts){keys(a,['id','path','kind','description','provenance','citation','dates','coverage','optional']);if(!artifactId(a.id)||ids.has(a.id)||typeof a.kind!=='string'||a.kind.length>64||!a.kind)bad('Invalid artifact identity');ids.add(a.id);if(a.path===undefined&&a.optional===true){prepared.push({...a,state:'missing'});continue}abs(a.path);let st;try{st=await lstat(a.path)}catch(e){if(e.code==='ENOENT'&&a.optional===true){const {path:ignored,...rest}=a;prepared.push({...rest,state:'missing'});continue}throw e}if(!st.isFile()||st.isSymbolicLink())bad('Artifact must be a regular non-symlink file');const b=await readRegular(a.path,32*1024*1024);verifyBytes?.(a.id,b);total+=b.length;if(total>128*1024*1024)bad('Bundle byte budget exceeded');const safeExt=path.extname(a.path).toLowerCase();const ext=/^\.[a-z0-9]{1,8}$/.test(safeExt)?safeExt:'.bin';prepared.push({id:a.id,kind:a.kind,description:a.description??null,provenance:a.provenance??null,citation:a.citation??null,dates:a.dates??null,...(a.coverage===undefined?{}:{coverage:boundedJSON(a.coverage)}),file:`artifacts/${a.id}${ext}`,state:'included',bytes:b.length,sha256:sha(b),_bytes:b});}
 const checked=boundedJSON(relations);for(const r of checked){keys(r,['from','to','kind']);if(!ids.has(r.from)||!ids.has(r.to)||typeof r.kind!=='string'||!r.kind||r.kind.length>128)bad('Invalid provenance relation');}const version=portableEntries(prepared);const entries=prepared.map(({_bytes,path:ignored,...a})=>a);const manifest={kind:'evidence-bundle062',version,createdAt:new Date().toISOString(),metadata:meta,artifacts:entries,relations:checked,limits:'Selected artifacts only. MHTML is MHTML, not WACZ. Hash equality establishes bytes, not truth, authorship, replay or completeness. No hidden network access.'};const serialized=Buffer.from(JSON.stringify(manifest,null,2));if(serialized.length>BUNDLE_MANIFEST_LIMIT)bad('Bundle manifest exceeds shared 2 MiB limit');
 const publication=await publishBundle(directory,prepared,serialized);
 return {kind:'evidence-export062',version,publication,directory,manifest:'manifest.json',included:entries.filter(x=>x.state==='included').length,missing:entries.filter(x=>x.state==='missing').length,bytes:total,networkRequests:0};}
async function checkLegacyPaths(directory,m){
 const names=new Set(),distinct=new Set();
 for(const a of m.artifacts){
  if(a.state!=='included')continue;
  if(/^(?:con|nul|aux|prn|com\d|lpt\d)$/iu.test(a.id)&&process.platform==='win32')
   bad('Legacy bundle uses a Windows device name. Re-export with portable paths.');
  const leaf=a.file.slice('artifacts/'.length);
  names.add(leaf);distinct.add(leaf.toLowerCase());
 }
 if(names.size===distinct.size)return;
 let visited=0;
 for await(const entry of await opendir(path.join(directory,'artifacts'))){
  if(++visited>4096)break;
  if(entry.isFile())names.delete(entry.name);
  if(!names.size)return;
 }
 bad('Legacy case-colliding paths cannot be verified individually. Re-export with portable paths.');
}
async function bundle(directory){abs(directory);const ds=await lstat(directory),as=await lstat(path.join(directory,'artifacts'));if(!ds.isDirectory()||ds.isSymbolicLink()||!as.isDirectory()||as.isSymbolicLink())bad('Bundle directories must be non-symlinks');const m=parseJson(await readRegular(path.join(directory,'manifest.json'),BUNDLE_MANIFEST_LIMIT));if(m.kind!=='evidence-bundle062'||![1,2].includes(m.version)||!Array.isArray(m.artifacts)||m.artifacts.length>200||!Array.isArray(m.relations)||m.relations.length>1000)bad('Invalid evidence manifest');const ids=new Set();for(const [i,a]of m.artifacts.entries()){if(!artifactId(a.id)||ids.has(a.id)||!['included','missing'].includes(a.state))bad('Invalid artifact entry');ids.add(a.id);if(a.state==='included'&&(typeof a.file!=='string'||!new RegExp(`^artifacts/${m.version===2?bundleLeaf(i):a.id}\\.[a-z0-9]{1,8}$`).test(a.file)||!safeInt(a.bytes,0,33554432)||!/^[a-f0-9]{64}$/.test(a.sha256)))bad('Invalid artifact path or digest');}
 if(m.version===1)await checkLegacyPaths(directory,m);
 return m}
async function inspectHtmlReferences(m,items,htmlBytes){
 const references=[],limit=256,matched=new Set(items.filter(x=>x.state==='matched').map(x=>x.id)),paths=new Map(m.artifacts.filter(x=>x.state==='included').map(x=>[x.file,x.id]));let files=0,skipped=0,nodes=0,truncated=false,hasBase=false;const parse=createRequire(new URL('../runtime/package.json',import.meta.url))('parse5').parse;
 for(const a of m.artifacts){if(a.state!=='included'||!(/\.html?$/i.test(a.file)))continue;if(!matched.has(a.id)||files>=8||a.bytes>2097152||!htmlBytes.has(a.id)){skipped++;continue}let raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(htmlBytes.get(a.id))}catch{skipped++;continue}files++;const root=parse(raw),stack=[root],pending=[];let base=false;while(stack.length){if(++nodes>50000){truncated=true;break}const n=stack.pop();if(n.tagName==='base'&&n.attrs?.some(x=>x.name==='href'))base=true;const attrName=({img:'src',video:'src',audio:'src',source:'src',script:'src',iframe:'src',link:'href'})[n.tagName];if(attrName){const v=n.attrs?.find(x=>x.name===attrName)?.value;if(typeof v==='string'&&v.trim()){if(pending.length+references.length>=limit){truncated=true;break}pending.push({tag:n.tagName,value:v.trim().slice(0,2048),truncatedReference:v.trim().length>2048,attribute:attrName})}}for(const child of n.childNodes??[])stack.push(child);if(n.content)stack.push(n.content)}hasBase||=base;
  for(const r of pending){let state,target=null;const x=r.value;if(r.truncatedReference)state='reference-too-long';else if(x.startsWith('#'))state='fragment-not-checked';else if(/^data:/i.test(x))state='inline-not-validated';else if(/^(?:https?:)?\/\//i.test(x))state='external-not-fetched';else if(/^[a-z][a-z0-9+.-]*:/i.test(x))state='unsupported-scheme';else if(base)state='base-url-unresolved';else try{const u=new URL(x,'https://bundle.invalid/'+a.file);if(u.origin!=='https://bundle.invalid')state='external-not-fetched';else{const name=decodeURIComponent(u.pathname.slice(1)),id=paths.get(name);target=id??null;state=!name.startsWith('artifacts/')?'outside-bundle':!id?'local-not-listed':matched.has(id)?'listed-matched':'listed-unavailable'}}catch{state='invalid-reference'}const reference=state==='external-not-fetched'?'external URL (not fetched)':x.split(/[?#]/,1)[0].replace(/[\u0000-\u001f\u007f-\u009f]/g,'').slice(0,512);references.push({artifactId:a.id,tag:r.tag,attribute:r.attribute,reference,state,target})}
  if(truncated)break;
 }
 return {state:truncated||skipped?'partial':files?'bounded-html-inspection':'not-applicable',files,skippedFiles:skipped,nodesScanned:nodes,truncated,baseElementObserved:hasBase,references,networkRequests:0,limits:'Only bounded HTML src/href attributes for img, video, audio, source, script, iframe and link. No CSS, srcset, scripts, MHTML resources, runtime replay or anchor validation; base URL is not resolved. Unlisted/external references may still be available elsewhere.'};
}
async function verifyBundle(directory,m,onVerified){const items=[],htmlBytes=new Map(),budget=134217728;let bytes=0,exhausted=false;for(const a of m.artifacts){if(a.state==='missing'){items.push({id:a.id,state:'declared-missing'});continue}if(exhausted||bytes>=budget){exhausted=true;items.push({id:a.id,state:'not-verified',reason:'byte-budget-exhausted'});continue}let b;try{b=await readRegular(path.join(directory,...a.file.split('/')),33554432,{remaining:budget-bytes,onRead:n=>{bytes+=n}});}catch(e){if(e.code==='BUNDLE_BUDGET_EXHAUSTED'){exhausted=true;items.push({id:a.id,state:'not-verified',reason:'byte-budget-exhausted'});}else items.push({id:a.id,state:'unavailable'});continue}const matched=b.length===a.bytes&&sha(b)===a.sha256;items.push({id:a.id,state:matched?'matched':'mismatch',...(matched&&a.coverage!==undefined?{declaredCoverage:a.coverage}:{})});if(matched){if(/\.html?$/i.test(a.file)&&b.length<=2097152&&htmlBytes.size<8)htmlBytes.set(a.id,b);if(onVerified)onVerified(a,b);}}const status=new Map(items.map(x=>[x.id,x.state])),gaps=m.relations.filter(r=>!r||status.get(r.from)!=='matched'||status.get(r.to)!=='matched');const referenceInspection=await inspectHtmlReferences(m,items,htmlBytes);return {kind:'evidence-verification062',items,dependencyGaps:gaps,verificationBudget:{limitBytes:budget,bytesRead:bytes,exhausted},manifestIntegrity:{listedFileBytes:items.length&&items.every(x=>x.state==='matched')?'matched':'incomplete-or-mismatch',manifestAuthenticity:'not-established'},declaredRelationshipCoverage:{state:gaps.length?'gaps':'all-declared-endpoints-matched',checked:m.relations.length,gaps:gaps.length},referenceInspection,complete:false,archiveCompleteness:'not-assessed',replay:'not-tested',networkRequests:0,limits:'Only manifest-listed bytes, declared relations and bounded HTML reference hints; complete archive, replay, manifest authenticity and source truth are not established.'};}
export async function verifyEvidenceBundle({directory}={}){return verifyBundle(directory,await bundle(directory));}
export async function queryEvidenceBundle({directory,query,maxResults=30}={}){
 if(typeof query!=='string'||!query||query.length>256||!safeInt(maxResults,1,100))bad('Invalid query');
 const manifest=await bundle(directory),hits=[];
 let textFilesSearched=0,invalidUtf8=0,unsupportedFormat=0,additionalMatch=false;
 const verification=await verifyBundle(directory,manifest,(artifact,bytes)=>{
  if(!/\.(?:txt|json|html?|xhtml|xml|md|mhtml)$/i.test(artifact.file)){unsupportedFormat++;return;}
  if(additionalMatch)return;
  let text;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{invalidUtf8++;return;}
  textFilesSearched++;
  let from=0;
  while(from<=text.length){
   const index=text.indexOf(query,from);
   if(index<0)break;
   if(hits.length===maxResults){additionalMatch=true;break;}
   hits.push({id:artifact.id,citation:artifact.file,offset:index,
    excerpt:sliceUTF16(text,Math.max(0,index-80),Math.min(text.length,index+query.length+80))});
   from=index+query.length;
  }
 });
 const declaredCoverage=verification.items.filter(x=>x.declaredCoverage!==undefined)
  .map(({id,declaredCoverage})=>({id,declaredCoverage}));
 return {kind:'evidence-query062',hits,...(declaredCoverage.length?{declaredCoverage}:{}),
  limit:maxResults,truncated:additionalMatch,networkRequests:0,
  coverage:'Verified local UTF-8 text artifacts only; binary PDFs/media and unlisted dependencies not searched.',
  verificationCoverage:{budgetExhausted:verification.verificationBudget.exhausted,bytesRead:verification.verificationBudget.bytesRead,
   notVerified:verification.items.filter(x=>x.state==='not-verified').length,
   unavailable:verification.items.filter(x=>x.state==='unavailable').length,
   mismatched:verification.items.filter(x=>x.state==='mismatch').length,
   declaredMissing:verification.items.filter(x=>x.state==='declared-missing').length,
   textFilesSearched,invalidUtf8,unsupportedFormat}};
}

const obj={type:'object'};
export const expansionMedia062Schemas={spatialTask:{type:'object',additionalProperties:false,required:['operation','options'],properties:{operation:{enum:['observe-dom','act-dom','observe-model','act-model','maplibre-fit-bounds']},options:obj,geometry:obj,viewport:obj,orientation:obj,times:obj}},acquirePlannedAsset:{type:'object',additionalProperties:false,required:['plan','directory','acknowledgeRequest'],properties:{plan:obj,directory:{type:'string'},acknowledgeRequest:{const:true},maxBytes:{type:'integer',minimum:1,maximum:1073741824},transport:{enum:['browser','node']},reuseDirectory:{type:'string'},continueOnMissing:{type:'boolean'}}}};
export const expansionMedia062OfflineDispatch={normalizeSpatialTask,planAssetAcquisition,assembleAsset,exportEvidenceBundle,verifyEvidenceBundle,queryEvidenceBundle};
export const expansionMedia062OfflineSchemas={normalizeSpatialTask:{type:'object',properties:{geometry:obj,viewport:obj,orientation:obj,times:obj},additionalProperties:false},planAssetAcquisition:{type:'object',required:['manifestText','manifestURL'],properties:{manifestText:{type:'string'},manifestURL:{type:'string'},format:{type:'string'},region:obj,level:{type:'integer'},maxTiles:{type:'integer'},maxPixels:{type:'integer'},tileFormat:{enum:['png','jpg'],description:'IIIF requested format. For DZI, must match the declared PNG or JPEG format. Zoomify accepts jpg.'},zoomifyRounding:{enum:['floor','ceil']},imageryAcquiredAt:{type:'string'},layer:{type:'string'},tileMetadata:{type:'array',items:obj}},additionalProperties:false},assembleAsset:{type:'object',required:['plan','directory','output','acknowledgeCost'],properties:{plan:obj,directory:{type:'string'},output:{type:'string'},acknowledgeCost:{const:true}},additionalProperties:false},exportEvidenceBundle:{type:'object',required:['directory','artifacts'],properties:{directory:{type:'string'},artifacts:{type:'array',items:obj},relations:{type:'array',items:obj},metadata:obj},additionalProperties:false},verifyEvidenceBundle:{type:'object',required:['directory'],properties:{directory:{type:'string'}},additionalProperties:false},queryEvidenceBundle:{type:'object',required:['directory','query'],properties:{directory:{type:'string'},query:{type:'string'},maxResults:{type:'integer'}},additionalProperties:false}};

