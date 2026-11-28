import {parseJSON066} from './data-boundary066.mjs';
const maxBodyBytes=524288;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fail=message=>{throw Object.assign(Error('Unsupported or incomplete form body: '+message),{code:'FORM_BODY_UNSUPPORTED'});};
const plain=s=>typeof s==='string'&&s.isWellFormed()&&!/[\u0000\ufffd]/.test(s);
const decode=s=>{try{return decodeURIComponent(s.replace(/\+/g,' '));}catch{fail('invalid percent encoding or UTF-8');}};
const encode=s=>new URLSearchParams([['',s]]).toString().slice(1);
const json=s=>parseJSON066(s,{maxBytes:524288,maxNodes:20000,maxDepth:32,phase:'parse'});
function ptrParts(p){if(!/^\/(?:[^/~]|~[01])+(?:\/(?:[^/~]|~[01])+)*$/.test(p))fail('JSON variable pointer required');const ks=p.slice(1).split('/').map(x=>x.replace(/~1/g,'/').replace(/~0/g,'~'));if(ks.some(x=>['__proto__','prototype','constructor'].includes(x)))fail('invalid JSON pointer');return ks;}
function own(o,k){return (obj(o)||Array.isArray(o)&&/^(?:0|[1-9]\d*)$/.test(k))&&Object.hasOwn(o,k);}
function traverse(root,p,value,write=false){const keys=ptrParts(p);let v=root;for(const k of keys.slice(0,-1)){if(!own(v,k))fail('JSON field variable path unavailable');v=v[k];}const k=keys.at(-1);if(!own(v,k))fail('JSON field variable path unavailable');if(v[k]!==null&&!['string','number','boolean'].includes(typeof v[k]))fail('JSON variable is not scalar');if(write)v[k]=value;return v[k];}
export function formPath070(p){if(typeof p!=='string'||p.length>512)return null;let m=/^form:(0|[1-9]\d{0,3})$/.exec(p);if(m)return {index:Number(m[1]),kind:'field'};m=/^form-json:(0|[1-9]\d{0,3}):(\/.+)$/.exec(p);if(!m)return null;try{ptrParts(m[2]);return {index:Number(m[1]),kind:'json',pointer:m[2]};}catch{return null;}}
export function formBody070(req){
 const ct=Object.entries(req.headers||{}).filter(([k])=>k.toLowerCase()==='content-type');if(ct.length!==1)return null;const type=ct[0][1];if(typeof type!=='string')fail('invalid content type');
 const url=/^application\/x-www-form-urlencoded(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i.test(type);
 const multi=/^multipart\/form-data\s*;\s*boundary\s*=\s*(?:"([0-9A-Za-z'()+_,.\/:=? -]{1,70})"|([0-9A-Za-z'+_.-]{1,70}))\s*$/i.exec(type);
 if(!url&&!multi){if(/^\s*(?:multipart\/form-data|application\/x-www-form-urlencoded)\b/i.test(type))fail('content type, boundary or charset not supported');return null;}
 const raw=req.postData;if(!plain(raw)||Buffer.byteLength(raw,'utf8')>maxBodyBytes)fail('missing, non-text or oversized body');
 if(req.postDataEntries!==undefined){
  const supplied=req.postDataEntries;
  if(!Array.isArray(supplied)||!supplied.length||supplied.length>4096)fail('incomplete body entries');
  const rawBytes=Buffer.from(raw,'utf8');let offset=0;
  for(const entry of supplied){
   const bytes=entry?.bytes;
   if(!obj(entry)||typeof bytes!=='string'||bytes.length>4*Math.ceil((rawBytes.length-offset)/3)||bytes.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(bytes))fail('incomplete body entries');
   const part=Buffer.from(bytes,'base64');
   if(part.toString('base64')!==bytes||part.length>rawBytes.length-offset||!part.equals(rawBytes.subarray(offset,offset+part.length)))fail('body bytes differ from text');
   offset+=part.length;
  }
  if(offset!==rawBytes.length)fail('body bytes differ from text');
 }
 if(url){const entries=[];let pos=0;while(pos<=raw.length){const next=raw.indexOf('&',pos),end=next<0?raw.length:next,part=raw.slice(pos,end);if(part){const eq=part.indexOf('='),name=eq<0?part:part.slice(0,eq),v=eq<0?'':part.slice(eq+1),decoded=decode(v);if(!plain(decode(name))||!plain(decoded))fail('non-text field');entries.push({name,value:decoded,start:eq<0?end:pos+eq+1,end,bare:eq<0});if(entries.length>1000)fail('too many fields');}if(next<0)break;pos=next+1;}return {kind:'urlencoded',raw,entries};}
 const boundary=multi[1]??multi[2];if(boundary.endsWith(' '))fail('invalid boundary');const marker='--'+boundary;if(!raw.startsWith(marker+'\r\n'))fail('missing opening boundary');let pos=marker.length+2,entries=[];
 while(true){if(entries.length>=1000)fail('too many parts');const headEnd=raw.indexOf('\r\n\r\n',pos);if(headEnd<0||headEnd-pos>8192)fail('part headers incomplete');const lines=raw.slice(pos,headEnd).split('\r\n');if(lines.length<1||lines.length>2)fail('unsupported part headers');const d=/^content-disposition:\s*form-data\s*;\s*name="([^"\\\r\n]*)"\s*$/i.exec(lines[0]);if(!d||!plain(d[1]))fail('file, ambiguous disposition or unsupported part');if(lines.length===2&&!/^content-type:\s*text\/plain(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?\s*$/i.test(lines[1]))fail('non-text part or unsupported headers');const start=headEnd+4;let end=raw.indexOf('\r\n'+marker,start);if(end<0)fail('missing closing boundary');const next=end+2+marker.length,suffix=raw.slice(next,next+2);if(suffix!=='\r\n'&&suffix!=='--')fail('ambiguous boundary in field');const value=raw.slice(start,end);if(!plain(value))fail('non-text field');entries.push({name:d[1],value,start,end});if(suffix==='--'){if(!['','\r\n'].includes(raw.slice(next+2)))fail('multipart epilogue or incomplete boundary');break;}pos=next+2;}
 return {kind:'multipart',raw,boundary,entries};
}
export function validateFormPath070(form,spec){const p=formPath070(spec);if(!p||!form?.entries[p.index])fail('selected form field unavailable');if(p.kind==='json')traverse(json(form.entries[p.index].value),p.pointer);return p;}
export function patchForm070(form,patches){const changes=new Map(),paths=new Set();if(!Array.isArray(patches)||patches.length>1000)fail('invalid replacement set');for(const patch of patches){if(paths.has(patch.path))fail('duplicate replacement path');paths.add(patch.path);const p=validateFormPath070(form,patch.path),existing=changes.get(p.index);if(p.kind==='field'){if(typeof patch.value!=='string'||!plain(patch.value)||Buffer.byteLength(patch.value)>maxBodyBytes||existing)fail('field replacement must be one unambiguous text value');changes.set(p.index,{kind:'field',value:patch.value});}else{if(existing?.kind==='field')fail('overlapping field patches');const item=existing??{kind:'json',value:json(form.entries[p.index].value)};const v=patch.value;if(v!==null&&!(typeof v==='boolean'||Number.isFinite(v)||plain(v)&&Buffer.byteLength(v)<=maxBodyBytes))fail('JSON replacement must be a bounded scalar');traverse(item.value,p.pointer,v,true);changes.set(p.index,item);}}
 if(!changes.size)return form.raw;const replacement=(entry,index)=>{const x=changes.get(index);if(!x)return null;const v=x.kind==='json'?JSON.stringify(x.value):x.value;if(!plain(v)||form.kind==='multipart'&&v.includes('\r\n--'+form.boundary))fail('replacement collides with boundary');return v;};
 const chunks=[];let at=0,bytes=0;
 const append=(value)=>{bytes+=Buffer.byteLength(value);if(bytes>maxBodyBytes)fail('patched body exceeds byte limit');chunks.push(value);};
 for(let i=0;i<form.entries.length;i++){
  const e=form.entries[i],v=replacement(e,i);
  if(v===null)continue;
  append(form.raw.slice(at,e.start));
  append(form.kind==='urlencoded'?(e.bare?'=':'')+encode(v):v);
  at=e.end;
 }
 append(form.raw.slice(at));
 return chunks.join('');
}
