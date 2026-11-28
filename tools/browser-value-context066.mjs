// Explicit, on-demand observations. Page APIs may throw, be modified, or misreport.
export function valueEnvironmentRuntime066(){
 const safe=(fn,check)=>{try{const value=fn();return check(value)?{state:'observed',value}:{state:'unknown'};}catch{return {state:'unknown'};}};
 const string=v=>typeof v==='string'&&v.length<=128,finite=v=>typeof v==='number'&&Number.isFinite(v);
 // Identity is a continuity precondition, not ordinary optional metadata.
 const origin=performance.timeOrigin,url=location.href;
 if(!finite(origin)||typeof url!=='string'||url.length>8192)throw Error('Frame identity unavailable');
 const frame={document:String(origin),url};
 const intl=key=>safe(()=>new Intl.DateTimeFormat().resolvedOptions()[key],string);
 const now=safe(()=>Date.now(),v=>finite(v)&&Math.abs(v)<=8640000000000000);
 const observedAt=now.state==='observed'?safe(()=>new Date(now.value).toISOString(),string):{state:'unknown'};
 const offset=now.state==='observed'?safe(()=>new Date(now.value).getTimezoneOffset(),finite):{state:'unknown'};
 const languages=safe(()=>{const a=navigator.languages;if(!Array.isArray(a)||a.length>32)return null;const r=[];for(let i=0;i<a.length;i++){const v=a[i];if(!string(v))return null;r.push(v);}return r;},Array.isArray);
 return {frame,browser:{navigator:{language:safe(()=>navigator.language,string),languages},intl:{locale:intl('locale'),timeZone:intl('timeZone'),calendar:intl('calendar'),numberingSystem:intl('numberingSystem')},clock:{observedAt,unixMilliseconds:now,timezoneOffsetMinutes:offset,performanceNowMilliseconds:safe(()=>performance.now(),finite),performanceTimeOriginUnixMilliseconds:{state:'observed',value:origin}},viewport:{widthCSSpx:safe(()=>innerWidth,v=>finite(v)&&v>=0),heightCSSpx:safe(()=>innerHeight,v=>finite(v)&&v>=0),devicePixelRatio:safe(()=>devicePixelRatio,v=>finite(v)&&v>0)}}};
}
function hostEnvironment066(){
 const safe=(fn,check)=>{try{const value=fn();return check(value)?{state:'observed',value}:{state:'unknown'};}catch{return {state:'unknown'};}};
 const string=v=>typeof v==='string'&&v.length<=128,finite=v=>typeof v==='number'&&Number.isFinite(v),intl=key=>safe(()=>new Intl.DateTimeFormat().resolvedOptions()[key],string);
 const now=safe(()=>Date.now(),v=>finite(v)&&Math.abs(v)<=8640000000000000);
 return {intl:{locale:intl('locale'),timeZone:intl('timeZone'),calendar:intl('calendar'),numberingSystem:intl('numberingSystem')},clock:{observedAt:now.state==='observed'?safe(()=>new Date(now.value).toISOString(),string):{state:'unknown'},unixMilliseconds:now,timezoneOffsetMinutes:now.state==='observed'?safe(()=>new Date(now.value).getTimezoneOffset(),finite):{state:'unknown'},performanceNowMilliseconds:safe(()=>performance.now(),finite),performanceTimeOriginUnixMilliseconds:safe(()=>performance.timeOrigin,finite)}};
}
function options066(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||![Object.prototype,null].includes(Object.getPrototypeOf(input)))throw Error('Invalid value environment options');
 const keys=Reflect.ownKeys(input);if(keys.length>1||keys.some(k=>k!=='frameIndex'))throw Error('Invalid value environment options');
 const d=Object.getOwnPropertyDescriptor(input,'frameIndex');if(d&&!Object.hasOwn(d,'value'))throw Error('Invalid value environment options');
 const frameIndex=d?d.value:0;if(!Number.isSafeInteger(frameIndex)||frameIndex<0||frameIndex>99)throw Error('Invalid frame index');return {frameIndex};
}
export const valueEnvironment066Methods={async valueEnvironment066(tabId,input={}){
 const o=options066(input),lease=this.leases?.get(tabId);if(!lease)throw Error('Active claimed tab required');
 const before=await this.identity(tabId);
 const result=await this.run(await this.targetCode(tabId,`const f=target.frames()[${o.frameIndex}];if(!f)throw Error('Selected frame unavailable');const r=await f.evaluate(${valueEnvironmentRuntime066.toString()});if(target.frames()[${o.frameIndex}]!==f)throw Error('Selected frame changed');const now=await f.evaluate(()=>({document:String(performance.timeOrigin),url:location.href}));if(now.document!==r.frame.document||now.url!==r.frame.url)throw Error('Selected frame changed');return r;`));
 const after=await this.identity(tabId);if(this.leases.get(tabId)!==lease||before.document!==after.document||before.url!==after.url)throw Error('Document or lease changed');
 return {kind:'value-environment066',source:{tabId,frameIndex:o.frameIndex,mainDocument:before.document,frameDocument:result.frame.document,frameURL:result.frame.url},browser:result.browser,host:hostEnvironment066(),limits:'Environment observations are not source-author locale, zone, calendar or unit conventions. Browser and host clocks are separate, not an atomic synchronized sample; page APIs may be modified. CSS pixels are not screenshot raster pixels. Date timezoneOffsetMinutes uses UTC minus local.'};
}};
export const valueEnvironment066Schemas={valueEnvironment066:{type:'object',additionalProperties:false,properties:{frameIndex:{type:'integer',minimum:0,maximum:99}}}};

