export const observationLimits=Object.freeze({nodes:10000,attributes:20000,codeUnits:1048576,items:20000,scanMs:250,transportBytes:16*1024*1024});

// Serialized into the selected page. This is admission evidence, not an
// integrity boundary. The driver and host enforce separate output ceilings.
export function inspectObservationSource(root,{source,limits}){
 if(!root)return {error:'no-match'};
 const stack=[document.createTreeWalker(root,NodeFilter.SHOW_ALL)];
 const deadline=performance.now()+limits.scanMs;
 let node=root,nodes=0,attributes=0,units=0;
 do{
  if(++nodes>limits.nodes)return {error:'nodes'};
  if(performance.now()>=deadline)return {error:'time'};
  if(node.nodeType===1){
   units+=2*node.tagName.length+5;
   for(const attr of node.attributes){
    if(++attributes>limits.attributes)return {error:'attributes'};
    units+=attr.name.length+attr.value.length+4;
    if(units>limits.codeUnits)return {error:'code-units'};
   }
   const nested=source==='aria'?node.shadowRoot:node.tagName==='TEMPLATE'?node.content:null;
   if(nested)stack.push(document.createTreeWalker(nested,NodeFilter.SHOW_ALL));
  }else units+=(node.nodeValue?.length??0)+7;
  if(units>limits.codeUnits)return {error:'code-units'};
  while(stack.length&&!(node=stack.at(-1).nextNode()))stack.pop();
 }while(node);
 const identity=String(performance.timeOrigin);
 if(source==='aria')return {document:identity};
 const text=root.outerHTML;
 return text.length>limits.codeUnits?{error:'code-units'}:{document:identity,text};
}

export function observationSourceLimit(reason){
 const limit={nodes:observationLimits.nodes,'code-units':observationLimits.codeUnits,attributes:observationLimits.attributes,time:observationLimits.scanMs,'line-items':observationLimits.items}[reason];
 return Object.assign(Error('Observation exceeds its source budget. Select a smaller region or use readPage or extract for bounded fields.'),{
  code:'OBSERVATION_SOURCE_LIMIT',dispatch:'attempted-result-unusable',effectUnknown:false,
  diagnostic:{kind:'observation-source',state:'unavailable',phase:'collection',reason,limit,limits:observationLimits,
   next:'Choose a smaller selector or use readPage or extract with an explicit bounded scope.'}
 });
}

export function observationLines(text){
 if(text.length>observationLimits.codeUnits)throw observationSourceLimit('code-units');
 const lines=[];
 const append=line=>{
  if(lines.length===observationLimits.items)throw observationSourceLimit('line-items');
  lines.push(line);
 };
 let start=0;
 for(;;){
  const next=text.indexOf('\n',start);
  const end=next<0?text.length:next>start&&text[next-1]==='\r'?next-1:next;
  const line=text.slice(start,end);
  if(line.length<=1000)append(line);
  else for(const {0:segment} of line.matchAll(/[\s\S]{1,1000}/gu))append(segment);
  if(next<0)return lines;
  start=next+1;
 }
}
