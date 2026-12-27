// File metadata and selected decode are separate evidence. Keep the original
// decimal duration from ffprobe; scaling in base ten preserves inclusive edges.
function decimal(value){
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const s=String(value).trim();
 if(s.length>128)return null;
 const m=/^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,4}))?$/.exec(s);
 if(!m||Math.abs(Number(m[4]??0))>1000)return null;
 const digits=m[1]+m[2]+(m[3]??'');
 return {n:BigInt(digits),power:Number(m[4]??0)-(m[3]?.length??0)};
}
function within(actual,expected,tolerance){
 const parts=[actual,expected,tolerance].map(decimal);
 if(parts.includes(null)||parts[0].n<0n)return false;
 const unit=Math.min(...parts.map(p=>p.power));
 const [a,e,t]=parts.map(p=>p.n*10n**BigInt(p.power-unit));
 return a>=e-t&&a<=e+t;
}
const fields={
 video:['width','height','codec_name','pix_fmt','color_space','color_transfer','color_primaries'],
 audio:['codec_name','sample_rate','channels','channel_layout'],
 subtitle:['codec_name']
};
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const text=x=>typeof x==='string'&&x.trim().length>0;
const equal=(s,k,v)=>s!=null&&Object.hasOwn(s,k)&&s[k]!=null&&
 (k==='sample_rate'||k==='channels'?String(s[k])===String(v):s[k]===v);
function validateRule(rule,type,selected){
 if(!record(rule)||!Object.hasOwn(fields,type))throw Error('Invalid expected media stream');
 for(const [key,value] of Object.entries(rule)){
  if(selected&&key==='type')continue;
  if(selected&&key==='index'&&natural(value))continue;
  if(selected&&key==='requireDecoded'&&typeof value==='boolean')continue;
  if(selected&&key==='language'&&text(value))continue;
  if(!fields[type].includes(key))throw Error('Unknown/invalid expected stream field');
  if(['channels','width','height','sample_rate'].includes(key)){
   if(!natural(value)&&!(['channels','sample_rate'].includes(key)&&typeof value==='string'&&/^\d+$/.test(value)))
    throw Error('Invalid expected stream quantity');
  }else if(!text(value))throw Error('Invalid expected stream value');
 }
}
export function validateMediaExpectation(expected){
 const allowed=['format','duration','durationTolerance','videoTracks','audioTracks','subtitleTracks','video','audio','languages','streams'];
 if(!record(expected)||Object.keys(expected).some(k=>!allowed.includes(k)))throw Error('Unknown expected media field');
 if(expected.format!==undefined&&!text(expected.format))throw Error('Invalid expected media field');
 for(const key of ['duration','durationTolerance']){
  if(expected[key]!==undefined&&(expected.duration===undefined||!Number.isFinite(expected[key])||expected[key]<0))throw Error('Invalid expected duration');
 }
 for(const type of Object.keys(fields)){
  const n=expected[type+'Tracks'];
  if(n!==undefined&&!natural(n))throw Error('Invalid expected track count');
  if(expected[type]!==undefined)validateRule(expected[type],type,false);
 }
 if(expected.languages!==undefined&&(!Array.isArray(expected.languages)||expected.languages.some(x=>!text(x))))throw Error('Invalid expected languages');
 if(expected.streams!==undefined){
  if(!Array.isArray(expected.streams)||!expected.streams.length||expected.streams.length>256)throw Error('Expected streams must contain 1-256 rules');
  for(const s of expected.streams)validateRule(s,s?.type,true);
 }
}
export function compareMediaExpectation(info,expected={},decode={}){
 validateMediaExpectation(expected);
 const differences=[],streams=info.streams??[],format=info.format??{},witnesses=[];
 const decoded=new Set(decode.state==='selected-decode-complete'?decode.streamIndices:[]);
 const multiplicity=new Map();
 for(const s of streams)multiplicity.set(s.index,(multiplicity.get(s.index)??0)+1);
 if((1+streams.length)*(1+(expected.languages?.length??0)+(expected.streams?.length??0))>1000000)
  throw Error('Media expectation comparison budget exceeded');
 const indices=rows=>rows.map(s=>s.index).filter(natural);
 const add=(field,actual,wanted)=>differences.push({field,actual:actual??null,wanted});
 if(expected.format&&!(format.format_name||'').split(',').includes(expected.format))add('format',format.format_name,expected.format);
 if(expected.duration!==undefined&&!within(format.duration,expected.duration,expected.durationTolerance??0.1))
  add('duration',format.duration,expected.duration);
 for(const type of Object.keys(fields)){
  const rows=streams.filter(s=>s.codec_type===type),first=rows[0],name=type+'Tracks';
  if(expected[name]!==undefined){
   if(rows.length!==expected[name])add(name,rows.length,expected[name]);
   witnesses.push({field:name,indices:indices(rows)});
  }
  for(const [key,value] of Object.entries(expected[type]??{})){
   const field=type+'.'+key,matched=equal(first,key,value);
   if(!matched)add(field,first?.[key],value);
   witnesses.push({field,indices:matched?indices([first]):[],basis:'first-of-type'});
  }
 }
 for(const language of expected.languages??[]){
  const hits=streams.filter(s=>s.tags?.language===language);
  if(!hits.length)add('language',null,language);
  witnesses.push({field:'language',language,indices:indices(hits),basis:'any-stream'});
 }
 const rules=expected.streams??[];
 let unverified=false;
 for(const [i,rule] of rules.entries()){
  const field='streams['+i+']';
  const candidates=streams.filter(s=>s.codec_type===rule.type&&(rule.index===undefined||rule.index===s.index));
  const qualified=candidates.filter(s=>fields[rule.type].every(k=>!Object.hasOwn(rule,k)||equal(s,k,rule[k]))&&
    (rule.language===undefined||s.tags?.language===rule.language));
  const hits=qualified.filter(s=>!rule.requireDecoded||decoded.has(s.index));
  const known=hits.filter(s=>natural(s.index)&&multiplicity.get(s.index)===1);
  if(!qualified.length)add(field,indices(candidates),rule);
  else if(!known.length)unverified=true;
  witnesses.push({field,indices:indices(known),metadataIndices:indices(qualified),basis:'same-stream',
    state:known.length?'matched':!qualified.length?'mismatch':!hits.length?'decode-unverified':'index-unverified'});
 }
 const count=['format','duration'].filter(k=>expected[k]!==undefined).length+witnesses.length;
 const state=!count?'not-specified':differences.length?'mismatch':unverified?'unverified':'matched-selected-fields';
 return {state,differences,witnesses,meaning:'Legacy audio and video use the first stream of each type. Languages are independent across all streams. Each streams rule binds one stream and only requireDecoded binds its decode. Metadata cannot authenticate content or editorial intent.'};
}
