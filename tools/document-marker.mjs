import {visibleTextSource} from './field-runtime.mjs';

// Serialize the predicate into the page callback, not into a locator string.
// No marker input is evaluated as script. Only the provider sees the actual URL.
function documentMarker({expectedOrigin,marker,expectedTitle},visible){
 const nav=performance.getEntriesByType('navigation')[0];
 const sample={route:location.href,timeOrigin:performance.timeOrigin,readyState:document.readyState,
  body:!!document.body,nodes:document.body?.childElementCount??0,
  httpStatus:Number.isInteger(nav?.responseStatus)&&nav.responseStatus>0?nav.responseStatus:null,
  marker:'not-checked',title:'not-checked'};
 if(expectedOrigin&&location.origin!==expectedOrigin)return {...sample,marker:'changed'};
 if(expectedTitle!==undefined){
  const title=document.title;
  sample.title=title.length>4096?'unavailable':!title.trim()?'absent':
    title.trim().replace(/\s+/gu,' ')===expectedTitle?'observed':'mismatch';
 }
 if(!marker)return sample;
 let list;
 try{list=document.querySelectorAll(marker.selector);}
 catch{return {...sample,marker:'invalid-selector'};}
 if(list.length!==1)return {...sample,marker:list.length?'ambiguous':'missing'};
 const probe=visible(list[0],marker.text,'rendered-equals');
 sample.marker=probe.incomplete?'unavailable':!probe.visible?'hidden':probe.matched===true?'observed':'mismatch';
 return sample;
}
export const documentMarkerSource=`arg=>(${documentMarker.toString()})(arg,${visibleTextSource})`;
export const markerSchema={type:'object',required:['selector','text'],additionalProperties:false,properties:{
 selector:{type:'string',minLength:1,maxLength:512,pattern:'\\S'},
 text:{type:'string',minLength:1,maxLength:1024,pattern:'\\S'}}};
