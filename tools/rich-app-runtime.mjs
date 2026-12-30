import {domReader} from './dom-native057.mjs';
// Runs in the selected frame's main world. Only caller-specified paths are inspected.
export async function richAppRuntime(q) {
 const bad=new Set(['__proto__','prototype','constructor']);
 const pathHelp="Paths are absolute from globalThis of the selected frame; example: path:['auditModel'], versionPath:['auditModel','version'], fields:{ready:['auditModel','ready']}";
 const resolve=(path)=>{if(!Array.isArray(path)||!path.length||path.length>12||path.some(k=>typeof k!=='string'||!/^[$A-Z_a-z][$\w]*$/.test(k)||bad.has(k)))throw Error('Invalid explicit object path');let x=globalThis;for(const k of path){if(x==null)throw Error('Path unavailable: '+JSON.stringify(path)+'. '+pathHelp);x=x[k];}if(x===undefined)throw Error('Path unavailable: '+JSON.stringify(path)+'. '+pathHelp);return x;};
 const read=(x,k)=>{try{return typeof x?.[k]==='function'?x[k]():null;}catch{return null;}};
 const methodAvailable=(x,k)=>{try{for(let n=0;x!=null&&n<8;n++,x=Object.getPrototypeOf(x)){const d=Object.getOwnPropertyDescriptor(x,k);if(d)return Object.hasOwn(d,'value')?typeof d.value==='function':null;}return x==null?false:null;}catch{return null;}};
 const budget={maxNodes:q.maxNodes??5000,maxStringChars:q.maxStringChars??1048576,nodes:0,stringChars:0,truncated:false,reasons:[]};
 const projectedArrays=q.trackFieldArrays?new WeakSet():null;
 const cut=reason=>{budget.truncated=true;if(!budget.reasons.includes(reason))budget.reasons.push(reason);};
 const snap=(v,depth=0,seen=new WeakSet(),arrayLimit=q.limit)=>{
  if(budget.nodes>=budget.maxNodes){cut('node-budget');return {type:'budget-limit'};}budget.nodes++;
  if(v===null||typeof v==='boolean')return v;
  if(typeof v==='string'){const remaining=Math.max(0,budget.maxStringChars-budget.stringChars);let end=Math.min(v.length,remaining);if(end>0&&end<v.length&&/[\uD800-\uDBFF]/.test(v[end-1])&&/[\uDC00-\uDFFF]/.test(v[end]))end--;const part=v.slice(0,end);budget.stringChars+=part.length;if(part.length<v.length)cut('string-budget');return part;}
  if(typeof v==='number')return Number.isFinite(v)?v:{type:'number',value:String(v)};
  if(typeof v==='bigint')return {type:'bigint',value:snap(String(v),depth+1,seen)};if(typeof v==='undefined')return {type:'undefined'};if(typeof v!=='object')return {type:typeof v};
  if(seen.has(v))return {type:'cycle'};if(depth>=8){cut('depth-limit');return {type:'depth-limit'};}seen.add(v);let out;
  if(Array.isArray(v)||ArrayBuffer.isView(v)){const array=Array.isArray(v),length=v.length,items=[],ownIndices=[];let i=0;for(;i<Math.min(length,arrayLimit);i++){if(budget.nodes>=budget.maxNodes){cut('node-budget');break;}if(Object.prototype.hasOwnProperty.call(v,i))ownIndices.push(i);items.push(snap(v[i],depth+1,seen));}if(i<length)cut(i>=arrayLimit?'array-limit':'node-budget');out={type:array?'array':v.constructor.name,length,items,truncated:i<length,indexCoverage:{sampledSlots:i,sampledOwnIndices:ownIndices.length,sampledHoles:i-ownIndices.length,totalOwnIndices:i===length?ownIndices.length:null,...(ownIndices.length<i?{presentSampleIndices:ownIndices}:{}),scope:'Own numeric indices in the inspected prefix only; length is not entity cardinality. Original holes cannot be recovered from prior JSON.'}};if(array)projectedArrays?.add(out);}
  else {out=Object.create(null);let count=0;for(const k in v){if(!Object.prototype.hasOwnProperty.call(v,k))continue;if(count>=100){cut('object-key-limit');break;}if(budget.nodes>=budget.maxNodes){cut('node-budget');break;}if(k.length>budget.maxStringChars-budget.stringChars){cut('string-budget');break;}budget.stringChars+=k.length;count++;try{out[k]=snap(v[k],depth+1,seen);}catch{out[k]={type:'unavailable'};}}}
  seen.delete(v);return out;
 };
 const obj=resolve(q.path);if(obj==null)throw Error('Explicit object unavailable: '+JSON.stringify(q.path)+'. '+pathHelp);
 const scalar=v=>v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=4096;const version=()=>{const v=q.versionPath?resolve(q.versionPath):null;if(!scalar(v))throw Error('Version must be a bounded scalar');return v;};
 const v0=version(), v0json=JSON.stringify(v0), v0snapshot=snap(v0);let result;
 // Common explicit fields are projected first under the same global budget for every adapter.
 const fields=Object.create(null);for(const [name,path] of Object.entries(q.fields||{}))fields[name]=snap(resolve(path));
 if(q.kind==='map'){
  const canvas=read(obj,'getCanvas');const rect=canvas?.getBoundingClientRect?.();let projected=null,unprojected=null,rendered=null,source=null;
  if(q.coordinate&&typeof obj.project==='function')projected=snap(obj.project(q.coordinate));
  if(q.point&&typeof obj.unproject==='function')unprojected=snap(obj.unproject(q.point));
  if(q.rendered&&typeof obj.queryRenderedFeatures==='function'){const a=obj.queryRenderedFeatures(q.rendered.geometry,q.rendered.options||{});rendered={features:snap(a),coverage:'rendered/query geometry only; not full dataset'};}
  if(q.source&&typeof obj.querySourceFeatures==='function'){const a=obj.querySourceFeatures(q.source.id,q.source.options||{});source={features:snap(a),coverage:'currently loaded source tiles only; may contain duplicates; not full dataset'};}
  result={adapterDiagnostics:{selectedType:typeof Element!=='undefined'&&obj instanceof Element?'dom-element':typeof obj,expectedMethods:Object.fromEntries(['getCanvas','loaded','areTilesLoaded','isStyleLoaded','getCenter','getZoom'].map(k=>[k,methodAvailable(obj,k)])),meaning:'Only bounded property descriptors on the selected object and prototypes were inspected; null means unknown (accessor, depth or inspection failure). Missing methods can indicate a different model API.'},loaded:snap(read(obj,'loaded')),tilesLoaded:snap(read(obj,'areTilesLoaded')),styleLoaded:snap(read(obj,'isStyleLoaded')),camera:{center:snap(read(obj,'getCenter')),zoom:snap(read(obj,'getZoom')),bearing:snap(read(obj,'getBearing')),pitch:snap(read(obj,'getPitch')),projection:snap(read(obj,'getProjection'))},canvas:canvas?snap({cssRect:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height}:null,backing:{width:canvas.width,height:canvas.height},dpr:globalThis.devicePixelRatio??null,cssTransform:globalThis.getComputedStyle?.(canvas)?.transform??null}):null,crs:snap(q.crs??null),projected,unprojected,rendered,source,errors:'not observed; existing event history unavailable',readiness:'snapshot only; no subscription or future completion guarantee'};
 }else if(q.kind==='cytoscape'){
  if(typeof obj.elements!=='function')throw Error('Cytoscape elements API unavailable');const els=obj.elements(),elements=snap([]);const rows=elements.items||[];for(let i=0;i<Math.min(els.length,q.limit)&&budget.nodes<budget.maxNodes;i++){const e=els[i];rows.push(snap({id:e.id?.(),group:e.group?.(),source:e.source?.()?.id?.()??null,target:e.target?.()?.id?.()??null,selected:e.selected?.()??null,visible:e.visible?.()??null,data:e.data?.()}));}if(els.length>rows.length)cut(rows.length>=q.limit?'array-limit':'node-budget');if(elements.items){elements.length=els.length;elements.truncated=els.length>rows.length;elements.indexCoverage={sampledSlots:rows.length,sampledOwnIndices:rows.length,sampledHoles:0,totalOwnIndices:els.length===rows.length?rows.length:null,scope:'Prefix of the app-reported collection; hidden elements included if returned; source cardinality is app-reported'};}result={elements,totalElements:els.length,projectedElements:rows.length,truncated:els.length>rows.length,coverage:'current client model; hidden elements included if API returns them; server completeness unknown',filter:q.filter??null,filterApplied:false,filterProvenance:'caller-declared; not executed by this adapter'};
 }else if(q.kind==='plotly'){
  result={data:snap(obj.data),layout:snap(obj.layout),selection:q.selectionPath?snap(resolve(q.selectionPath)):null,coverage:'exposed graph div data/layout; rendered points, transforms and server dataset may differ',filter:q.filter??null,filterApplied:false,filterProvenance:'caller-declared; not executed by this adapter'};
 }else if(q.kind==='scene'){
  const camera=q.cameraPath?resolve(q.cameraPath):null;let picked=null;if(q.pick){if(!['pickObject','intersectObject','intersectObjects'].includes(q.pick.method)||q.acknowledgePickCall!==true)throw Error('Explicit supported pick method and acknowledgePickCall required');const method=obj[q.pick.method];if(typeof method!=='function')throw Error('Explicit pick API unavailable');const raw=await method.apply(obj,q.pick.args||[]);if(Array.isArray(raw)&&raw.length&&raw[0]&&typeof raw[0]==='object'&&raw[0].object&&typeof raw[0].object==='object'){const n=Math.min(raw.length,q.limit,budget.maxNodes),hits=[];for(let i=0;i<n;i++){const h=raw[i],o=h?.object;hits.push({distance:h?.distance??null,point:h?.point?{x:h.point.x,y:h.point.y,z:h.point.z}:null,object:o?{id:o.id??null,uuid:o.uuid??null,name:o.name??null}:null});}picked={projection:'three-intersections',total:raw.length,intersections:snap(hits),truncated:raw.length>n};if(raw.length>n)cut('array-limit');}else picked=snap(raw);}
  result={scene:snap({id:obj.id??null,uuid:obj.uuid??null,name:obj.name??null,visible:obj.visible??null,children:Array.isArray(obj.children)?obj.children.slice(0,Math.min(q.limit,budget.maxNodes)).map(x=>({id:x.id??null,uuid:x.uuid??null,name:x.name??null,visible:x.visible??null})):null,childCount:Array.isArray(obj.children)?obj.children.length:null,childrenTruncated:Array.isArray(obj.children)?obj.children.length>Math.min(q.limit,budget.maxNodes):null}),camera:camera?{...snap({id:camera.id??null,uuid:camera.uuid??null,position:camera.position??null}),projectionMatrix:snap(camera.projectionMatrix?.elements??null,0,new WeakSet(),q.matrixLimit??16),matrixWorld:snap(camera.matrixWorld?.elements??null,0,new WeakSet(),q.matrixLimit??16)}:null,picked,coverage:'explicit scene/pick API result; occlusion and selection require application evidence'};
  if(Array.isArray(obj.children)){const returned=result.scene?.children?.items?.length??0;result.scene.childCount=obj.children.length;result.scene.childrenTruncated=returned<obj.children.length;result.scene.projectedChildren=returned;if(result.scene.children?.items){result.scene.children.length=obj.children.length;result.scene.children.truncated=returned<obj.children.length;if(result.scene.children.indexCoverage)result.scene.children.indexCoverage.totalOwnIndices=returned===obj.children.length?returned:null;}if(returned<obj.children.length)cut(returned>=q.limit?'array-limit':'node-budget');}
 }else if(q.kind==='model'||q.kind==='job'||q.kind==='virtual'){
  result={value:snap(obj),fields,coverage:q.kind==='virtual'?'current exposed window only; end and full coverage unverified':q.kind==='job'?'app-reported state only; progress does not prove durable output':'explicit exposed model only'};
 }else if(q.kind==='action'){
  if(String(performance.timeOrigin)!==q.expectedDocument)throw Error('Document changed');const before=resolve(q.conditionPath);if(!scalar(before)||!scalar(q.expectedBefore)||!scalar(q.expectedAfter))throw Error('Action conditions must be bounded scalars');const beforeSnapshot=snap(before);if(JSON.stringify(before)!==JSON.stringify(q.expectedBefore))throw Error('Precondition mismatch');if(JSON.stringify(before)===JSON.stringify(q.expectedAfter))throw Error('Postcondition already satisfied');if(q.expectedVersion!==undefined&&JSON.stringify(v0)!==JSON.stringify(q.expectedVersion))throw Error('Model version mismatch');const fn=obj[q.method];if(typeof fn!=='function')throw Error('Explicit method unavailable');await fn.apply(obj,q.args||[]);const after=resolve(q.conditionPath);if(!scalar(after))throw Error('Postcondition must be a bounded scalar');result={before:beforeSnapshot,after:snap(after),verified:JSON.stringify(after)===JSON.stringify(q.expectedAfter),meaning:'App model values observed; causal attribution and durable export not established'};
 }else throw Error('Unknown adapter');
 if(q.fields!==undefined)result.fields=fields;
 const v1=version(),v1snapshot=snap(v1);
 const fieldArrayPaths=[];
 if(projectedArrays&&!budget.truncated){
  // Report array provenance using member positions in this snapshot's JSON.
  // This keeps predicates in the caller and distinguishes lookalike objects.
  const collect=(value,path)=>{
   if(value===null||typeof value!=='object')return;
   if(projectedArrays.has(value))fieldArrayPaths.push(path);
   Object.values(value).forEach((child,index)=>collect(child,path+'/'+index));
  };
  collect(fields,'');
 }
 return {kind:q.kind,sourceVersionBefore:v0snapshot,sourceVersionAfter:v1snapshot,versionStable:q.versionPath? v0json===JSON.stringify(v1):null,result,serialization:{...budget,meaning:'Global projection budget; truncated output is partial.'},...(fieldArrayPaths.length?{fieldArrayPaths}:{})};
}
// This async function executes in the selected page. Scrolling is an owned-target effect.
export async function traverseVirtualRuntime(q,domView=domReader()){
 const bad=new Set(['__proto__','prototype','constructor']);
 const path=(p)=>{if(!Array.isArray(p)||!p.length||p.length>12||p.some(x=>typeof x!=='string'||!/^[$A-Z_a-z][$\w]*$/.test(x)||bad.has(x)))throw Error('Invalid version path');let v=globalThis;for(const k of p){if(v==null)throw Error('Version unavailable');v=v[k];}return v;};
 const version=()=>{const v=path(q.versionPath);if(!(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=8192&&[...v].length<=4096))throw Error('Version must be a bounded scalar');return JSON.stringify(v);},doc=()=>String(performance.timeOrigin);
 // Only these checks precede any scroll. Later changes retain the samples
 // and scroll evidence, even when the version becomes unreadable.
 const pre=(reason,count)=>({preScrollReceipt:q.preScrollReceipt,reason,...(count===undefined?{}:{count})});
 const versionIssue=()=>{
  try{return version()===JSON.stringify(q.expectedVersion)?null:'version-changed';}
  catch{return 'version-unavailable';}
 };
 if(doc()!==q.expectedDocument)return pre('source-changed');
 const conflict=versionIssue();if(conflict)return pre(conflict);
 let c;
 try{
  const cs=document.querySelectorAll(q.containerSelector);
  if(cs.length!==1)return pre(cs.length?'container-ambiguous':'container-not-found',cs.length);
  c=cs[0];
  domView(c).querySelector(q.rowSelector);
  if(q.endSelector)domView(c).querySelector(q.endSelector);
 }catch{return pre('invalid-selector');}
 const initial=domView(c).scrollTop;
 const setPosition=next=>{
  if(domView(c)===c)c.scrollTop=next;
  else Object.getOwnPropertyDescriptor(Element.prototype,'scrollTop').set.call(c,next);
 };
 let ownScroll=initial,restoration='not-needed',stop='window-limit',windows=0,stable=true,prior=null,contentChanges=0,orderChanges=0;
 const rows=[],seen=new Map(),windowLog=[],deadline=performance.now()+q.timeoutMs;
 const markerMode=q.endMarkerMode??'visible',rowMode=q.rowMode??'dom';
 let endMarker=null;
 const fullyClipped=(clip,node)=>{
  if(!clip||clip==='none')return false;
  if(/^(?:circle|ellipse)\(0(?:%|px)?(?:\s|\))/u.test(clip))return true;
  if(clip.startsWith('polygon(')){
   const points=clip.slice(8,-1).split(',').map(p=>p.trim().split(/\s+/u));
   if(points.every(p=>p.length===2)&&[0,1].some(axis=>points.every(p=>p[axis]===points[0][axis])))return true;
  }
  const args=/^inset\(([^)]+)\)/u.exec(clip)?.[1]?.split(' round ')[0].trim().split(/\s+/u);
  if(!args||args.length>4||!args.every(v=>/^-?(?:\d*\.)?\d+(?:px|%)?$/u.test(v)))return false;
  const [t,r=t,b=t,l=r]=args,box=domView(node).getBoundingClientRect();
  const px=(v,n)=>v.endsWith('%')?parseFloat(v)*n/100:parseFloat(v);
  return px(l,box.width)+px(r,box.width)>=box.width-1e-6||px(t,box.height)+px(b,box.height)>=box.height-1e-6;
 };
 // Standalone page functions cannot capture imports. Parity is checked by repair-0557.
 const obscured=s=>{
  if(s.display==='contents')return false;
  if(/opacity\(0(?:\.0+)?%?\)/u.test(s.filter))return true;
  if(!s.maskImage||s.maskImage==='none')return false;
  // Accept only full-size, opaque alpha layers with additive compositing.
  const every=(val,pattern)=>!val||val.split(',').every(t=>pattern.test(t.trim()));
  const layers=s.maskImage.replace(/rgb\(\d+, \d+, \d+\)(?: -?\d+(?:\.\d+)?(?:%|px)){0,2}/gu,'opaque')
   .replace(/linear-gradient\((?:to (?:right|left|top|bottom)|\d+(?:\.\d+)?deg), /gu,'linear-gradient(');
  return !every(s.maskMode,/^(alpha|match-source)$/u)||!every(s.maskSize,/^auto$/u)||
   !every(s.maskRepeat,/^repeat$/u)||!every(s.maskComposite,/^add$/u)||
   !/^linear-gradient\(opaque(?:, opaque)+\)(?:, linear-gradient\(opaque(?:, opaque)+\))*$/u.test(layers);
 };
 const shown=element=>{
  const box=domView(element).getBoundingClientRect();
  if(!(box.width>0&&box.height>0)||getComputedStyle(element).visibility!=='visible')return false;
  for(let n=element;n;n=domView(n).assignedSlot??domView(n).parentElement??domView(n).getRootNode()?.host){
   const style=getComputedStyle(n);
   if(style.display==='contents')continue;
   if(style.display==='none'||style.opacity==='0'||style.contentVisibility==='hidden'||obscured(style)||fullyClipped(style.clipPath,n))return false;
   if(n===element&&/^(?:rgba\(.*,\s*0\)|transparent)$/iu.test(style.webkitTextFillColor||style.color))return false;
   // Normal off-screen rows count in visible mode. A collapsed clipping box does not.
   if(n!==c&&style.display!=='inline'&&(['hidden','clip','scroll','auto'].includes(style.overflowX)&&!domView(n).clientWidth||
      ['hidden','clip','scroll','auto'].includes(style.overflowY)&&!domView(n).clientHeight))return false;
  }
  return true;
 };
 const checkpoints=[],rechecked=[];
 const remember=(i,position,ids,domMatches)=>{
  if(!q.recheckWindows||q.recheckWindows===1&&checkpoints.length)return;
  // Row objects are replaced on change. Retain the versions from the
  // original observation rather than re-reading them from the final table.
  checkpoints.push({i,position,domMatches,sample:Array.from(ids,id=>rows[seen.get(id)])});
  if(checkpoints.length<=q.recheckWindows)return;
  let drop=1;
  for(let n=2;n<checkpoints.length-1;n++)
   if(checkpoints[n+1].position-checkpoints[n-1].position < checkpoints[drop+1].position-checkpoints[drop-1].position)drop=n;
  checkpoints.splice(drop,1);
 };
 let resampled=false;
 const observePosition=()=>{
  if(performance.now()>=deadline)return 'timeout';
  if(!domView(c).isConnected||doc()!==q.expectedDocument)return 'source-changed';
  const problem=versionIssue();if(problem)return problem;
  if(domView(c).scrollTop!==ownScroll)return 'position-changed';
  return null;
 };
 const settle=()=>new Promise(resolve=>setTimeout(resolve,Math.min(q.settleMs,Math.max(0,deadline-performance.now()))));
 // The scroll offset changes before the page receives its event. Timers
 // alone can read old rows repeatedly while a renderer is throttled.
 const scrollEvidence={requested:0,observed:0,rendered:0};
 const waitForRender=()=>new Promise(resolve=>{
  const target=c===document.scrollingElement?document:c;
  let frame,timer,received=false;
  const finish=ok=>{
   domView(target).removeEventListener('scroll',onScroll,true);
   if(frame!==undefined)cancelAnimationFrame(frame);
   clearTimeout(timer);
   if(ok)scrollEvidence.rendered++;
   resolve(ok);
  };
  const onScroll=event=>{
   if(received||!event.isTrusted||event.target!==target||domView(c).scrollTop!==ownScroll)return;
   received=true;
   scrollEvidence.observed++;
   // Let other listeners schedule the frame in which they render new rows.
   frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>finish(true));});
  };
  scrollEvidence.requested++;
  domView(target).addEventListener('scroll',onScroll,{capture:true,passive:true});
  timer=setTimeout(()=>finish(false),Math.min(Math.max(2500,q.settleMs),Math.max(0,deadline-performance.now())));
 });
 async function revisit(check){
  const summary={window:check.i,position:check.position,originalRows:check.sample.length};
  rechecked.push(summary);
  const conclude=reason=>{summary.state=reason??'matched';return reason;};
  let reason=observePosition();
  if(reason)return conclude(reason);
  if(ownScroll!==check.position){
   setPosition(check.position);ownScroll=domView(c).scrollTop;
   if(ownScroll!==check.position)return conclude('recheck-position-unavailable');
   if(!await waitForRender())return conclude(observePosition()??'scroll-update-unverified');
  }
  await settle();
  if((reason=observePosition()))return conclude(reason);
  const roots=document.querySelectorAll(q.containerSelector);
  if(roots.length!==1||roots[0]!==c)return conclude('source-changed');
  const current=domView(c).querySelectorAll(q.rowSelector);
  let count=0,changed=current.length!==check.domMatches,clipped=false;
  for(const node of current){
   if(performance.now()>=deadline)return conclude('timeout');
   if(rowMode==='visible'&&!shown(node))continue;
   const earlier=check.sample[count++];
   if(!earlier||domView(node).getAttribute(q.idAttribute)!==earlier.id||
      q.valueAttribute&&domView(node).getAttribute(q.valueAttribute)!==earlier.value)changed=true;
   else if(q.includeText){
    const value=domView(node).textContent??'';
    if(value.length!==earlier.textLength||!value.startsWith(earlier.text))changed=true;
    if(earlier.textTruncated)clipped=true;
   }
  }
  summary.reviewedRows=count;
  return conclude(observePosition()??(changed||count!==check.sample.length?'recheck-changed':clipped?'recheck-truncated':null));
 }
 const readMarker=()=>{const matches=domView(c).querySelectorAll(q.endSelector);let active=0;for(const node of matches)if(markerMode==='dom'||shown(node))active++;return {mode:markerMode,matches:matches.length,active};};
 try{
  for(let i=0;i<q.maxWindows;i++){
   let problem=observePosition();
   if(problem){stop=problem;stable=problem==='timeout';break;}
   let elements=domView(c).querySelectorAll(q.rowSelector),emptySamples=0;
   if(!elements.length){
    emptySamples++;
    await settle();
    problem=observePosition();
    if(problem){stop=problem;stable=problem==='timeout';break;}
    elements=domView(c).querySelectorAll(q.rowSelector);
   }
   const ids=new Set(),box=domView(c).getBoundingClientRect();
   const left=box.left+domView(c).clientLeft,top=box.top+domView(c).clientTop;
   let missing=0,duplicate=false,visible=0,inViewport=0,added=0,changed=0,scanned=0;
   for(const element of elements){
    if(performance.now()>=deadline){stop='timeout';break;}
    scanned++;
    const isShown=shown(element);
    if(rowMode==='visible'&&!isShown)continue;
    if(isShown){
     visible++;
     const rect=domView(element).getBoundingClientRect();
     if(rect.width>0&&rect.height>0&&rect.left<left+domView(c).clientWidth&&rect.right>left&&rect.top<top+domView(c).clientHeight&&rect.bottom>top)inViewport++;
    }
    const id=domView(element).getAttribute(q.idAttribute);
    // Serialized into the page. Match hasIdentityText on the host.
     if(!id||!id.isWellFormed()||!/[^\s\p{Default_Ignorable_Code_Point}\p{Cc}]/u.test(id)){missing++;continue;}
    if(ids.has(id)){duplicate=true;continue;}
    ids.add(id);
    const index=seen.get(id);
    if(index===undefined&&rows.length>=q.maxRows){stop='row-limit';break;}
    const item={id};
    if(q.includeText){
     const text=domView(element).textContent||'';
     let end=Math.min(text.length,q.maxTextChars);
     if(end>0&&end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1])&&/[\uDC00-\uDFFF]/.test(text[end]))end--;
     item.text=text.slice(0,end);
     item.textTruncated=end<text.length;
     item.textLength=text.length;
     item.textReturnedLength=end;
    }
    if(q.valueAttribute)item.value=domView(element).getAttribute(q.valueAttribute);
    if(index===undefined){
     seen.set(id,rows.length);
     rows.push(item);
     added++;
    }else{
     const priorItem=rows[index];
     if(priorItem.text!==item.text||priorItem.textLength!==item.textLength||priorItem.value!==item.value){
      rows[index]={...item,lastChangedWindow:i,observedChanges:(priorItem.observedChanges??0)+1};
      changed++;
     }
    }
   }
   // The page sees no reference keys. Compare the sequence of this
   // window with first-seen indices before collapsing repeated rows.
   if(q.requireOrder){
    let last=-1;
    for(const id of ids){
     const n=seen.get(id);
     if(n===undefined)continue;
     if(n<=last){orderChanges++;break;}
     last=n;
    }
   }
   const position=domView(c).scrollTop,end=domView(c).scrollHeight-domView(c).clientHeight<=position+1;
   contentChanges+=changed;
   windowLog.push({position,domMatches:elements.length,scanned,visible,inViewport,observedIds:ids.size,missingIds:missing,duplicateIds:duplicate,added,changed,emptySamples,atScrollEnd:end});windows++;
   if(missing){stop='missing-stable-id';break;}
   if(duplicate){stop='duplicate-id-in-window';break;}
   if(stop==='row-limit'||stop==='timeout')break;
   problem=observePosition();
   if(problem){stop=problem;stable=problem==='timeout';break;}
   if(prior&&ids.size&&![...ids].some(id=>prior.has(id))){stop='window-gap';break;}
   if(!ids.size&&(prior||!end)){stop='empty-window-unverified';break;}
   remember(i,position,ids,elements.length);
   if(q.expectedCount!==undefined&&rows.length>=q.expectedCount&&(!q.requireScrollEnd||end||rows.length>q.expectedCount)){stop=rows.length===q.expectedCount?'expected-count':'count-exceeded';break;}
   if(end&&q.endSelector){endMarker=readMarker();if(endMarker.active===1&&q.expectedCount===undefined){stop='end-marker';break;}}
   // A tall row can occupy several viewports. When the expected tail is
   // missing, sample it once more within the original time and window limits.
   if(end&&!resampled&&q.expectedCount!==undefined&&windows<q.maxWindows){
    resampled=true;
    // Include a debounced scroll handler and its deferred render. Do not
    // restart the caller's deadline, scroll again or add a retry loop.
    await new Promise(resolve=>setTimeout(resolve,Math.min(Math.max(500,q.settleMs),Math.max(0,deadline-performance.now()))));
    continue;
   }
   if(ids.size)prior=ids;
   if(end){stop='ambiguous-scroll-end';break;}
   if(windows>=q.maxWindows)break;
   if(performance.now()>=deadline){stop='timeout';break;}
   const next=Math.min(domView(c).scrollHeight-domView(c).clientHeight,position+Math.max(1,Math.floor(domView(c).clientHeight*q.stepFraction)));
   setPosition(next);ownScroll=domView(c).scrollTop;
   if(ownScroll<=position){stop='no-progress';break;}
   if(!await waitForRender()){
    const reason=observePosition();
    stop=reason??'scroll-update-unverified';
    stable=!reason||reason==='timeout';
    break;
   }
   await settle();
  }
  if(q.recheckWindows&&['end-marker','expected-count'].includes(stop)){
   for(const check of checkpoints.reverse()){
    if(windows+rechecked.length>=q.maxWindows){stop='recheck-window-limit';break;}
    const issue=await revisit(check);
    if(issue){
     stop=issue;
     if(['position-changed','source-changed','version-changed','version-unavailable'].includes(issue))stable=false;
     break;
    }
   }
  }
 }finally{try{if(initial===ownScroll)restoration='not-needed';else if(stable&&domView(c).isConnected&&doc()===q.expectedDocument&&!versionIssue()&&domView(c).scrollTop===ownScroll){setPosition(initial);restoration=domView(c).scrollTop===initial?'restored':'restore-unverified';}else restoration='skipped-source-or-position-changed';}catch{restoration='unavailable';}}
 if(stop==='end-marker'||stop==='expected-count'){
  ownScroll=initial;
  const changed=observePosition();
  if(changed||!domView(c).isConnected||domView(c).scrollTop!==initial){stop=changed??'restoration-unverified';stable=false;}
 }
 const complete=(stop==='end-marker'||stop==='expected-count')&&stable&&initial===0&&(q.expectedCount===undefined||rows.length>=q.expectedCount);
 const recheck=q.recheckWindows?{requested:q.recheckWindows,selected:checkpoints.length,
  state:stop==='recheck-changed'?'changed':complete&&rechecked.length===checkpoints.length?'matched':'incomplete',
  fields:['id','order',...(q.includeText?['text']:[]),...(q.valueAttribute?['value']:[])],
  samples:rechecked,simultaneousSnapshot:'unverified'}:undefined;
 return {verified:true,rows,windowLog,windows,stop,complete,...(recheck?{recheck,totalWindows:windows+rechecked.length}:{}),scrollEvidence,initialScrollTop:initial,...(initial!==0?{coverageGap:"started-away-from-origin"}:{}),endMarker,rowMode,contentChanges,...(q.requireOrder?{orderChanges}:{}),textFidelity:q.includeText?{truncatedRows:rows.filter(r=>r.textTruncated).length,complete:rows.every(r=>!r.textTruncated),scope:'observed rows only; revisions of truncated text are compared using the returned prefix and original length'}:null,restoration,coverage:'Observed DOM IDs only. Visible counts use CSS box visibility; inViewport is geometric intersection with the scroll container. End marker/count is caller-provided evidence, not independent server completeness; missed rows remain possible.',sourceVersion:q.expectedVersion};
}
// Explicit, short-lived event listener registry in the selected main-world document.
export function richObserverRuntime(q){
 const key=Symbol.for('devaiaye.rich-observers.v1');let reg=globalThis[key];if(!reg){if(q.action!=='open')throw Error('Observer registry unavailable');reg=new Map();Object.defineProperty(globalThis,key,{value:reg,configurable:true});}
 const resolve=p=>{if(!Array.isArray(p)||!p.length||p.length>12||p.some(k=>typeof k!=='string'||!/^[$A-Z_a-z][$\w]*$/.test(k)||['__proto__','prototype','constructor'].includes(k)))throw Error('Invalid path');let v=globalThis;for(const k of p){if(v==null)throw Error('Path unavailable');v=v[k];}return v;};
 const scalar=v=>v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=4096;
 const version=p=>{if(!p)return null;try{const v=resolve(p);return scalar(v)?v:{state:'unavailable'};}catch{return {state:'unavailable'};}};
 const cleanup=s=>{if(s.closed)return;s.closed=true;clearTimeout(s.timer);for(const [name,fn] of s.listeners)try{s.target.off(name,fn);}catch{s.cleanupErrors++;}s.listeners=[];};
 if(q.action==='open'){
  if(reg.has(q.id))throw Error('Duplicate observer');if(reg.size>=100)throw Error('Observer registry limit reached');const target=resolve(q.path);if(typeof target?.on!=='function'||typeof target?.off!=='function')throw Error('Explicit Evented on/off API unavailable');
  const state={target,path:q.path,versionPath:q.versionPath??null,initialVersion:version(q.versionPath),events:[],next:1,dropped:0,lossSeq:[],closed:false,cleanupErrors:0,listeners:[],expiresAt:Date.now()+q.ttlMs,timer:null};
  const clean=x=>typeof x==='string'?x.replace(/(?:https?|file|blob):\S+/gi,'<redacted-url>').slice(0,256):null;
  try{for(const name of q.events){const fn=e=>{if(state.closed)return;const seq=state.next++;try{const er=e?.error;const item={seq,time:Date.now(),type:name,sourceId:clean(e?.sourceId??e?.sourceID),isSourceLoaded:typeof e?.isSourceLoaded==='boolean'?e.isSourceLoaded:null,error:er?{name:clean(er.name),message:clean(er.message)}:null};state.events.push(item);if(state.events.length>q.capacity){state.events.shift();state.dropped++;}}catch{state.dropped++;state.lossSeq.push(seq);if(state.lossSeq.length>q.capacity)state.lossSeq.shift();}};state.listeners.push([name,fn]);target.on(name,fn);}reg.set(q.id,state);state.timer=setTimeout(()=>{cleanup(state);reg.delete(q.id);},q.ttlMs);return {opened:true,expiresAt:state.expiresAt,initialVersion:state.initialVersion};}catch(e){cleanup(state);throw e;}
 }
 const state=reg.get(q.id);if(!state)throw Error('Observer missing or expired');if(q.action==='close'){cleanup(state);reg.delete(q.id);return {closed:true,cleanupErrors:state.cleanupErrors};}
 if(q.action==='read'){if(!Number.isSafeInteger(q.after)||q.after<0||q.after>=state.next)return {invalidCursor:true,entries:[],reason:'cursor-ahead-or-invalid'};const earliest=state.events[0]?.seq??state.next;const entries=state.events.filter(e=>e.seq>q.after).slice(0,q.limit);return {entries,next:entries.length?entries.at(-1).seq:Math.max(q.after,state.next-1),earliest,dropped:state.dropped,callbackLoss:state.lossSeq.some(n=>n>q.after),gap:q.after<earliest-1||state.lossSeq.some(n=>n>q.after&&(entries.length===0||n<=entries.at(-1).seq)),closed:state.closed,expiresAt:state.expiresAt,initialVersion:state.initialVersion,currentVersion:version(state.versionPath),versionCoverage:state.versionPath?'explicit-field':'not-requested',listenerScope:'explicit target only; historical events before registration not observed'};}
 throw Error('Unsupported observer operation');
}
