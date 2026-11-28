// Independent evidence aggregation, inspired by uBO-Scope's domain/outcome view.
// A recorded request or cached response is not proof of a remote wire connection.
import {isIP} from 'node:net';
import {jsonSnapshot086,equalJSONSnapshots086} from './json-equality086.mjs';
const integer=(n,max,name)=>{if(!Number.isSafeInteger(n)||n<1||n>max)throw Error('Invalid '+name);};
const freshCounts=()=>({attempted:0,responseSeen:0,completed:0,failed:0,canceled:0,redirected:0,pending:0,httpErrors:0,diskCache:0,serviceWorker:0,prefetchCache:0,cacheEvent:0,webSocketCreated:0,webSocketClosed:0,webSocketFailed:0});
const failure=r=>{
 if(r.networkKind==='websocket')return 'websocket-reported-error';
 if(r.canceled===true)return 'canceled';
 if(typeof r.blockedReason==='string'&&r.blockedReason)return 'browser-reported-block';
 if(r.corsError||r.corsErrorStatus)return 'browser-reported-cors';
 const code=String(r.errorCode||r.errorText||'');
 if(code==='net::ERR_NAME_NOT_RESOLVED')return 'name-resolution';
 if(/^net::ERR_CERT_[A-Z_]+$/.test(code))return 'certificate';
 if(code==='net::ERR_BLOCKED_BY_CLIENT')return 'client-block-reported';
 if(code==='net::ERR_CONNECTION_REFUSED')return 'connection-refused';
 if(code==='net::ERR_TIMED_OUT'||code==='net::ERR_CONNECTION_TIMED_OUT')return 'timeout';
 return 'unclassified';
};
function addCounts(c,r){c.attempted++;if(r.responseSeen===true)c.responseSeen++;if(r.state==='completed')c.completed++;if(r.state==='failed'||r.state==='websocket-failed')c.failed++;if(r.canceled===true)c.canceled++;if(r.state==='redirected')c.redirected++;if(r.state==='pending'||r.state==='response')c.pending++;if(Number.isFinite(r.status)&&r.status>=400)c.httpErrors++;if(r.fromDiskCache===true)c.diskCache++;if(r.fromServiceWorker===true)c.serviceWorker++;if(r.fromPrefetchCache===true)c.prefetchCache++;if(r.servedFromCache===true)c.cacheEvent++;if(r.networkKind==='websocket'){c.webSocketCreated++;if(r.state==='websocket-closed')c.webSocketClosed++;if(r.state==='websocket-failed')c.webSocketFailed++;}}
function hostFromURL(raw){try{if(typeof raw!=='string'||raw.length>8192)return null;const u=new URL(raw);return ['http:','https:','ws:','wss:'].includes(u.protocol)?u.hostname:null;}catch{return null;}}
export function summarizeNetwork(records,{pageURL,resolver,maxGroups=100,maxBytes=65536,coverage={}}={}){
 if(!Array.isArray(records)||records.length>1000||typeof resolver?.resolve!=='function')throw Error('Bounded observed records and suffix resolver required');integer(maxGroups,1000,'maxGroups');integer(maxBytes,262144,'maxBytes');if(maxBytes<2048)throw Error('maxBytes must allow metadata');
 const resolve=host=>{try{return resolver.resolve(host);}catch{return {hostname:host,registrableDomain:null,known:false,private:false};}};
 const pageHost=hostFromURL(pageURL),page=pageHost?resolve(pageHost):null,groups=new Map(),counts=freshCounts(),failureClasses={},types={},peers=new Set();let skipped=0;
 for(const r of records){if(!r||typeof r!=='object'){skipped++;continue;}const host=hostFromURL(r.url);if(!host){skipped++;continue;}const d=resolve(host);if(!d?.hostname){skipped++;continue;}
  const key=d.known&&d.registrableDomain?d.registrableDomain:d.hostname;let relation='unknown';if(page?.hostname===d.hostname)relation='same-host';else if(page?.registrableDomain&&d.registrableDomain&&page.known&&d.known)relation=page.registrableDomain===d.registrableDomain?'same-registrable-domain':'other-registrable-domain';
  if(!groups.has(key))groups.set(key,{domain:key,suffixKnown:d.known===true,privateSuffix:d.private===true,relation,counts:freshCounts(),hosts:new Set(),resourceTypes:{},timing:{observedHops:0,sumDurationMs:0,maxDurationMs:null}});
  const g=groups.get(key);g.hosts.add(d.hostname);if(g.relation!==relation&&g.relation!=='other-registrable-domain')g.relation=relation==='unknown'?'unknown':'same-registrable-domain';
  addCounts(counts,r);addCounts(g.counts,r);
  if(typeof r.durationSeconds==='number'&&Number.isFinite(r.durationSeconds)&&r.durationSeconds>=0){const ms=r.durationSeconds*1000;if(Number.isFinite(ms)){g.timing.observedHops++;g.timing.sumDurationMs+=ms;g.timing.maxDurationMs=Math.max(g.timing.maxDurationMs??0,ms);}}
  const type=typeof r.type==='string'&&/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(r.type)?r.type:'Other';types[type]=(types[type]||0)+1;g.resourceTypes[type]=(g.resourceTypes[type]||0)+1;
  if(r.state==='failed'||r.state==='websocket-failed'){const k=failure(r);failureClasses[k]=(failureClasses[k]||0)+1;}
  if(typeof r.remoteIPAddress==='string'&&isIP(r.remoteIPAddress))peers.add(r.remoteIPAddress);
 }
 const all=[...groups.values()].sort((a,b)=>b.counts.failed-a.counts.failed||b.counts.httpErrors-a.counts.httpErrors||b.counts.attempted-a.counts.attempted||a.domain.localeCompare(b.domain));
 const selected=all.slice(0,maxGroups).map(g=>({...g,hosts:[...g.hosts].sort()}));let truncated=all.length>selected.length||skipped>0||coverage.next===true||(coverage.dropped??0)>0||coverage.state&&coverage.state!=='observing';
 const out={kind:'network-summary',page:page?{hostname:page.hostname,domain:page.known?page.registrableDomain:null,suffixKnown:page.known===true}:null,counts,failureClasses,resourceTypes:types,distinctObservedDomains:all.length,distinctOtherDomains:all.filter(g=>g.relation==='other-registrable-domain').length,distinctReportedRemoteIPs:peers.size,groups:selected,coverage:{recordCount:records.length,skipped,returnedGroups:selected.length,truncated:!!truncated,complete:false,meaning:'Retained observed request hops only; counters overlap. Response or completion, including cache/service worker, does not prove a new remote wire connection. Other-domain is not a tracker/malicious classification.',limits:['No blocker attribution or DNS/CNAME ownership resolution','No cross-tab/background/global traffic coverage; enabled WebSocket endpoints are target-wide and cannot be assigned to a frame','Suffix grouping is a domain boundary heuristic, not organizational ownership; unknown suffixes keep exact hostnames','Acknowledged, dropped, filtered, earlier and unobserved requests are absent','Cache counters cover only supplied flags/events; absence does not prove no cache','Summed hop durations overlap and are not page elapsed time']}};
 while(Buffer.byteLength(JSON.stringify(out))>maxBytes&&out.groups.length){out.groups.pop();out.coverage.truncated=true;out.coverage.returnedGroups=out.groups.length;}
 if(Buffer.byteLength(JSON.stringify(out))>maxBytes)throw Error('Network summary metadata exceeds maxBytes');return out;
}

export function compareNetworkSummaries(before,after){
 if(before?.kind!=='network-summary'||after?.kind!=='network-summary')throw Error('Two network summaries required');
 const reasons=[];if(!before.page||!after.page||before.page.hostname!==after.page.hostname)reasons.push('page-host-differs');if(before.coverage.truncated||after.coverage.truncated)reasons.push('truncated-input');
 if(!equalJSONSnapshots086(jsonSnapshot086(before.observation?.filters??null),jsonSnapshot086(after.observation?.filters??null)))reasons.push('filter-context-differs');
 if(before.observation?.includeSubframes!==after.observation?.includeSubframes)reasons.push('frame-scope-differs');
 for(const key of ['includeWebSockets','networkOnly','urlDetail'])if(before.observation?.[key]!==after.observation?.[key])reasons.push(key+'-differs');
 if((before.suffixSource?.sha256??null)!==(after.suffixSource?.sha256??null))reasons.push('suffix-snapshot-differs');
 const keys=Object.keys(freshCounts()),delta={};for(const key of keys){if(!Number.isSafeInteger(before.counts?.[key])||!Number.isSafeInteger(after.counts?.[key]))throw Error('Invalid summary counters');delta[key]=after.counts[key]-before.counts[key];}
 const a=new Set(before.groups.map(g=>g.domain)),b=new Set(after.groups.map(g=>g.domain));
 if(before.observation?.filters?.urlConfigured||before.observation?.filters?.prefixConfigured||after.observation?.filters?.urlConfigured||after.observation?.filters?.prefixConfigured)reasons.push('private-url-filters-not-compared');
 return {kind:'network-comparison',reportedContextMatches:reasons.length===0,comparability:'unverified',controlledBenchmark:false,reasons,delta,addedDomains:[...b].filter(x=>!a.has(x)).sort(),removedDomains:[...a].filter(x=>!b.has(x)).sort(),meaning:'Difference between retained observed windows, not a controlled benchmark, blocker score, causal explanation or proof of all traffic. Matching reported context does not prove matching experiment conditions; changing document/cache/actions/network/retention can explain differences.'};
}
