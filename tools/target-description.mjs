// Serialized into an explicitly selected element; no values, scripts or actions.
export function describeTarget(el,access){
 const {rootOf,prop,attr,query}=access;
 const root=rootOf(el),tag=prop(el,'localName'),clip=v=>{if(typeof v!=='string')return null;let out='',count=0;for(const ch of v){if(count++>=120)break;out+=ch;}return out.toWellFormed();};
 const candidates=[],seen=new Set();
 const add=selector=>{if(!selector||selector.length>1024||seen.has(selector))return;seen.add(selector);try{const matches=query(root,selector);candidates.push({selector,matches:matches.length,selectsTarget:Array.prototype.includes.call(matches,el),uniqueForTarget:matches.length===1&&matches[0]===el});}catch{}};
 if(typeof globalThis.CSS?.escape==='function'){
  const id=attr(el,'id');
  if(id&&id.length<=1023)add('#'+CSS.escape(id));
  if(tag&&tag.length<=120){add(CSS.escape(tag));const classes=[];let scanned=0;for(const value of prop(el,'classList')||[]){if(++scanned>32)break;if(value.length<=120)classes.push(value);if(classes.length===3)break;}if(classes.length)add(CSS.escape(tag)+classes.map(v=>'.'+CSS.escape(v)).join(''));
   const parent=prop(el,'parentNode'),siblings=parent&&prop(parent,'children');if(siblings&&siblings.length<=5000){const index=Array.prototype.indexOf.call(siblings,el)+1;if(index>0)add(CSS.escape(tag)+':nth-child('+index+')');}}
 }
 return {tag:clip(tag),role:clip(attr(el,'role')),ariaLabel:clip(attr(el,'aria-label')),title:clip(attr(el,'title')),candidateScope:root===prop(el,'ownerDocument')?'current-document':'current-native-root',candidates,limits:['Candidate counts apply only to this current native root and instant, not across shadow roots or after DOM changes','No automatic selector replacement; form values are excluded','Native selector evaluation happens before result limits; metadata/property names may be sensitive']};
}
