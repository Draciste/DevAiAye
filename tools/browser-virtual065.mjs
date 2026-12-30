import {domReader,withDOMReader} from './dom-native057.mjs';
import {scriptValue} from './script-data.mjs';
import {withinCodePoints} from './utf16-slice.mjs';

// One bounded selected DOM window, optionally filtered by CSS/layout approximation.
export function virtualViewRuntime065(o,domView=domReader()){
  // Non-abstract WAI-ARIA 1.2 roles. This is a DOM role hint, not an accessibility tree.
  const rolesWithSemantics=new Set('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading img insertion link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem'.split(' '));
  const explicitRole=el=>domView(el).getAttribute('role')?.toLowerCase().split(/[ \t\n\r\f]+/).find(candidate=>rolesWithSemantics.has(candidate));
  const matches=document.querySelectorAll(o.selector);
  const roots=o.defaultGridSelector?Array.from(matches).filter(el=>explicitRole(el)==='grid'):matches;
  if(roots.length!==1)return {
    frameDocument:String(performance.timeOrigin),frameURL:location.href,
    state:roots.length?'ambiguous-scope':'scope-missing',matchedRoots:roots.length,rows:[],
    coverage:{partial:true,scanComplete:false,nodesScanned:0},effectUnknown:false,
    nextStep:'Choose one grid root by its container or accessible name and repeat this read.'
  };
  const root=roots[0],walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT),rows=[],indices=[],keys=new Map(),visibility=o.visibility||'dom';const roles=new Map();let node=walker.currentNode,scanned=0,totalObserved=0,invalidIndices=0,longKeys=0,domMatchedRows=0,excludedRows=0,unknownVisibilityRows=0;
  const parent=n=>domView(n).assignedSlot||domView(n).parentElement||domView(n).getRootNode?.().host||null;
  const layoutState=el=>{try{
    for(let n=el;n;n=parent(n)){
      const s=getComputedStyle(n);if(s.display==='none'||s.contentVisibility==='hidden')return 'excluded';
      if(s.display!=='contents'&&typeof domView(n).checkVisibility==='function'&&!domView(n).checkVisibility({contentVisibilityAuto:true,visibilityProperty:false,opacityProperty:false}))return 'excluded';
      if(n!==el&&domView(n).tagName==='DETAILS'&&!n.open){let child=el;while(child&&parent(child)!==n)child=parent(child);if(!child||child!==Array.from(domView(n).children||[]).find(c=>domView(c).tagName==='SUMMARY'))return 'excluded';}
    }
    const s=getComputedStyle(el);if(s.visibility==='hidden'||s.visibility==='collapse')return 'excluded';
    if(s.display==='contents')return 'unknown'; // No own box; descendant layout was not traversed again.
    const r=domView(el).getBoundingClientRect();return r.width>0&&r.height>0?'css-layout-visible':'excluded';
  }catch{return 'unknown';}};
  const index=(raw,minimum=0)=>{if(raw===null)return null;if(raw.length>16||!/^\d+$/.test(raw))return null;const n=Number(raw);return Number.isSafeInteger(n)&&n>=minimum?n:null;};
  const standardIndex=o.indexAttribute.toLowerCase()==='aria-rowindex',minimumIndex=standardIndex?1:0;
  const owners=new Map(),previousByGrid=new Map();
  const tables=new Set(['grid','treegrid','table']);
  const gridOwners=new WeakMap();
  const declaresOwnedRows=element=>{
    if(!domView(element).getAttribute('aria-owns')?.trim())return false;
    const role=explicitRole(element);
    return tables.has(role)||role==='rowgroup'||!role&&domView(element).tagName?.toLowerCase()==='table';
  };
  let ariaOwnsObserved=false,unownedRows=0;
  function gridOwner(row){
    let element=row;
    const visited=[];
    let owner=null;
    while(element){
      if(gridOwners.has(element)){owner=gridOwners.get(element);break;}
      const role=explicitRole(element);
      if(declaresOwnedRows(element))ariaOwnsObserved=true;
      if(tables.has(role)||(!role&&domView(element).tagName?.toLowerCase()==='table')){owner=element;break;}
      visited.push(element);
      element=domView(element).parentElement;
    }
    for(const child of visited)gridOwners.set(child,owner);
    return owner;
  }
  const indexIssues={malformed:0,aboveDeclaredCount:0,nonIncreasing:0};
  const clip=s=>{if(s===null)return null;const part=String(s).slice(0,256);return /[\uD800-\uDBFF]$/.test(part)?part.slice(0,-1):part;};
  while(node&&scanned<o.maxNodes){
    scanned++;
    const role=domView(node).getAttribute('role');if(role && role.length<=64 && (roles.size<16||roles.has(role)))roles.set(role,(roles.get(role)??0)+1);
    if(standardIndex&&declaresOwnedRows(node))ariaOwnsObserved=true;
    const matchesRow=domView(node).matches(o.rowSelector);
    const rowRole=matchesRow&&o.defaultRowSelector?explicitRole(node):undefined;
    if(matchesRow&&(!o.defaultRowSelector||rowRole==='row'||(!rowRole&&domView(node).tagName?.toLowerCase()==='tr'))){
      domMatchedRows++;const rowVisibility=visibility==='dom'?'not-evaluated':layoutState(node);
      if(rowVisibility==='excluded'){excludedRows++;node=walker.nextNode();continue;}
      if(rowVisibility==='unknown')unknownVisibilityRows++;
      totalObserved++;const raw=domView(node).getAttribute(o.indexAttribute),logicalIndex=index(raw,minimumIndex);
      if(raw!==null&&logicalIndex===null){indexIssues.malformed++;invalidIndices++;}
      const grid=standardIndex?gridOwner(node):root;
      if(grid&&!owners.has(grid))owners.set(grid,owners.size+1);
      if(standardIndex&&!grid)unownedRows++;
      if(standardIndex&&grid&&logicalIndex!==null){
        const count=index(domView(grid).getAttribute('aria-rowcount'));
        const previous=previousByGrid.get(grid);
        const above=count!==null&&logicalIndex>count;
        const outOfOrder=previous!==undefined&&logicalIndex<=previous;
        if(above)indexIssues.aboveDeclaredCount++;
        if(outOfOrder)indexIssues.nonIncreasing++;
        if(above||outOfOrder)invalidIndices++;
        if(previous===undefined||logicalIndex>previous)previousByGrid.set(grid,logicalIndex);
      }
      if(logicalIndex!==null)indices.push(logicalIndex);
      const key=o.keyAttribute?domView(node).getAttribute(o.keyAttribute):null;if(key!==null){if(key.length<=256)keys.set(key,(keys.get(key)??0)+1);else longKeys++;}
      if(rows.length<o.maxRows)rows.push({...(standardIndex?{gridOrdinal:owners.get(grid)??null}:{}),index:logicalIndex,indexRaw:clip(raw),key:clip(key),keyTruncated:typeof key==='string'&&key.length>256,headerHint:!!domView(node).querySelector('th,[role="columnheader"]'),visibility:rowVisibility,scope:visibility==='dom'?'current selected DOM window only':'current CSS/layout-filtered DOM window, including visibility-unknown rows'});
    }
    node=walker.nextNode();
  }
  const multiple=standardIndex&&owners.size>1;
  const uncertainOwnership=standardIndex&&(ariaOwnsObserved||unownedRows>0);
  const ownershipState=ariaOwnsObserved?'aria-owns-unresolved':unownedRows>0?'grid-owner-unresolved':multiple?'multiple-grid-owners':'single-grid-window';
  const suppressAggregates=multiple||uncertainOwnership;
  const dimensionElement=standardIndex&&owners.size===1&&!uncertainOwnership?owners.keys().next().value:root;
  const declaration=attribute=>{const raw=domView(dimensionElement).getAttribute(attribute);if(raw===null||raw==='-1')return {state:'unknown',raw};const n=index(raw);return n===null?{state:'invalid',raw:clip(raw)}:{state:'declared',value:n,raw};};
  const unique=suppressAggregates?[]:[...new Set(indices)].sort((a,b)=>a-b),gaps=[];let gapCount=0;for(let i=1;i<unique.length;i++)if(unique[i]>unique[i-1]+1){gapCount++;if(gaps.length<20)gaps.push({after:unique[i-1],before:unique[i]});}
  if(uncertainOwnership){invalidIndices=indexIssues.malformed;indexIssues.aboveDeclaredCount=null;indexIssues.nonIncreasing=null;}
  return {frameDocument:String(performance.timeOrigin),frameURL:location.href,matchedRoots:1,observedRoles:Object.fromEntries(roles),rows,declaredRows:declaration('aria-rowcount'),declaredColumns:declaration('aria-colcount'),declarationScope:dimensionElement===root?'selected-root':'single-observed-dom-owner',view:Object.fromEntries(o.viewAttributes.map(k=>[k,clip(domView(root).getAttribute(k))])),
    window:{observedRows:totalObserved,returnedRows:rows.length,domMatchedRows,excludedRows,unknownVisibilityRows,indexedRows:indices.length,invalidIndices,indexIssues,...(standardIndex?{observedGridCount:owners.size,unownedRows,indexScope:ownershipState}:{}),first:unique[0]??null,last:unique.at(-1)??null,duplicateIndices:suppressAggregates?null:indices.length-unique.length,indexGaps:suppressAggregates?null:gaps,indexGapCount:suppressAggregates?null:gapCount,indexGapsTruncated:gapCount>gaps.length,keyComparisonsComplete:!suppressAggregates&&longKeys===0,longKeysOmitted:longKeys,duplicateKeys:suppressAggregates?null:[...keys.values()].filter(n=>n>1).length},
    coverage:{nodesScanned:scanned,stringsTruncatedTo:256,scanComplete:!node,rowsTruncated:totalObserved>rows.length,partial:suppressAggregates||!!node||totalObserved>rows.length,scope:'selected light DOM; no shadow trees or other frames',ownership:standardIndex?{basis:'dom-ancestors',ariaOwnsObserved,ariaOwnsResolved:false}:null,visibility,visibilityCountsComplete:!node,visibilityPolicy:visibility==='dom'?'DOM presence including hidden rows; CSS/layout visibility was not evaluated':'CSS/layout approximation including selected-root ancestors and closed details. Unknown visibility rows are retained and counted. Viewport intersection, occlusion, opacity, accessibility and actual paint are not established.',completeness:'Observed DOM rows and ARIA declarations are not complete server/model data. Headers, hidden rows, repeated DOM copies, filters and virtualization affect counts. Indices and caller-selected keys are not globally stable identity.'},
    nextStep:uncertainOwnership?'Expand the selection to include a known grid owner or inspect the browser accessibility tree. This DOM window cannot establish every row owner.':multiple?'Select a single logical grid for range, gaps, duplicate indexes and keys. gridOrdinal identifies the DOM owner only within this observation.':'If more data is needed, select the matching model or use bounded existing virtual-list traversal; do not assume an empty or complete dataset from this DOM window.'};
}
const attributeNamePattern='^[A-Za-z_:][A-Za-z0-9_:.-]{0,80}$';
const attributeName=new RegExp(attributeNamePattern);
const attr=s=>typeof s==='string'&&attributeName.test(s);
export const virtualView065Methods={
 async virtualViewSummary(tabId,o={}){
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['selector','rowSelector','indexAttribute','keyAttribute','frameIndex','maxNodes','maxRows','viewAttributes','visibility'].includes(k)))throw Error('Unknown virtual-view option');
  const q={selector:'[role~="grid" i]',rowSelector:'[role~="row" i],tr',indexAttribute:'aria-rowindex',frameIndex:0,maxNodes:5000,maxRows:100,viewAttributes:[],visibility:'dom',...o,
   defaultGridSelector:o.selector===undefined,defaultRowSelector:o.rowSelector===undefined};
  if(!['dom','css-visible'].includes(q.visibility))throw Error('Invalid virtual-view visibility');
  for(const k of ['selector','rowSelector'])if(typeof q[k]!=='string'||!q[k]||!withinCodePoints(q[k],2000))throw Error('Invalid virtual-view selector');
  for(const [k,min,max]of [['frameIndex',0,99],['maxNodes',1,100000],['maxRows',1,1000]])if(!Number.isSafeInteger(q[k])||q[k]<min||q[k]>max)throw Error('Invalid virtual-view bound');
  if(!attr(q.indexAttribute)||q.keyAttribute!==undefined&&!attr(q.keyAttribute)||!Array.isArray(q.viewAttributes)||q.viewAttributes.length>10||q.viewAttributes.some(x=>!attr(x)))throw Error('Invalid view attributes');
  const lease=this.leases?.get(tabId);if(!lease)throw Error('Claim required');const before=await this.identity(tabId);
  let scan;try{scan=await this.run(await this.targetCode(tabId,`const f=target.frames()[${q.frameIndex}];if(!f)throw Error('Frame unavailable');const r=await f.evaluate(${withDOMReader(virtualViewRuntime065,1)},${scriptValue(q)});const after=await f.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));if(target.frames()[${q.frameIndex}]!==f||r.frameDocument!==after.document||r.frameURL!==after.url)throw Error('Frame changed during window read');return r;`));}catch(e){
   if(e.code==='TRANSPORT_RESULT_UNAVAILABLE')Object.assign(e,{effectUnknown:false,dispatch:'read-result-unavailable',diagnostic:{...e.diagnostic,next:'Read the same claimed frame again or narrow the grid selector.'}});
   throw e;
  }
  const after=await this.identity(tabId);if(before.document!==after.document||before.url!==after.url||this.leases.get(tabId)!==lease)throw Error('Virtual-view source changed');
  return {kind:'virtual-view-summary065',source:{tabId,document:before.document,frameIndex:q.frameIndex,frameDocument:scan.frameDocument,frameURL:scan.frameURL},...scan};
 }
};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const selectorSchema={type:'string',minLength:1,maxLength:2000};
const attributeNameSchema={type:'string',minLength:1,maxLength:81,pattern:attributeNamePattern};
export const virtualView065Schemas={virtualViewSummary:{type:'object',additionalProperties:false,properties:{selector:selectorSchema,rowSelector:selectorSchema,indexAttribute:attributeNameSchema,keyAttribute:attributeNameSchema,frameIndex:integer(0,99),maxNodes:integer(1,100000),maxRows:integer(1,1000),visibility:{enum:['dom','css-visible']},viewAttributes:{type:'array',maxItems:10,items:attributeNameSchema}}}};

