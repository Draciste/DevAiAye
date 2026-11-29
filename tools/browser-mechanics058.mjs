import {scriptValue} from './script-data.mjs';
import {domNative057} from './dom-native057.mjs';
import {withinCodePoints} from './utf16-slice.mjs';

// Serializable, read-only page-side diagnostic. Returned page-derived data is untrusted.
export async function browserMechanics058Runtime(p, access) {
 const {prop,attr,has,matches,boxOf,tree}=access;
 const selected=new Set(p.probes);
 const tag=e=>String(prop(e,'tagName')||'').toLowerCase().slice(0,64);
 const scheme=s=>{if(s===null)return null;const m=String(s).trim().match(/^([a-z][a-z0-9+.-]*):/i);return m?m[1].toLowerCase().slice(0,32):'relative-or-empty';};
 const linkText=node=>{const D=globalThis.Document?.prototype,C=globalThis.CharacterData?.prototype;const create=D?.createTreeWalker||document.createTreeWalker;if(typeof create!=='function')return {text:'',truncated:true,nodes:0};const walk=create.call(document,node,4);let n,output='',count=0;while(count<64&&(n=walk.nextNode())){count++;const take=1001-output.length;if(take<=0)return {text:output,truncated:true,nodes:count};if(C?.substringData)output+=C.substringData.call(n,0,take);else return {text:'',truncated:true,nodes:count};}return {text:output,truncated:output.length>1000||count===64,nodes:count};};
 const snapshot=()=>{
  const roots=access.query(document,p.scope||'body');if(roots.length!==1)throw Error('Mechanics scope must identify exactly one element');const root=roots[0],walker=tree(document,root),rows=[];let scanned=0,matched=0,n=root;
  while(scanned<p.maxNodes&&n){
   scanned++;if(!matches(n,p.selector)){n=p.rootOnly?null:walker.nextNode();continue;}matched++;
   if(rows.length>=p.maxItems){n=p.rootOnly?null:walker.nextNode();continue;}
   const t=tag(n),r=boxOf(n),s=getComputedStyle(n),row={tag:t,scanIndex:scanned-1};
   if(selected.has('visibility')){
    let ancestor=n,hiddenAncestor=false,inertAncestor=false,ariaHiddenAncestor=false,depth=0;
    while(ancestor&&depth++<100){hiddenAncestor ||= has(ancestor,'hidden');inertAncestor ||= has(ancestor,'inert');ariaHiddenAncestor ||= attr(ancestor,'aria-hidden')?.toLowerCase()==='true';ancestor=prop(ancestor,'parentElement');}
    row.visibility={hiddenAncestor,inertAncestor,ariaHiddenAncestor,ancestorWalkTruncated:!!ancestor,display:s.display,visibility:s.visibility,opacity:s.opacity,contentVisibility:s.contentVisibility||null,zeroArea:r.width<=0||r.height<=0,outsideViewport:r.bottom<=0||r.right<=0||r.top>=innerHeight||r.left>=innerWidth,overflowX:s.overflowX,overflowY:s.overflowY,hasClipPath:!!s.clipPath&&s.clipPath!=='none',inputType:t==='input'?(()=>{const P=globalThis.HTMLInputElement?.prototype,g=P&&Object.getOwnPropertyDescriptor(P,'type')?.get;const v=g?g.call(n):(attr(n,'type')||'text').toLowerCase();return ['button','checkbox','color','date','datetime-local','email','file','hidden','image','month','number','password','radio','range','reset','search','submit','tel','text','time','url','week'].includes(v)?v:null;})():null};
   }
   if(selected.has('hit')){
    const x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
    const inViewport=r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&innerWidth>0&&innerHeight>0;
    let stack=[];if(inViewport&&typeof document.elementsFromPoint==='function')stack=document.elementsFromPoint(x,y).slice(0,8);
    const top=stack[0];row.hit={pointerEvents:s.pointerEvents,sampled:inViewport&&typeof document.elementsFromPoint==='function',topIsTargetOrDescendant:top?top===n||Node.prototype.contains.call(n,top):null,stackTags:stack.map(tag),stackLimited:stack.length===8};
   }
   if(selected.has('text')){
    const before=getComputedStyle(n,'::before'),after=getComputedStyle(n,'::after');
    const generated=x=>x.content!==''&&x.content!=='none'&&x.content!=='normal';
    row.text={userSelect:s.userSelect,textTransform:s.textTransform,beforeGenerated:generated(before),afterGenerated:generated(after),representation:{order:s.order||null,flexDirection:s.flexDirection||null,writingMode:s.writingMode||null,direction:s.direction||null,unicodeBidi:s.unicodeBidi||null,fontFamilyPresent:!!s.fontFamily,fontLigatures:s.fontVariantLigatures||null,whiteSpace:s.whiteSpace||null,overflow:s.overflow||null,textOverflow:s.textOverflow||null,selectionCollapsed:(()=>{try{return typeof document.getSelection==='function'?document.getSelection()?.isCollapsed??null:null;}catch{return null;}})()},inlineCopyHandler:has(n,'oncopy'),inlineCutHandler:has(n,'oncut'),inlineSelectStartHandler:has(n,'onselectstart'),inlineContextMenuHandler:has(n,'oncontextmenu'),inlinePointerDownHandler:has(n,'onpointerdown')};
   }
   if(selected.has('structure')){
    let modal=null,popover=null;try{modal=matches(n,':modal');}catch{}try{popover=matches(n,':popover-open');}catch{}
    const count=k=>{const v=attr(n,k);return v!==null&&/^-?\d+$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;};
    row.structure={openShadowRootObserved:!!prop(n,'shadowRoot'),canvasOrSVG:t==='canvas'||t==='svg',declaredRowCount:count('aria-rowcount'),declaredSetSize:count('aria-setsize'),declaredPosition:count('aria-posinset'),frame:t==='iframe'||t==='frame',sandboxAttribute:t==='iframe'?has(n,'sandbox'):null,dialog:t==='dialog',open:has(n,'open'),modal,popoverOpen:popover};
   }
   if(selected.has('navigation')){
    if(t==='a'||t==='area'){
     let crossOrigin=null,textURLHostMismatch=null,baseDiffers=false,resolvedScheme=null,textRead=null;const href=attr(n,'href');
     try{const base=prop(document,'baseURI')||location.href;baseDiffers=new URL(base).href!==new URL(location.href).href;if(href!==null){const destination=new URL(href,base);resolvedScheme=destination.protocol.replace(':','');crossOrigin=destination.origin!==new URL(location.href).origin;
      textRead=linkText(n);const text=textRead.text.trim();if(!textRead.truncated&&text.length<=1000&&/^(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[\/:?#][^\s]*)?$/i.test(text)&&['http:','https:'].includes(destination.protocol)){const shown=new URL(/^https?:/i.test(text)?text:'https://'+text);textURLHostMismatch=shown.hostname.toLowerCase()!==destination.hostname.toLowerCase();}}
     }catch{}
     row.navigation={kind:'link',scheme:scheme(href),hrefPresent:href!==null,resolvedScheme,crossOrigin,baseDiffersFromDocument:baseDiffers,textURLHostMismatch,textRead:textRead?{nodes:textRead.nodes,truncated:textRead.truncated,basis:'Bounded DOM text; not painted caption or accessible name'}:null,hasTarget:has(n,'target'),download:has(n,'download')};
    }
    else if(t==='base')row.navigation={kind:'base-declaration',hrefPresent:has(n,'href'),targetPresent:has(n,'target')};
    else if(t==='form')row.navigation={kind:'form',scheme:scheme(attr(n,'action')),method:['get','post','dialog'].includes((attr(n,'method')||'get').toLowerCase())?(attr(n,'method')||'get').toLowerCase():'other',hasTarget:has(n,'target')};
   }
   rows.push(row);n=p.rootOnly?null:walker.nextNode();
  }
  return {readyState:document.readyState,scanned,matched,scanTruncated:!!n,itemsTruncated:matched>rows.length,rows};
 };
 const first=snapshot();let later=null;if(p.sampleMs){await new Promise(resolve=>setTimeout(resolve,p.sampleMs));later=snapshot();}
 const same=later?JSON.stringify(first)===JSON.stringify(later):false;const compact=!!later&&p.compactRepeated&&same;return {kind:'page-mechanics',probes:p.probes,first,later:compact?null:later,laterIdenticalToFirst:compact,sampleMs:p.sampleMs,comparison:later?{sameSummary:same,meaning:'Two summary observations, not continuous tracking or stable node identity; hydration/virtualization/mutations not uniquely diagnosed'}:null,coverage:{truncated:first.scanTruncated||first.itemsTruncated||!!later&&(later.scanTruncated||later.itemsTruncated),scope:p.rootOnly?'Only the unique scope root; no descendants, child frames or shadow roots':'Selected elements within one unique explicitly scoped bounded main-document light DOM subtree; no child frames or shadow roots',bounds:{maxNodes:p.maxNodes,maxItems:p.maxItems,hitStack:8,ancestorDepth:100},trust:'Page-derived data and main-world APIs/prototypes may be modified; results are untrusted hints.',limits:'When laterIdenticalToFirst is true the full later snapshot equals first and can be reconstructed; otherwise both are returned. Snapshots are not continuous observation. Hit test is one viewport point, not Playwright actionability; styles and attributes do not prove visibility, interception, copy blocking, intent or security. Event listeners are not enumerated. No values, text, URLs or request bodies are returned.'}};
}
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const allowed=['visibility','hit','text','structure','navigation'];
export const browserMechanics058Methods={async inspectPageMechanics(tabId,{scope='body',selector='*',probes=['visibility','hit','text','structure','navigation'],maxNodes=500,maxItems=50,sampleMs=0,rootOnly=false,compactRepeated=false}={}){
 if(typeof scope!=='string'||!withinCodePoints(scope,512)||!scope.trim()||typeof selector!=='string'||!selector.length||!withinCodePoints(selector,512)||!Array.isArray(probes)||!probes.length||probes.length>allowed.length||new Set(probes).size!==probes.length||probes.some(x=>!allowed.includes(x))||!integer(maxNodes,1,5000)||!integer(maxItems,1,200)||!integer(sampleMs,0,2000)||typeof rootOnly!=='boolean'||typeof compactRepeated!=='boolean')throw Object.assign(Error('Invalid page mechanics options'),{code:'INVALID_ARGUMENT'});
 const p={scope,selector,probes,maxNodes,maxItems,sampleMs,rootOnly,compactRepeated},lease=this.leases.get(tabId),session=this.session,connection=lease?.connectionDocument;if(!lease)throw Error('Explicit claim required');const before=await this.identity(tabId);const result=await this.run(await this.targetCode(tabId,`return target.evaluate(p=>(${browserMechanics058Runtime.toString()})(p,(${domNative057.toString()})()),${scriptValue(p)});`));const after=await this.identity(tabId);if(this.leases.get(tabId)!==lease||this.session!==session||lease.connectionDocument!==connection||before.document!==after.document||before.url!==after.url)throw Error('Page mechanics source changed');return {...result,source:{tabId,document:before.document,urlStable:true}};
}};
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const browserMechanics058Schemas={inspectPageMechanics:{type:'object',additionalProperties:false,properties:{scope:{type:'string',minLength:1,maxLength:512},selector:{type:'string',minLength:1,maxLength:512},probes:{type:'array',minItems:1,maxItems:5,uniqueItems:true,items:{enum:allowed}},maxNodes:int(1,5000),maxItems:int(1,200),sampleMs:int(0,2000),rootOnly:{type:'boolean'},compactRepeated:{type:'boolean'}}}};


