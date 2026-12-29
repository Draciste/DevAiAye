// Build an inert document in the worker. No HTML evaluation, network loads,
// scripts, remote assets, handlers or original URLs are needed for this view.
import {createRequire} from 'node:module';
import {workerData,parentPort} from 'node:worker_threads';
const requireReader=createRequire(new URL('../runtime/readers/package.json',import.meta.url));
function read(tree){
 const Parser=requireReader('@mozilla/readability/JSDOMParser.js');
 const {Readability}=requireReader('@mozilla/readability');
 const version=requireReader('@mozilla/readability/package.json').version;
 const doc=new Parser().parse('<html><head><title></title></head><body></body></html>');
 const stack=[doc.body];
 if(!Array.isArray(tree)||tree.length>8000)throw Error();
 for(const row of tree){
  if(!Number.isInteger(row.parent)||row.parent<0||row.parent>=stack.length)throw Error();
  let child;
  if(typeof row.text==='string')child=doc.createTextNode(row.text);
  else{
   if(typeof row.tag!=='string'||!/^[a-z][a-z0-9-]{0,40}$/.test(row.tag))throw Error();
   child=doc.createElement(row.tag);
   if(row.styleClass)child.setAttribute('class',row.styleClass);
  }
  stack[row.parent].appendChild(child);stack.push(child);
 }
 const result=new Readability(doc,{maxElemsToParse:8010,serializer:()=>''}).parse();
 const text=result?.textContent?.trim()?.toWellFormed();
 return {reader:'Mozilla Readability',version,...(text&&text.length<=250000?
  {state:'article-candidate',text}:{state:'no-bounded-article'})};
}
try{parentPort.postMessage(read(workerData));}
catch(e){parentPort.postMessage(e?.code==='MODULE_NOT_FOUND'?
 {state:'reader-unavailable',next:'Install the optional local readers in runtime/readers.'}:{state:'reader-failed'});}
