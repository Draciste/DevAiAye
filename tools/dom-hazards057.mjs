import {scriptValue} from './script-data.mjs';
import {domNative057} from './dom-native057.mjs';
// Read-only, bounded light-DOM census. This is neither a security scan nor an accessibility audit.
export function domHazards057Runtime(p,access){
 const {prop,attr,tree}=access;
 const names=new Set();for(let proto=globalThis.HTMLFormElement?.prototype;proto;proto=Object.getPrototypeOf(proto))for(const key of Object.getOwnPropertyNames(proto))names.add(key);
 const ids=new Map(),labels=[],collisions=[];let scanned=0,overlong=0,collisionCount=0,labelsCount=0;
 const walker=tree(document,document),limit=p.scanLimit,clip=s=>s===null?null:s.slice(0,p.maxNameChars);let n;
 while(scanned<limit&&(n=walker.nextNode())){
  scanned++;const tag=String(prop(n,'tagName')||'').toLowerCase(),id=attr(n,'id'),name=attr(n,'name');
  if(id){if(id.length<=4096){let row=ids.get(id);if(!row){row={count:0,firstTag:tag};ids.set(id,row);}row.count++;}else overlong++;}
  if(tag==='label'){const target=attr(n,'for');if(target!==null){labelsCount++;if(labels.length<p.maxItems){if(target.length>4096)overlong++;labels.push({for:clip(target),_target:target.length<=4096?target:null});}}}
  if(['input','select','textarea','button','fieldset','object','output','img'].includes(tag)){
   const form=n.form;if(form){for(const [kind,v] of [['id',id],['name',name]])if(v&&names.has(v)){collisionCount++;if(collisions.length<p.maxItems)collisions.push({fieldTag:tag,attribute:kind,identifier:clip(v),identifierTruncated:v.length>p.maxNameChars,formId:clip(attr(form,'id'))});}}
  }
 }
 const truncated=!!n||scanned===limit; // Conservative when the final item happens to equal the budget.
 let duplicateCount=0;const duplicates=[];for(const [id,row] of ids)if(row.count>1){duplicateCount++;if(duplicates.length<p.maxItems)duplicates.push({id:clip(id),idTruncated:id.length>p.maxNameChars,count:row.count,firstTag:row.firstTag});}
 const labelResults=labels.map(({_target,...row})=>{const count=_target===null?null:ids.get(_target)?.count||0;return {...row,forTruncated:_target===null||_target.length>p.maxNameChars,observedIdMatches:count,status:count===null?'identifier-too-long':count>1?'duplicate-target-id':truncated||overlong?'incomplete-scan':count===0?'unresolved-id':'single-id-observed'};});
 return {kind:'dom-hazards',identity:{url:location.href,document:String(performance.timeOrigin)},duplicateIds:duplicates,formNameCollisions:collisions,labels:labelResults,coverage:{scanned,scanLimit:limit,scanTruncated:truncated,overlongIdentifiers:overlong,duplicateIdsObserved:duplicateCount,duplicateItemsTruncated:duplicateCount>duplicates.length,collisionsObserved:collisionCount,collisionItemsTruncated:collisionCount>collisions.length,labelsObserved:labelsCount,labelItemsTruncated:labelsCount>labels.length,scope:'Current main document light DOM only; includes controls associated through form attribute; excludes child frames and shadow roots',meaning:'Observed names, IDs and label references are diagnostic candidates only. A single ID is not proof of a labelable target or accessibility. Form-associated custom elements, dynamic changes, omitted nodes, past-names map and runtime sinks are not covered. No XSS or exploitability conclusion.',trust:'Native prototype access mitigates named property collisions; modified prototypes are not trusted or detected.'}};
}
const integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
export const domHazards057Methods={async inspectDOMHazards(tabId,{scanLimit=5000,maxItems=50,maxNameChars=128}={}){if(!integer(scanLimit,1,20000)||!integer(maxItems,1,200)||!integer(maxNameChars,1,512))throw Error('Invalid DOM hazard bounds');const p={scanLimit,maxItems,maxNameChars};return this.run(await this.targetCode(tabId,`return target.evaluate(p=>(${domHazards057Runtime.toString()})(p,(${domNative057.toString()})()),${scriptValue(p)});`));}};
const int=(minimum,maximum)=>({type:'integer',minimum,maximum});
export const domHazards057Schemas={inspectDOMHazards:{type:'object',additionalProperties:false,properties:{scanLimit:int(1,20000),maxItems:int(1,200),maxNameChars:int(1,512)}}};
