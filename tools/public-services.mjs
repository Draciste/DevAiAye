// Public link hints never cause requests by themselves. One explicitly selected
// public embed can be looked up through a fixed, credential-free provider route.
import {createHash} from 'node:crypto';
import {checkReadOptions} from './read-contract.mjs';
import {scriptValue} from './script-data.mjs';
import {runTargetRead} from './browser-read-failure.mjs';
import {originalClaimGuard083} from './claim-guard083.mjs';
import {documentSurface,surfaceSummary} from './document-surface.mjs';

const idPattern='^[a-zA-Z0-9_-]{11}$';
const digest={type:'string',pattern:'^[a-f0-9]{64}$'};
const fingerprint={type:'object',additionalProperties:false,required:['text','address'],properties:{text:digest,address:digest}};
export const serviceSchemas={
 publicServiceHints:{type:'object',additionalProperties:false,properties:{
  limit:{type:'integer',minimum:1,maximum:32},
  publicVideo:{type:'object',additionalProperties:false,required:['id','confirmPublic'],
   description:'Opt in to one public YouTube oEmbed request. Confirm the ID is public and the additional provider disclosure is appropriate.',
   properties:{id:{type:'string',pattern:idPattern},confirmPublic:{const:true}}},
  shortPublicText:{type:'boolean',description:'Return fingerprints for a bounded, public, rendered body and page address. Do not select private pages.'},
  compareTo:fingerprint
 },allOf:[{if:{required:['compareTo']},then:{properties:{shortPublicText:{const:true}},required:['shortPublicText']}}]}
};

// Serialized into the inspected document. Only selected attributes are read.
function serviceSample({limit,shortPublicText},references){
 const end=performance.now()+120;
 const doc=Document.prototype,el=Element.prototype;
 const w=doc.createTreeWalker.call(document,Reflect.get(doc,'documentElement',document),NodeFilter.SHOW_ELEMENT);
 const base=Reflect.get(Node.prototype,'baseURI',document);
 let scanned=0,node,overflow=false,units=0,textEligible=shortPublicText;
 const items=[];
 while((node=w.nextNode())){
  if(++scanned>6000||performance.now()>=end){overflow=true;break;}
  if(textEligible){
   if(Reflect.get(el,'shadowRoot',node))textEligible=false;
   const children=Reflect.get(Node.prototype,'childNodes',node);
   if(children.length>1000)textEligible=false;
   if(textEligible)for(const c of children){
    if(Reflect.get(Node.prototype,'nodeType',c)===3)units+=c.length;
    if(units>4096||performance.now()>=end){textEligible=false;break;}
   }
  }
  if(!el.matches.call(node,'a[href],link[href],img[src],iframe[src],frame[src]'))continue;
  const raw=el.getAttribute.call(node,el.matches.call(node,'a,link')?'href':'src');
  if(!raw||raw.length>4096)continue;
  let u;
  try{u=new URL(raw,base);}catch{continue;}
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.hostname.length>253)continue;
  const label=(el.getAttribute.call(node,'title')||el.getAttribute.call(node,'aria-label')||'').slice(0,200).trim();
  const youtube=['www.youtube.com','youtube.com','www.youtube-nocookie.com'].includes(u.hostname);
  const match=youtube&&el.matches.call(node,'iframe,frame')&&/^\/embed\/([A-Za-z0-9_-]{11})\/?$/.exec(u.pathname);
  const common={source:Reflect.get(el,'localName',node),host:u.hostname,state:'untested'};
  let item;
  if(match)item={...common,kind:'youtube-embed',id:match[1],label,lookup:!u.search&&!u.hash?'explicit-only':'parameters-present'};
  else{
   const get=k=>[...u.searchParams].filter(([key])=>key.toLowerCase()===k).map(([,value])=>value.toLowerCase());
   const service=get('service'),request=get('request'),format=get('format');
   const family=service.length===1?service[0]:!service.length&&/\/(wms|wmts|wfs)(?:server)?(?:\/|$)/i.exec(u.pathname)?.[1]?.toLowerCase();
   if(['wms','wmts','wfs'].includes(family)){
    const selected=(arr,allowed)=>arr.length===1&&allowed.includes(arr[0])?arr[0]:arr.length?'ambiguous-or-other':'unknown';
    item={...common,kind:family,request:selected(request,['getmap','getcapabilities','gettile','getfeature','getfeatureinfo']),
     format:selected(format,['image/jpeg','image/webp','image/png','text/xml','application/xml'])};
   }
  }
  if(item){
   if(items.length===limit){overflow=true;break;}
   references.add(node);
   items.push({...item,ordinal:items.length+1});
  }
 }
 const body=Reflect.get(doc,'body',document);
 const text=textEligible&&!overflow&&body&&el.checkVisibility?.call(body)&&Reflect.get(HTMLElement.prototype,'innerText',body);
 const rendered=text&&text.length<=4096?text.normalize('NFC').replace(/\s+/gu,' ').trim():null;
 return {items,overflow,scanned,...(rendered?{rendered}:{})};
}

async function smallJson(response){
 if(!response.ok||response.redirected||response.status!==200||
   !/^application\/json(?:$|;)/i.test(response.headers.get('content-type')||'')||
   Number(response.headers.get('content-length'))>65536)throw Error();
 const reader=response.body.getReader(),blocks=[];
 let n=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   if((n+=value.byteLength)>65536)throw Error();
   blocks.push(value);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(blocks)));
 }finally{await reader.cancel().catch(()=>{});}
}

export async function inspectPublicMetadata(items,{id,confirmPublic}={},request=fetch){
 const base={provider:'YouTube',playback:'unverified'};
 if(confirmPublic!==true||typeof id!=='string'||!new RegExp(idPattern).test(id)||
  !items.some(x=>x.kind==='youtube-embed'&&x.id===id&&x.lookup==='explicit-only'&&
   ['www.youtube.com','youtube.com','www.youtube-nocookie.com'].includes(x.host)))
  return {...base,state:'not-requested',reason:'unconfirmed-public-embed'};
 const scoped={...base,id,source:'www.youtube.com/oembed'};
 try{
  const url=new URL('https://www.youtube.com/oembed');
  url.searchParams.set('format','json');
  url.searchParams.set('url','https://www.youtube.com/watch?v='+id);
  const response=await request(url,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
  let payload;
  try{payload=await smallJson(response);}finally{if(!response.bodyUsed)await response.body?.cancel().catch(()=>{});}
  const thumb=URL.parse(payload?.thumbnail_url),path=thumb?.pathname.split('/');
  if(payload?.provider_name!=='YouTube'||payload.type!=='video'||typeof payload.title!=='string'||!payload.title.trim()||
   !payload.title.isWellFormed()||payload.title.length>512||!thumb||thumb.protocol!=='https:'||thumb.host!=='i.ytimg.com'||
   thumb.username||thumb.password||!['vi','vi_webp'].includes(path[1])||path[2]!==id||!path[3])
   return {...scoped,state:'identity-or-metadata-unverified'};
  return {...scoped,state:'metadata-observed',title:payload.title,identity:'request ID and thumbnail path',trust:'untrusted title'};
 }catch{return {...scoped,state:'unavailable'};}
}

const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
export const serviceMethods={
 async publicServiceHints(tabId,options={}){
  checkReadOptions('publicServiceHints',serviceSchemas.publicServiceHints,options);
  const guard=originalClaimGuard083(this,tabId);
  const {limit=16,shortPublicText=false,compareTo,publicVideo}=options;
  const body=`const before=await readTrustedTarget();
   const sample=await target.evaluate(args=>{
    // Two bounded passes can see different nodes. Count their union in this
    // evaluation by element identity, without returning DOM handles or URLs.
    const references=new Set();
    const hits=(${serviceSample.toString()})(args,references);
    const surface=(${documentSurface.toString()})({onServiceCandidate:node=>references.delete(node)});
    return {hits,surface,overlap:hits.items.length-references.size};
   },${scriptValue({limit,shortPublicText})});
   const after=await readTrustedTarget();
   return before.document===after.document&&before.url===after.url?
    {...sample,...(sample.hits.rendered&&before.url.length<=16384?{address:before.url}:{})}:null;`;
  const raw=await runTargetRead(this,tabId,body,{sensitiveCode:true,admissionGuard:guard.check,timeoutMs:8000},{trustedDocument:true});
  guard.check();
  if(!Array.isArray(raw?.hits?.items)||raw.hits.items.length>limit)
   return {kind:'public-service-hints',state:'document-or-route-changed',request:'not-issued'};
  const {items,overflow,scanned,rendered}=raw.hits;
  const surface=surfaceSummary(raw.surface);
  const surfaceScan=surface?.counts.serviceCandidates,overlap=raw.overlap;
  if(Number.isInteger(surfaceScan)&&Number.isInteger(overlap)&&overlap>=0&&overlap<=Math.min(items.length,surfaceScan)){
   surface.serviceCounts={surfaceScan,returned:items.length,overlap};
   surface.counts.serviceCandidates=surfaceScan+items.length-overlap;
   if(surface.counts.serviceCandidates)surface.next=items.length?
    'Verify the selected reference and its actual response separately. Check list and page coverage before ruling out other references.':
    'No supported match in the sampled references. Inspect the element and its scope before drawing a conclusion.';
   surface.scope+=' Service candidates include returned references outside the surface scan. Check both states for truncation.';
  }
  const hints={kind:'public-service-hints',state:overflow?'partial':'observed',items,scanned,surface,
   meaning:'Current DOM references only. Verify each public service, layer, document and target independently. No playback test.'};
  if(shortPublicText){
   if(typeof rendered==='string'&&rendered.length<=4096&&rendered.trim()&&typeof raw.address==='string'&&!overflow){
    const sample={text:hash(rendered),address:hash(raw.address)};
    hints.shortText={sample,units:rendered.length,scope:'Rendered body NFC with whitespace collapsed, excluding framed documents.',
     ...(compareTo?{sameAddress:sample.address===compareTo.address,sameText:sample.text===compareTo.text,
      interpretation:'Repeated text can be legitimate. Check the intended content and time of observation separately.'}:{})};
   }else hints.shortText={state:'unavailable-or-out-of-bounds'};
  }
  if(publicVideo)hints.oEmbed=await inspectPublicMetadata(items,publicVideo);
  guard.check();
  return hints;
 }
};
