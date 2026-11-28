// Serialized by the existing Playwright routes. Keep the observer self-contained.
export function visualGeometry084() {
 const viewport=globalThis.visualViewport;
 return {width:innerWidth,height:innerHeight,x:scrollX,y:scrollY,dpr:devicePixelRatio,
  scale:viewport?.scale??1,left:viewport?.offsetLeft??0,top:viewport?.offsetTop??0};
}

const geometryKeys=['width','height','x','y','dpr','scale','left','top'];
const field = {type:'number'};
const object = properties => ({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
export const visualInput084Schema=object({
 version:{const:1},tabId:{type:'string',minLength:1,maxLength:120},
 document:{type:'string',minLength:1,maxLength:200},url:{type:'string',minLength:1,maxLength:8192},
 geometry:object(Object.fromEntries(geometryKeys.map(key=>[key,field]))),
 clip:object({x:field,y:field,width:field,height:field}),
 pixels:object({width:{type:'integer',minimum:1},height:{type:'integer',minimum:1}}),
 units:{enum:['css','device']}
});

function validFields(value, expected) {
 return value && typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===expected.length&&
  expected.every(key=>Object.hasOwn(value,key));
}

function supported(geometry, clip, pixels, units) {
 if(!validFields(geometry,geometryKeys) || !geometryKeys.every(key=>Number.isFinite(geometry[key])) ||
    geometry.scale!==1 || geometry.left!==0 || geometry.top!==0 || geometry.dpr<=0 ||
    !validFields(clip,['x','y','width','height']) || !Object.values(clip).every(Number.isSafeInteger) ||
    clip.x<0||clip.y<0||clip.width<1||clip.height<1||clip.x+clip.width>geometry.width||clip.y+clip.height>geometry.height ||
    !validFields(pixels,['width','height'])||!Object.values(pixels).every(value=>Number.isSafeInteger(value)&&value>0) ||
    !['css','device'].includes(units)) return false;
 const scale=units==='css'?1:geometry.dpr;
 return pixels.width===clip.width*scale && pixels.height===clip.height*scale;
}

export function visualInputReceipt084({tabId,identity,geometry,clip,pixels,units}) {
 if(typeof identity?.document!=='string'||!identity.document||typeof identity.url!=='string'||!identity.url||
    identity.document.length>200||identity.url.length>8192||!supported(geometry,clip,pixels,units)) return null;
 return {version:1,tabId:String(tabId),document:identity.document,url:identity.url,geometry,clip,pixels,units};
}

export function mapVisualInput084(receipt,tabId,points) {
 if(!validFields(receipt,Object.keys(visualInput084Schema.properties))||receipt.version!==1||
    receipt.tabId!==String(tabId)||typeof receipt.document!=='string'||!receipt.document||receipt.document.length>200||
    typeof receipt.url!=='string'||!receipt.url||receipt.url.length>8192||
    !supported(receipt.geometry,receipt.clip,receipt.pixels,receipt.units)) {
  throw Object.assign(new Error('Capture geometry is unavailable or belongs to another tab.'),{code:'VISUAL_INPUT_UNAVAILABLE'});
 }
 const {clip,pixels}=receipt;
 return points.map(({x,y})=>{
  if(x<0||y<0||x>=pixels.width||y>=pixels.height) throw new RangeError('Point is outside the captured PNG.');
  return {x:clip.x+x*clip.width/pixels.width,y:clip.y+y*clip.height/pixels.height};
 });
}
