import {scriptValue} from './script-data.mjs';
import {randomUUID,createHash} from 'node:crypto';

const bounded=(s,n=65536)=>typeof s==='string'&&Buffer.byteLength(s)<=n;
const originOf=url=>{const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.origin!==url)throw Error('Exact HTTP(S) origin required');return u.origin;};
const err=(code,message)=>Object.assign(Error(message),{code});

// This manager is deliberately bound to one explicitly supplied Playwright Page.
// It never enumerates contexts, exports authentication state, or owns other routes.
export function createTestState(page,{now=Date.now}={}) {
 if(!page||typeof page.evaluate!=='function')throw Error('Playwright page required');
 const rules=new Map(),owned=new Map(),storageQueues=new Map();
 const serialStorage=(id,fn)=>{const prior=storageQueues.get(id)||Promise.resolve();const current=prior.catch(()=>{}).then(fn);storageQueues.set(id,current);return current.finally(()=>{if(storageQueues.get(id)===current)storageQueues.delete(id);});};
 const checkOrigin=origin=>{originOf(origin);if(new URL(page.url()).origin!==origin)throw err('ORIGIN_MISMATCH','Selected page does not match requested origin');};
 const reap=async()=>{for(const [id,r] of rules)if(!r.installing&&now()>=r.expiresAt)await removeMock(id);};
 async function removeMock(id){const r=rules.get(id);if(!r)throw err('UNKNOWN_HANDLE','Owned rule not found');if(r.installing)await r.installing.catch(()=>{});await page.unroute(r.matcher,r.handler);clearTimeout(r.timer);rules.delete(id);return {removed:true,id,hits:r.hits};}
 return {
  async startMock(options={}){
   testStateValidate('startTestMock',options);const {url,method='GET',status=200,body='',contentType='text/plain',delayMs=0,ttlMs=60000}=options;
   await reap();const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash||!['GET','HEAD'].includes(method)||!Number.isInteger(status)||status<100||status>599||!bounded(body)||!bounded(contentType,256)||!Number.isInteger(delayMs)||delayMs<0||delayMs>30000||!Number.isInteger(ttlMs)||ttlMs<1||ttlMs>3600000)throw Error('Invalid scoped mock');
   if(rules.size>=32)throw Error('Mock limit reached');if([...rules.values()].some(r=>r.url===u.href&&r.method===method))throw Error('Duplicate owned rule');
   if(!bounded(u.href,8192))throw Error('URL too long');const id=randomUUID(),matcher=target=>target.href===u.href,r={id,url:u.href,method,expiresAt:now()+ttlMs,hits:0,matcher};
   r.handler=async route=>{if(route.request().method()!==method){await route.fallback();return;}r.hits++;if(delayMs)await new Promise(resolve=>setTimeout(resolve,delayMs));await route.fulfill({status,body:method==='HEAD'?'':body,contentType});};
   rules.set(id,r);
   r.installing=Promise.resolve().then(()=>page.route(matcher,r.handler));
   try{await r.installing;}
   catch(cause){
    let removed=false;try{await removeMock(id);removed=true;}catch{}
    const e=cause instanceof Error?cause:Error('Mock registration failed',{cause});
    if(!removed){e.mockId=id;e.effectUnknown=true;}
    throw e;
   }finally{
    r.installing=null;
    if(rules.get(id)===r){r.timer=setTimeout(()=>{removeMock(id).catch(()=>{});},Math.max(0,r.expiresAt-now()));r.timer.unref?.();}
   }
   return {id,expiresAt:r.expiresAt,scope:'one page and exact URL; GET or HEAD',coverage:'Service workers and cache can affect interception; no complete-traffic guarantee'};
  },
  async listMocks(){await reap();return [...rules.values()].map(({id,method,expiresAt,hits})=>({id,method,expiresAt,hits}));},
  async removeMock(id){return removeMock(id);},
  async close(){const results=[];for(const id of [...rules.keys()]){try{results.push(await removeMock(id));}catch{results.push({id,removed:false});}}return {results};},
  async storage(options={}){
   testStateValidate('testStorage',options);const {origin,area='local',operation,key,value}=options;
   checkOrigin(origin);if(!['local','session'].includes(area)||!['get','set','remove','cleanup'].includes(operation)||!bounded(key,1024)||!key)throw Error('Invalid storage request');
   if(operation==='set'&&!bounded(value))throw Error('Invalid storage value');const id=JSON.stringify([origin,area,key]);
   return serialStorage(id,async()=>{
   checkOrigin(origin);const record=owned.get(id);if(record?.unknown&&operation!=='get')throw err('STORAGE_EFFECT_UNKNOWN','Prior storage operation outcome is unknown; cleanup unavailable');
   if(operation==='cleanup'&&!record)throw err('NOT_OWNED','No owned storage change');
   let out;try{out=await page.evaluate(({origin,area,operation,key,value,record})=>{
    if(location.origin!==origin)throw Error('Origin changed');const store=area==='local'?localStorage:sessionStorage;const previous=store.getItem(key);
    if(operation==='get')return {present:previous!==null,value:previous};
    if(operation==='cleanup'){if(previous!==record.written)return {state:'changed-externally'};if(record.previous===null)store.removeItem(key);else store.setItem(key,record.previous);return {state:'restored'};}
    if(operation==='set')store.setItem(key,value);else store.removeItem(key);return {previous};
   },{origin,area,operation,key,value,record});
    const valid=out&&typeof out==='object'&&(operation==='get'?typeof out.present==='boolean'&&(out.present?typeof out.value==='string':out.value===null):operation==='cleanup'?['restored','changed-externally'].includes(out.state):out.previous===null||typeof out.previous==='string');
    if(!valid)throw Error('Invalid storage response');
   }catch(cause){if(operation!=='get'){owned.set(id,{unknown:true});const e=cause instanceof Error?cause:Error('Storage operation failed',{cause});e.effectUnknown=true;throw e;}throw cause;}
   if(operation==='get')return {present:out.present,value:out.value};
   if(operation==='cleanup'){owned.delete(id);return out;}
   if(!record||out.previous!==record.written)owned.set(id,{previous:out.previous,written:operation==='set'?value:null});else record.written=operation==='set'?value:null;
   return {state:'updated',cleanupAvailable:true};
   });
  },
  async clipboard(options={}){
   testStateValidate('testClipboard',options);const {origin,operation,value}=options;
   checkOrigin(origin);if(!['read','write'].includes(operation)||(operation==='write'&&!bounded(value)))throw Error('Invalid clipboard request');
   return page.evaluate(async ({origin,operation,value})=>{if(location.origin!==origin)throw Error('Origin changed');if(!navigator.clipboard)throw Error('Clipboard unavailable');if(operation==='read')return {value:await navigator.clipboard.readText()};await navigator.clipboard.writeText(value);return {state:'written',cleanupAvailable:false};},{origin,operation,value});
  },
  capabilities(){return {mock:'page-owned exact URL GET/HEAD',harReplay:'unavailable',storage:'selected origin and key; cleanup is conditional',clipboard:'explicit selected origin; browser permissions apply',authState:'unavailable',crashRecovery:'unavailable; context/process lifetime ends routes'};}
 };
}
export const testStateSchema=Object.freeze({mock:{url:'exact HTTP(S) URL',method:'GET|HEAD',status:'100..599',body:'UTF-8 string up to 65536 bytes',delayMs:'0..30000',ttlMs:'1..3600000'},storage:{origin:'exact origin',area:'local|session',operation:'get|set|remove|cleanup',key:'nonempty string'},clipboard:{origin:'exact origin',operation:'read|write'}});


// Existing Chrome facade: its Page proxy is recreated for each command. Storage
// ownership stays in this BrowserAccess instance and is invalidated on navigation.
async function existingState(client,tabId){
 const lease=client.leases.get(tabId);if(!lease)throw Error('Explicit claim required');
 const identity=await client.identity(tabId);const states=client._testState045??=new Map();let record=states.get(tabId);
 if(record&&(record.lease!==lease||record.document!==identity.document||record.url!==identity.url)){states.delete(tabId);record=null;}
 if(!record){const proxy={url:()=>identity.url,evaluate:async(fn,arg)=>{if(client.leases.get(tabId)!==lease)throw Error('Claim changed');const body=`return target.evaluate(async ({arg,document})=>{if(String(performance.timeOrigin)!==document)throw Error('Document changed');return (${fn.toString()})(arg);},${scriptValue({arg,document:identity.document})});`;const result=await client.run(await client.targetCode(tabId,body));const after=await client.identity(tabId);if(client.leases.get(tabId)!==lease||after.document!==identity.document||after.url!==identity.url)throw Error('Document or claim changed; outcome may be unknown');return result;}};record={lease,document:identity.document,url:identity.url,state:createTestState(proxy)};states.set(tabId,record);}
 return record.state;
}
export const browserTestStateMethods={
 async testStorage(tabId,options){return existingStorage(this,tabId,options);},
 async testClipboard(tabId,options){return (await existingState(this,tabId)).clipboard(options);},
 async testStateCapabilities(tabId,options={}){return {storage:'selected claimed page origin and key; Page-proxy ownership; navigation invalidates cleanup; runtime qualification required',clipboard:'selected claimed page origin; browser permissions apply',mock:'implemented for task-owned target; runtime qualification required; exact URL GET/HEAD; page route registry',harReplay:'unavailable'};}
};

// Executed in Playwright server's per-call VM. Registry is attached to the
// persistent Page object itself; callbacks are retained by Playwright routes.
export async function existingMockRuntime(target,q){
 const registry=target.__devaiayeTestMocks045??=new Map();
 const drop=async r=>{clearTimeout(r.timer);await target.unroute(r.matcher,r.handler);registry.delete(r.id);};
 if(q.op==='start'){
  if(registry.size>=32||registry.has(q.id))throw Error('Mock limit or duplicate ID');
  const r={id:q.id,owner:q.owner,expiresAt:Date.now()+q.ttlMs,hits:0,matcher:u=>u.href===q.url};
  r.handler=async route=>{if(route.request().method()!==q.method){await route.fallback();return;}r.hits++;if(q.delayMs)await new Promise(resolve=>setTimeout(resolve,q.delayMs));await route.fulfill({status:q.status,body:q.method==='HEAD'?'':q.body,contentType:q.contentType});};
  // Register before route: if transport ends while enabling, list can reconcile.
  registry.set(r.id,r);try{await target.route(r.matcher,r.handler);}catch(e){registry.delete(r.id);throw e;}
  r.timer=setTimeout(()=>{drop(r).catch(()=>{});},q.ttlMs);return {id:r.id,expiresAt:r.expiresAt,state:'started'};
 }
 const owned=[...registry.values()].filter(r=>r.owner===q.owner);
 if(q.op==='list')return owned.map(r=>({id:r.id,expiresAt:r.expiresAt,hits:r.hits}));
 const r=registry.get(q.id);if(!r||r.owner!==q.owner)throw Error('Owned mock not found');const hits=r.hits;await drop(r);return {id:q.id,removed:true,hits};
}
async function mockInvoke(c,tabId,q){if(!c.leases.get(tabId)?.owned)throw Error('Task-owned target required');const owner=createHash('sha256').update(JSON.stringify([c.session,c.leases.get(tabId).connectionDocument,tabId])).digest('hex');return c.run(await c.targetCode(tabId,`return (${existingMockRuntime.toString()})(target,${scriptValue({...q,owner})});`));}
browserTestStateMethods.startTestMock=async function(tabId,{url,method='GET',status=200,body='',contentType='text/plain',delayMs=0,ttlMs=60000}={}){
 const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash||!bounded(u.href,8192)||!['GET','HEAD'].includes(method)||!Number.isInteger(status)||status<100||status>599||!bounded(body)||!bounded(contentType,256)||!Number.isInteger(delayMs)||delayMs<0||delayMs>30000||!Number.isInteger(ttlMs)||ttlMs<1||ttlMs>3600000)throw Error('Invalid scoped mock');
 const id=randomUUID();(this._testMockTabs045??=new Set()).add(tabId);try{return {...await mockInvoke(this,tabId,{op:'start',id,url:u.href,method,status,body,contentType,delayMs,ttlMs}),coverage:'Claimed task-owned page only. Cache, service workers, other routes, page remapping, and provider disconnect can affect coverage; no complete traffic guarantee.'};}catch(e){e.mockId=id;e.effect='unknown';throw e;}
};
browserTestStateMethods.listTestMocks=async function(tabId){return mockInvoke(this,tabId,{op:'list'});};
browserTestStateMethods.removeTestMock=async function(tabId,{id}={}){if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid mock ID');return mockInvoke(this,tabId,{op:'remove',id});};

import {readBoundedJSON} from './bounded-json.mjs';
import Ajv from '../runtime/node_modules/ajv/dist/ajv.js';

// HAR content and URLs stay in this local process; no recorded headers/cookies are returned or replayed.
export async function startClosedWorldHAR(page,{file,disposable=false,maxBytes=4194304,maxEntries=1000}={}){
 testStateValidate('portableHARReplay',{file,maxBytes,maxEntries});
 if(disposable!==true||page.url()!=='about:blank')throw Error('Explicit disposable blank page required');
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216||!Number.isSafeInteger(maxEntries)||maxEntries<1||maxEntries>5000)throw Error('Invalid HAR limits');
 const har=await readBoundedJSON(file,{maxBytes});const entries=har?.log?.entries;if(!Array.isArray(entries)||entries.length>maxEntries)throw Error('Invalid or oversized HAR');
 const table=new Map();let skippedWrites=0;
 for(const e of entries){const method=e?.request?.method;if(!['GET','HEAD'].includes(method)){skippedWrites++;continue;}const u=new URL(e.request.url);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash||!bounded(u.href,8192))throw Error('Invalid HAR URL');const response=e.response,content=response?.content;if(!Number.isInteger(response?.status)||response.status<200||response.status>599||!content||typeof content.text!=='string'||!bounded(content.text,maxBytes))throw Error('Unsupported HAR response');if(content.encoding!==undefined&&content.encoding!=='base64')throw Error('Unsupported HAR encoding');let body;if(content.encoding==='base64'){if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(content.text))throw Error('Invalid HAR base64');body=Buffer.from(content.text,'base64');}else body=Buffer.from(content.text,'utf8');if(body.length>maxBytes)throw Error('HAR body exceeds budget');const key=method+' '+u.href;if(table.has(key))throw Error('Ambiguous duplicate HAR request');const contentType=typeof content.mimeType==='string'&&bounded(content.mimeType,256)&&!/[\r\n]/.test(content.mimeType)?content.mimeType:'application/octet-stream';table.set(key,{status:response.status,body,contentType});}
 let hits=0,blocked=0,closed=false;const matcher=u=>['http:','https:'].includes(u.protocol);const handler=async route=>{const req=route.request(),method=req.method(),found=['GET','HEAD'].includes(method)?table.get(method+' '+req.url()):null;if(!found){blocked++;await route.abort('blockedbyclient');return;}hits++;await route.fulfill({status:found.status,body:method==='HEAD'?Buffer.alloc(0):found.body,contentType:found.contentType});};await page.route(matcher,handler);
 return {kind:'closed-world-har',entries:table.size,skippedWrites,summary:()=>({hits,blocked}),async close(){if(!closed){await page.unroute(matcher,handler);closed=true;}return {closed:true,hits,blocked};},coverage:'HTTP(S) requests intercepted by this page route; service workers, earlier requests, popups and other routes may bypass it. Explicit close ends blocking.'};
}

browserTestStateMethods.closeOwnTestMocks=async function(){const results=[];for(const tabId of new Set([...(this._testMockTabs045??[]),...[...this.leases].filter(([,lease])=>lease.owned).map(([id])=>id)])){if(!this.leases.get(tabId)?.owned){results.push({tabId,state:'unavailable',reason:'owned-claim-unavailable'});continue;}try{const mocks=await this.listTestMocks(tabId);for(const {id} of mocks){try{results.push({tabId,...await this.removeTestMock(tabId,{id})});}catch{results.push({tabId,id,state:'unknown'});}}}catch{results.push({tabId,state:'unknown'});}}return {results,coverage:'Only tabs tracked by this instance and still claimed; expiry may clean remaining routes.'};};
export const browserTestStateSchemas=Object.freeze({
 startTestMock:{type:'object',additionalProperties:false,required:['url'],properties:{url:{type:'string',maxLength:8192},method:{enum:['GET','HEAD']},status:{type:'integer',minimum:100,maximum:599},body:{type:'string',maxLength:65536},contentType:{type:'string',maxLength:256},delayMs:{type:'integer',minimum:0,maximum:30000},ttlMs:{type:'integer',minimum:1,maximum:3600000}}},
 listTestMocks:{type:'object',additionalProperties:false,properties:{}},removeTestMock:{type:'object',additionalProperties:false,required:['id'],properties:{id:{type:'string',pattern:'^[a-f0-9-]{36}$'}}},
 testStorage:{type:'object',additionalProperties:false,required:['origin','operation','key'],properties:{origin:{type:'string'},area:{enum:['local','session']},operation:{enum:['get','set','remove','cleanup']},key:{type:'string',minLength:1,maxLength:1024},value:{type:'string',maxLength:65536}}},
 testClipboard:{type:'object',additionalProperties:false,required:['origin','operation'],properties:{origin:{type:'string'},operation:{enum:['read','write']},value:{type:'string',maxLength:65536}}},testStateCapabilities:{type:'object',additionalProperties:false,properties:{}}
});

export async function existingStorageRuntime(target,q){
 const all=target.__devaiayeStorage045??=new Map();
 const queues=target.__devaiayeStorageQueues045??=new Map();
 const id=JSON.stringify([q.owner,q.document,q.origin,q.area,q.key,q.ownerBase]);
 const key=JSON.stringify([q.origin,q.area,q.key]);
 const prior=queues.get(key)??Promise.resolve();
 const current=prior.catch(()=>{}).then(async()=>{
  for(const [storedId,entry] of all){
   const [owner,document,,,,ownerBase]=JSON.parse(storedId);
   if(!entry.pending&&((owner===q.owner&&document!==q.document)||(q.ownerBase&&(ownerBase===q.ownerBase&&owner!==q.owner||owner===q.ownerBase))))all.delete(storedId);
  }
  const rec=all.get(id);
  const mutating=q.operation!=='get';
  if(rec?.unknown&&mutating)throw Error('Prior storage operation outcome is unknown; cleanup unavailable');
  if(q.operation==='cleanup'&&!rec)return {state:'not-owned'};
  if(!rec&&all.size>=128&&mutating)throw Error('Storage ownership limit reached');
  const reservation=mutating?{pending:true}:null;
  if(reservation)all.set(id,reservation);
  let result;
  try{
   result=await target.evaluate(({q,rec})=>{
    if(location.origin!==q.origin||String(performance.timeOrigin)!==q.document)throw Error('Source changed');
    const store=q.area==='local'?localStorage:sessionStorage,previous=store.getItem(q.key);
    if(q.operation==='get')return {present:previous!==null,value:previous};
    if(q.operation==='cleanup'){
     if(previous!==rec.written)return {state:'changed-externally'};
     if(rec.previous===null)store.removeItem(q.key);else store.setItem(q.key,rec.previous);
     return {state:'restored'};
    }
    if(q.operation==='set')store.setItem(q.key,q.value);else store.removeItem(q.key);
    return {previous};
   },{q,rec});
   const valid=result&&typeof result==='object'&&(q.operation==='get'?typeof result.present==='boolean'&&(result.present?typeof result.value==='string':result.value===null):q.operation==='cleanup'?['restored','changed-externally'].includes(result.state):result.previous===null||typeof result.previous==='string');
   if(!valid||reservation&&all.get(id)!==reservation)throw Error('Invalid storage response or ownership changed');
  }catch(e){
   if(reservation&&all.get(id)===reservation)all.set(id,{unknown:true});
   if(mutating&&e instanceof Error)e.effectUnknown=true;
   throw e;
  }
  if(q.operation==='get')return result;
  if(q.operation==='cleanup'){
   all.delete(id);
   return result;
  }
  all.set(id,{previous:!rec||result.previous!==rec.written?result.previous:rec.previous,written:q.operation==='set'?q.value:null});
  return {state:'updated',cleanupAvailable:true};
 });
 queues.set(key,current);
 try{return await current;}finally{if(queues.get(key)===current)queues.delete(key);}
}
async function existingStorage(c,tabId,{origin,area='local',operation,key,value}={}){
 const lease=c.leases.get(tabId);if(!lease)throw Error('Explicit claim required');originOf(origin);
 if(!['local','session'].includes(area)||!['get','set','remove','cleanup'].includes(operation)||!bounded(key,1024)||!key||(operation==='set'&&!bounded(value)))throw Error('Invalid storage request');
 const identity=await c.identity(tabId);if(new URL(identity.url).origin!==origin)throw err('ORIGIN_MISMATCH','Selected page does not match requested origin');
 const generation=lease.claimGeneration??(typeof lease.claimedAt==='string'&&lease.claimedAt?`legacy:${lease.claimedAt}`:null);if(!generation)throw Error('Claim generation unavailable; claim this tab again');
 const ownerBase=createHash('sha256').update(JSON.stringify([c.session,lease.connectionDocument,tabId])).digest('hex');
 const owner=createHash('sha256').update(JSON.stringify([c.session,lease.connectionDocument,tabId,generation])).digest('hex');
 const q={origin,area,operation,key,value,owner,ownerBase,document:identity.document};
 const code=await c.targetCode(tabId,`return (${existingStorageRuntime.toString()})(target,${scriptValue(q)});`);
 if(c.leases.get(tabId)!==lease)throw Error('Claim changed before storage dispatch');
 try{
  const result=await c.run(code),after=await c.identity(tabId);
  if(c.leases.get(tabId)!==lease||after.document!==identity.document||after.url!==identity.url)throw Error('Source changed; effect may be unknown');
  if(operation==='cleanup'&&result?.state==='not-owned')
   throw Object.assign(err('NOT_OWNED','No owned storage change'),{dispatch:'not-attempted',effectUnknown:false});
  return result;
 }catch(cause){
  if(operation==='get'||cause?.code==='NOT_OWNED'&&cause?.dispatch==='not-attempted')throw cause;
  const e=cause instanceof Error?cause:Error('Storage operation failed',{cause});
  e.effectUnknown=true;throw e;
 }
}

export const portableHARReplaySchema=Object.freeze({type:'object',additionalProperties:false,required:['file'],properties:{file:{type:'string',minLength:1},maxBytes:{type:'integer',minimum:1,maximum:16777216},maxEntries:{type:'integer',minimum:1,maximum:5000}}});

const stateAjv=new Ajv({allErrors:true,strict:true});
const stateValidators=new Map(Object.entries({...browserTestStateSchemas,portableHARReplay:portableHARReplaySchema}).map(([name,schema])=>[name,stateAjv.compile(schema)]));
export function testStateValidate(name,options){const validate=stateValidators.get(name);if(!validate)throw Error('Unknown test state method');if(!validate(options))throw Object.assign(Error('Invalid test state options'),{code:'INVALID_OPTIONS',fields:validate.errors.map(({instancePath,keyword})=>({path:instancePath,keyword}))});return true;}
for(const name of Object.keys(browserTestStateSchemas)){const original=browserTestStateMethods[name];browserTestStateMethods[name]=async function(tabId,options={}){testStateValidate(name,options);return original.call(this,tabId,options);};}

