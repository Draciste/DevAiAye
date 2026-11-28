import {createHash} from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest('hex');
const boundedString = (v,n=128) => typeof v==='string' && v.length<=n ? v : null;
const token = v => typeof v==='string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(v) ? v : null;
const mime = v => typeof v==='string' && v.length<=512 && /^[A-Za-z0-9!#$%&'*+.^_`|~-]+\/[A-Za-z0-9!#$%&'*+.^_`|~-]+(?:\s*;[^\r\n]*)?$/.test(v) ? v : null;
const origin = v => { try { const u=new URL(v); return ['http:','https:','ws:','wss:'].includes(u.protocol) ? u.origin : null; } catch { return null; } };
const finite = v => typeof v==='number' && Number.isFinite(v) ? v : null;
const bool = v => typeof v==='boolean' ? v : null;
const limit = (v,def,max,name,min=1) => { const n=v??def; if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(`Invalid ${name}`);return n; };
const tabId = v => Number.isSafeInteger(v)&&v>=0;
const sha256 = v => typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const sourceValid = s => tabId(s?.tabId)&&token(s.generation)!==null&&sha256(s.connectionDocumentHash)&&
 sha256(s.watchHash)&&s.session==='parent-and-forwarded-child';

// Identity is evidence supplied with this one read, not an authenticated signature.
export function traceSourceIdentity(handle) {
 const w=handle?.watch;
 if(!tabId(handle?.tabId)||!boundedString(w?.id,512)||token(w?.generation)===null||!boundedString(w?.connectionDocument,512))return null;
 return {tabId:handle.tabId,generation:w.generation,connectionDocumentHash:digest(w.connectionDocument),watchHash:digest(w.id),session:'parent-and-forwarded-child',basis:'constructed from trace handle at read time; not independently authenticated'};
}

export function explainNetworkTrace(trace,{requestId,maxRequests,maxEvents,maxBytes}={}) {
 if(!trace || trace.kind!=='network-trace-read' || !Array.isArray(trace.entries))throw Error('Expected network-trace-read with entries');
 if(requestId!==undefined && token(requestId)===null)throw Error('Invalid requestId');
 maxRequests=limit(maxRequests,50,1000,'maxRequests');maxEvents=limit(maxEvents,1000,10000,'maxEvents');maxBytes=limit(maxBytes,65536,1048576,'maxBytes',2048);
 const s=trace.source, identity=sourceValid(s);
 const source=identity?{tabId:s.tabId,generation:token(s.generation),connectionDocumentHash:s.connectionDocumentHash,watchHash:s.watchHash,session:s.session,trust:'metadata supplied with trace; not independently authenticated'}:null;
 const reportedBinding=trace.attribution?.claimBinding;
 const claimBinding=['matched-opening-generation','opening-generation-unrecorded','claim-changed'].includes(reportedBinding)?reportedBinding:null;
 const withheldEvents=Number.isSafeInteger(trace.attribution?.withheldEvents)&&trace.attribution.withheldEvents>=0?trace.attribution.withheldEvents:0;
 const out={kind:'network-trace-explanation',source,attribution:{claimBinding},requests:[],orphans:{count:0,reasons:{}},coverage:{complete:false,inputEvents:trace.entries.length,processedEvents:0,skippedByEventLimit:Math.max(0,trace.entries.length-maxEvents),dropped:Number.isSafeInteger(trace.dropped)&&trace.dropped>=0?trace.dropped:null,rejected:Number.isSafeInteger(trace.rejected)&&trace.rejected>=0?trace.rejected:null,withheldEvents,next:trace.next===true,closed:trace.closed===true,reset:trace.reset===true,readAfter:Number.isSafeInteger(trace.readAfter)?trace.readAfter:null,outputTruncated:false},meaning:'Only supplied events from one trace read. Read gaps, uncertain request correlation and output limits are reported separately. Source metadata is supplied with this trace. Network-wide coverage and blocker identity remain unverified.'};
 const groups=new Map(),skipped=new Set(),unsupported={webSocket:0,webTransport:0}; let skippedEvents=0;
 const orphan=reason=>{out.orphans.count++;out.orphans.reasons[reason]=(out.orphans.reasons[reason]||0)+1;};
 const data=trace.entries.slice(0,maxEvents); let lastSeq=Number.isSafeInteger(trace.readAfter)&&trace.readAfter>=0?trace.readAfter:0, orderUncertain=false;
 for(const e of data){
  out.coverage.processedEvents++;
  if(!Number.isSafeInteger(e?.seq)||e.seq!==lastSeq+1)orderUncertain=true;
  if(Number.isSafeInteger(e?.seq))lastSeq=e.seq;
  const p=e?.params,method=e?.method;
  if(typeof method!=='string'||!method.startsWith('Network.'))continue;
  const family=method.startsWith('Network.webSocket')?'webSocket':method.startsWith('Network.webTransport')?'webTransport':null;
  const id=token(family==='webTransport'?p?.transportId:p?.requestId);
  if(requestId!==undefined&&id!==requestId)continue;
  if(!identity){orphan('source-identity-unavailable');continue;}
  if(!id){orphan('request-id-unavailable');continue;}
  if(!e.source||e.source.tabId!==s.tabId || (e.source.sessionId!==undefined && (typeof e.source.sessionId!=='string'||!e.source.sessionId||e.source.sessionId.length>512))){orphan('event-source-unavailable-or-mismatch');continue;}
  if(family){unsupported[family]++;continue;}
  const session=e.source.sessionId===undefined?'parent':`child:${digest(e.source.sessionId)}`;
  const key=JSON.stringify([session,id]); let g=groups.get(key);
  if(!g){if(groups.size>=maxRequests){skipped.add(key);skippedEvents++;continue;}g={requestId:id,session,hops:[],unassigned:[],uncertainty:[]};groups.set(key,g);}
  const phase={seq:Number.isSafeInteger(e.seq)?e.seq:null,event:token(method),timestamp:finite(p.timestamp)};
  if(method==='Network.requestWillBeSent'){
   let prev=g.hops.at(-1);
   if(prev){if(p.redirectResponse && !prev.terminal){prev.state='redirected';prev.httpStatus=finite(p.redirectResponse.status);prev.mimeType=mime(p.redirectResponse.mimeType);prev.timeline.push({...phase,event:'Network.redirectResponse'});prev.terminal=true;}else{prev.uncertainty.push('repeated-request-without-observed-redirect');g.uncertainty.push('repeated-request-without-observed-redirect');}}
   const hop={index:g.hops.length,origin:origin(p.request?.url),method:token(p.request?.method),resourceType:token(p.type),initiatorType:token(p.initiator?.type),state:'pending',httpStatus:null,httpError:null,mimeType:null,cache:{servedFromCache:null,fromDiskCache:null,fromServiceWorker:null,fromPrefetchCache:null},failure:{errorText:null,canceled:null,blockedReason:null,corsError:null},timeline:[phase],uncertainty:[],terminal:false};
   if(p.redirectResponse&&!prev)hop.uncertainty.push('redirect-predecessor-not-observed');
   g.hops.push(hop);continue;
  }
  const hop=g.hops.at(-1);
  // ExtraInfo event ordering can straddle redirect hops; retain without assigning it.
  if(method.endsWith('ExtraInfo')){g.unassigned.push({...phase,reason:'redirect-hop-order-not-established'});continue;}
  if(!hop || hop.terminal){g.unassigned.push({...phase,reason:!hop?'request-phase-not-observed':'phase-after-terminal'});continue;}
  hop.timeline.push(phase);
  if(method==='Network.responseReceived') {const r=p.response||{};hop.httpStatus=finite(r.status);hop.httpError=hop.httpStatus===null?null:hop.httpStatus>=400;hop.mimeType=mime(r.mimeType);hop.cache.fromDiskCache=bool(r.fromDiskCache);hop.cache.fromServiceWorker=bool(r.fromServiceWorker);hop.cache.fromPrefetchCache=bool(r.fromPrefetchCache);}
  else if(method==='Network.requestServedFromCache')hop.cache.servedFromCache=true;
  else if(method==='Network.loadingFinished'){hop.state='completed';hop.terminal=true;}
  else if(method==='Network.loadingFailed'){hop.state='failed';hop.terminal=true;hop.failure={errorText:token(p.errorText),canceled:bool(p.canceled),blockedReason:token(p.blockedReason),corsError:token(p.corsErrorStatus?.corsError)};}
 }
 for(const g of groups.values()){
  if(g.hops.length===0)g.uncertainty.push('request-phase-not-observed');
  if(g.unassigned.length)g.uncertainty.push('unassigned-phases');
  for(const h of g.hops){delete h.terminal;if(h.httpStatus!==null)h.httpError=h.httpStatus>=400;}
  out.requests.push(g);
 }
 const skippedRequests=skipped.size;out.coverage.skippedRequests=skippedRequests;out.coverage.skippedEvents=skippedEvents;
 out.coverage.orderUncertain=orderUncertain;
 out.coverage.readIncomplete=!identity||out.coverage.dropped!==0||out.coverage.rejected!==0||withheldEvents>0||
  trace.next!==false||trace.truncated===true||trace.closed===true||trace.reset===true||out.coverage.readAfter!==0||orderUncertain;
 const unsupportedEvents=unsupported.webSocket+unsupported.webTransport;
 if(unsupportedEvents)out.coverage.unsupportedEventFamilies={state:'unsupported-event-family',events:unsupportedEvents,...unsupported};
 out.coverage.analysisIncomplete=out.coverage.skippedByEventLimit>0||skippedRequests>0||unsupportedEvents>0;
 out.coverage.groupUnassignedEvents=out.requests.reduce((count,group)=>count+group.unassigned.length,0);
 out.coverage.unassignedEvents=out.orphans.count+out.coverage.groupUnassignedEvents;
 for(const g of out.requests){
  if(out.coverage.readIncomplete)g.uncertainty.push('trace-read-may-be-incomplete');
  g.correlation=g.uncertainty.length||g.hops.some(h=>h.uncertainty.length)?'ambiguous':'observed-within-read';
 }
 out.coverage.correlationIncomplete=out.coverage.unassignedEvents>0||out.requests.some(g=>g.correlation==='ambiguous');
 out.coverage.omittedRequestGroups=0;
 out.coverage.incomplete=out.coverage.readIncomplete||out.coverage.correlationIncomplete||out.coverage.analysisIncomplete;
 if(Buffer.byteLength(JSON.stringify(out))>maxBytes && out.requests.length){
  const groups=out.requests;
  out.requests=[];
  out.coverage.outputTruncated=true;
  out.coverage.incomplete=true;
  out.coverage.omittedRequestGroups=groups.length;
  const envelope=Buffer.byteLength(JSON.stringify(out));
  const initialDigits=String(groups.length).length;
  let payload=0;
  for(const group of groups){
   const next=payload+(out.requests.length?1:0)+Buffer.byteLength(JSON.stringify(group));
   const remaining=groups.length-out.requests.length-1;
   if(envelope+next+String(remaining).length-initialDigits>maxBytes)break;
   out.requests.push(group);payload=next;out.coverage.omittedRequestGroups=remaining;
  }
 }
 if(Buffer.byteLength(JSON.stringify(out))>maxBytes)throw Error('Explanation envelope exceeds maxBytes');
 return out;
}
