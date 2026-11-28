import {safeResourceURL} from './browser-inspection.mjs';

// targetCode preserves the existing claimed-tab/native mapping. Both document checks
// and the Playwright frame snapshot execute in the same target run.
export const frameSummaryMethods={
 async frameSummary(tabId,{provider='playwright',maxFrames=200}={}){
  if(!['playwright','both'].includes(provider)||!Number.isSafeInteger(maxFrames)||maxFrames<1||maxFrames>1000)throw Error('Invalid frame summary options');
  const code=`const before=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
   const all=target.frames(),selected=all.slice(0,${maxFrames}),index=new Map(selected.map((f,i)=>[f,i]));
   const frames=selected.map((f,i)=>({index:i,parentIndex:index.has(f.parentFrame())?index.get(f.parentFrame()):null,name:String(f.name()||'').slice(0,128),url:String(f.url()||'').slice(0,8192)}));
   const after=await target.evaluate(()=>({url:location.href,document:String(performance.timeOrigin)}));
   return {before,after,total:all.length,frames};`;
  const value=await this.run(await this.targetCode(tabId,code));
  if(!value?.before||!value.after||value.before.document!==value.after.document||value.before.url!==value.after.url)throw Error('Frame summary source document changed');
  const frames=value.frames.map(f=>({...f,url:safeResourceURL(f.url).slice(0,1024)}));
  const out={kind:'frame-summary',provider:'playwright',identity:{url:safeResourceURL(value.before.url).slice(0,1024),document:value.before.document},count:value.total,frames,truncated:value.total>frames.length,coverage:{scope:'Playwright page.frames() as seen in this claimed target at collection time.',limits:'Frame content, owner-element binding, permissions, sandbox, workers and universal out-of-process coverage are not established. Parent index is null for the main frame or a parent omitted by the limit. Names and URLs are bounded; URL paths may contain secrets.',requestsMade:0}};
  if(provider==='both'){
   const tree=await this.cdp(tabId,'Page.getResourceTree'),after=await this.identity(tabId);if(after.document!==value.before.document||after.url!==value.before.url)throw Error('Frame summary source document changed during provider comparison');
   if(!tree?.frameTree?.frame){out.provider='both';out.comparison={state:'unavailable',cdpFrameCount:null,cdpCountTruncated:null,countRelation:'unknown',meaning:'CDP frame tree was unavailable.'};return out;}
   let count=0;const stack=tree?.frameTree?[tree.frameTree]:[];while(stack.length&&count<10000){const n=stack.pop();if(!n?.frame)continue;count++;if(Array.isArray(n.childFrames))stack.push(...n.childFrames);}
   const limited=stack.length>0;out.provider='both';out.comparison={cdpFrameCount:count,cdpCountTruncated:limited,countRelation:limited?'unknown':count===value.total?'equal':'different',meaning:'Counts compare separate snapshots, not frame identities or equivalent coverage; target trees may differ and frames may change between observations.'};
  }
  return out;
 }
};
export const frameSummarySchemas={frameSummary:{type:'object',properties:{provider:{enum:['playwright','both']},maxFrames:{type:'integer',minimum:1,maximum:1000}},additionalProperties:false}};
