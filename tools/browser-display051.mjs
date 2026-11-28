export const DEVICE_PIXEL_LIMIT051=40_000_000;
export function assertDevicePixelBudget051(width,height,dpr){
 const observed=width*height*dpr*dpr;
 if(observed>DEVICE_PIXEL_LIMIT051)throw Object.assign(Error('Display exceeds 40 million estimated device pixels'),{
  code:'DISPLAY_PIXEL_LIMIT',dispatch:'not-attempted',effectUnknown:false,
  diagnostic:{fields:['width','height','dpr'],unit:'estimated-device-pixels',limit:DEVICE_PIXEL_LIMIT051,observed}
 });
}

export const DISPLAY_PRESETS=Object.freeze({
 'mobile-small':Object.freeze({width:320,height:568,dpr:1,mode:'mobile'}),
 'mobile-medium':Object.freeze({width:375,height:812,dpr:1,mode:'mobile'}),
 mobile:Object.freeze({width:390,height:844,dpr:1,mode:'mobile'}),
 'mobile-large':Object.freeze({width:425,height:915,dpr:1,mode:'mobile'}),
 tablet:Object.freeze({width:768,height:1024,dpr:1,mode:'mobile'}),
 hd:Object.freeze({width:1280,height:720,dpr:1,mode:'desktop'}),
 laptop:Object.freeze({width:1366,height:768,dpr:1,mode:'desktop'}),
 fhd:Object.freeze({width:1920,height:1080,dpr:1,mode:'desktop'}),
 qhd:Object.freeze({width:2560,height:1440,dpr:1,mode:'desktop'}),
 '4k':Object.freeze({width:3840,height:2160,dpr:1,mode:'desktop'}),
 '8k':Object.freeze({width:7680,height:4320,dpr:1,mode:'desktop'})
});
export function resolveDisplayProfile(o={}){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('Invalid display profile');
 const allowed=['preset','width','height','dpr','mode','orientation','touch','userAgent','acknowledge','acknowledgeReset','expectedDocument','replaceHandle'];
 if(Object.keys(o).some(k=>!allowed.includes(k)))throw Error('Unknown display option');
 if(o.preset!==undefined&&!Object.hasOwn(DISPLAY_PRESETS,o.preset))throw Error('Unknown display preset');
 if(o.preset!==undefined&&(o.width!==undefined||o.height!==undefined))throw Error('Choose a preset or custom dimensions');
 const base=o.preset!==undefined?DISPLAY_PRESETS[o.preset]:{};
 let width=o.width??base.width,height=o.height??base.height,dpr=o.dpr??base.dpr??1,mode=o.mode??base.mode??'desktop';
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>10000||height>10000||typeof dpr!=='number'||!Number.isFinite(dpr)||dpr<0.1||dpr>4)throw Error('Invalid display dimensions or DPR');
 assertDevicePixelBudget051(width,height,dpr);
 if(!['desktop','mobile'].includes(mode))throw Error('Invalid display mode');
 if(o.orientation!==undefined&&!['portrait','landscape'].includes(o.orientation))throw Error('Invalid orientation');
 if(o.orientation==='landscape'&&height>width||o.orientation==='portrait'&&width>height)[width,height]=[height,width];
 const touch=o.touch??(mode==='mobile');if(typeof touch!=='boolean')throw Error('Invalid touch');
 if(o.userAgent!==undefined&&(typeof o.userAgent!=='string'||!o.userAgent.trim()||o.userAgent.length>2048||/[\r\n]/.test(o.userAgent)))throw Error('Invalid userAgent');
 return {preset:o.preset??null,width,height,dpr,mode,touch,estimatedDevicePixels:width*height*dpr*dpr};
}
export const display051Methods={
 displayProfiles(){return {presets:DISPLAY_PRESETS,limits:{maxWidth:10000,maxHeight:10000,maxDpr:4,maxEstimatedDevicePixels:DEVICE_PIXEL_LIMIT051}};},
 async setDisplayProfile(tabId,o={}){const profile=resolveDisplayProfile(o);const changes={viewport:{width:profile.width,height:profile.height,dpr:profile.dpr,mobile:profile.mode==='mobile'},touch:profile.touch};if(o.userAgent!==undefined)changes.userAgent=o.userAgent;
 const result=await this.environmentScenario(tabId,{acknowledge:o.acknowledge,acknowledgeReset:o.acknowledgeReset,expectedDocument:o.expectedDocument,replaceHandle:o.replaceHandle,changes});
 return {...result,profile,warnings:[...(profile.estimatedDevicePixels>=8_000_000?['Large device-pixel budget can make rendering and screenshots expensive.']:[]),...(o.userAgent===undefined&&o.replaceHandle?.changes?.userAgent?['The prior managed userAgent override remains active.']:[])],meaning:'Requested dimensions are emulated CSS device metrics, not the OS window or physical screen; mobile viewport layout can depend on the page viewport meta tag. Observations do not establish prior override configuration. Restore resets managed overrides, not necessarily their original state.'};}
};
const dimension={type:'integer',minimum:1,maximum:10000};
export const displayProfile051Schema={
 type:'object',additionalProperties:false,
 description:'One preset or both dimensions. The runtime applies the compound limit of 40,000,000 estimated device pixels (width × height × dpr²).',
 properties:{
  preset:{enum:Object.keys(DISPLAY_PRESETS)},width:dimension,height:dimension,
  dpr:{type:'number',minimum:0.1,maximum:4},mode:{enum:['desktop','mobile']},
  orientation:{enum:['portrait','landscape']},touch:{type:'boolean'}
 },
 oneOf:[{required:['preset'],not:{anyOf:[{required:['width']},{required:['height']}]}},{required:['width','height'],not:{required:['preset']}}]
};
export const display051Schemas={displayProfiles:{type:'object',properties:{},additionalProperties:false},setDisplayProfile:{
 ...displayProfile051Schema,
 required:['acknowledge','acknowledgeReset','expectedDocument'],
 properties:{...displayProfile051Schema.properties,userAgent:{type:'string',minLength:1,maxLength:2048},acknowledge:{const:true},acknowledgeReset:{const:true},expectedDocument:{type:'string',minLength:1},replaceHandle:{type:'object'}}
}};
