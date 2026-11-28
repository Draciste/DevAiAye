// Serialized into an explicitly selected element; no values, scripts or actions.
export function describeTarget(el){
 const root=el.getRootNode(),tag=el.localName,clip=v=>{if(typeof v!=='string')return null;let out='',count=0;for(const ch of v){if(count++>=120)break;out+=ch;}return out;};
 const candidates=[],seen=new Set();
 const add=selector=>{if(!selector||selector.length>1024||seen.has(selector))return;seen.add(selector);try{const matches=root.querySelectorAll(selector);candidates.push({selector,matches:matches.length,selectsTarget:Array.prototype.includes.call(matches,el),uniqueForTarget:matches.length===1&&matches[0]===el});}catch{}};
 if(typeof globalThis.CSS?.escape==='function'){
  if(el.id)add('#'+CSS.escape(el.id));
  if(tag){add(CSS.escape(tag));const classes=[];for(const value of el.classList||[]){if(value.length<=120)classes.push(value);if(classes.length===3)break;}if(classes.length)add(CSS.escape(tag)+classes.map(v=>'.'+CSS.escape(v)).join(''));
   const siblings=el.parentNode?.children;if(siblings){const index=Array.prototype.indexOf.call(siblings,el)+1;if(index>0)add(CSS.escape(tag)+':nth-child('+index+')');}}
 }
 return {tag:clip(tag),role:clip(el.getAttribute('role')),ariaLabel:clip(el.getAttribute('aria-label')),title:clip(el.getAttribute('title')),candidateScope:root===el.ownerDocument?'current-document':'current-native-root',candidates,limits:['Candidate counts apply only to this current native root and instant, not across shadow roots or after DOM changes','No automatic selector replacement; form values are excluded','Native selector evaluation happens before result limits; metadata/property names may be sensitive']};
}
