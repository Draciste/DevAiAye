const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
// Selectively classify background declarations. Never reflect paths or manifest values.
export function diagnoseExtensionLifecycle071(input){
 if(!obj(input)||Object.keys(input).some(k=>!['manifest'].includes(k))||!obj(input.manifest))throw Error('Expected manifest object');
 const m=input.manifest,b=m.background, mv=m.manifest_version;
 const version=mv===2||mv===3?mv:null;
 let background='absent',type='unknown',persistent='unknown';const observations=[];
 if(own(m,'background')){
  if(!obj(b)){background='malformed';}
  else{
   background='declared';
   const sw=own(b,'service_worker'),scripts=own(b,'scripts'),page=own(b,'page');
   const forms=Number(sw)+Number(scripts)+Number(page);
   if(forms>1)observations.push('multiple-background-forms');
   if(sw){type=typeof b.service_worker==='string'&&b.service_worker.length>0&&b.service_worker.length<=4096?'service-worker':'malformed-service-worker';}
   else if(scripts){type=Array.isArray(b.scripts)&&b.scripts.length>0&&b.scripts.length<=1000&&b.scripts.every(x=>typeof x==='string'&&x.length>0&&x.length<=4096)?'scripts':'malformed-scripts';}
   else if(page){type=typeof b.page==='string'&&b.page.length>0&&b.page.length<=4096?'page':'malformed-page';}
   else type='unrecognized';
   if(own(b,'persistent'))persistent=typeof b.persistent==='boolean'?String(b.persistent):'malformed';
   if(version===3&&(scripts||page))observations.push('mv3-legacy-background-form');
   if(version===2&&sw)observations.push('mv2-service-worker-form');
   if(version===3&&own(b,'persistent'))observations.push('mv3-persistent-field');
  }
 }
 return {kind:'extension-lifecycle-diagnostic071',source:'caller-supplied manifest',manifestVersion:version,background,type,persistent,observations,meaning:'Selected declaration checks only, not full manifest validation, Chrome support or observed runtime state. An extension service worker can be suspended and restarted; in-memory state alone does not establish durable state. Listener registration and runtime errors require separate runtime evidence.',limits:'No extension was loaded, started or contacted. Paths, permissions, API versions, installability, listeners, and actual worker lifetime are not checked or reflected.'};
}

export const extensionLifecycle071Schema={type:'object',additionalProperties:false,required:['manifest'],properties:{manifest:{type:'object',description:'Caller-supplied manifest; selected background declaration checks only, not comprehensive manifest validation.'}}};
