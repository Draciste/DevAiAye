import {EventEmitter} from 'node:events';
import {types} from 'node:util';

// Minimal SDK stdout facade. Accepted bytes are charged until the underlying
// Writable's completion callback; SDK drain listeners are separately bounded.
// The underlying destination must be exclusively used through this facade.
export class BoundedStdioOutput067 extends EventEmitter {
 constructor(destination,{maxPendingBytes=4*1024*1024,maxPendingWrites=256,onFailure=()=>{}}={}){
  super();
  if(!destination||typeof destination.write!=='function'||typeof destination.on!=='function'||typeof destination.off!=='function')throw Error('Writable destination required');
  if(!Number.isSafeInteger(maxPendingBytes)||maxPendingBytes<1||maxPendingBytes>128*1024*1024||!Number.isSafeInteger(maxPendingWrites)||maxPendingWrites<1||maxPendingWrites>4096||typeof onFailure!=='function')throw Error('Invalid stdio output budget');
  this.destination=destination;this.maxPendingBytes=maxPendingBytes;this.maxPendingWrites=maxPendingWrites;this.onFailure=onFailure;this.pendingBytes=0;this.pendingWrites=0;this.failed=false;this.setMaxListeners(0);
  this._drain=()=>{if(!this.failed)this.emit('drain');};
  this._error=()=>{this._fail('destination-error');};
  this._closed=()=>{this._fail('destination-closed');};
  destination.on('drain',this._drain);destination.on('error',this._error);destination.on('close',this._closed);destination.on('finish',this._closed);
 }
 _fail(reason){
  if(!this.failed){this.failed=true;const diagnostic={kind:'stdio-output067',state:'unavailable',reason,limitBytes:this.maxPendingBytes,limitWrites:this.maxPendingWrites,pendingBytes:this.pendingBytes,pendingWrites:this.pendingWrites,effect:'unknown',next:'Close the connection and reconcile operation effects before replay.'};try{this.onFailure(diagnostic);}catch{}}
  return Object.assign(Error('MCP output unavailable; operation effects may be unknown'),{code:'MCP_STDIO_OUTPUT_UNAVAILABLE',effectUnknown:true});
 }
 _checkListener(event){
  if(event==='drain'&&(this.failed||this.listenerCount(event)>=this.maxPendingWrites))
   throw this._fail('drain-listener-budget-exceeded');
 }
 addListener(event,listener){this._checkListener(event);return super.addListener(event,listener);}
 on(event,listener){return this.addListener(event,listener);}
 prependListener(event,listener){this._checkListener(event);return super.prependListener(event,listener);}
 write(chunk,encoding,callback){
  if(this.failed)throw this._fail('connection-unavailable');
  if(typeof encoding==='function'){callback=encoding;encoding=undefined;}
  let size;
  if(typeof chunk==='string'){
   if(encoding!==undefined&&(typeof encoding!=='string'||!Buffer.isEncoding(encoding)))throw this._fail('invalid-output');
   size=Buffer.byteLength(chunk,encoding);
  }else if(chunk!==null&&typeof chunk==='object'&&!types.isProxy(chunk)&&ArrayBuffer.isView(chunk)&&!(chunk instanceof DataView))size=chunk.byteLength;
  else throw this._fail('invalid-output');
  if(size>this.maxPendingBytes-this.pendingBytes||this.pendingWrites>=this.maxPendingWrites||this.listenerCount('drain')>=this.maxPendingWrites)throw this._fail('output-budget-exceeded');
  this.pendingBytes+=size;this.pendingWrites++;
  let finished=false;const complete=(error)=>{if(finished)return;finished=true;this.pendingBytes-=size;this.pendingWrites--;if(error)this._fail('destination-error');if(typeof callback==='function')callback(error);};
  try{return this.destination.write(chunk,encoding,complete);}catch{
   const error=this._fail('destination-error');
   // Match Writable's asynchronous delivery of an error to a write callback.
   if(!finished){
    finished=true;this.pendingBytes-=size;this.pendingWrites--;
    if(typeof callback==='function')queueMicrotask(()=>callback(error));
   }
   throw error;
  }
 }
 // Detach observation only; the caller owns shutdown and must not close stdout.
 dispose(){this.removeAllListeners('drain');this.destination.off('drain',this._drain);this.destination.off('error',this._error);this.destination.off('close',this._closed);this.destination.off('finish',this._closed);}
}
export function createBoundedStdioOutput067(destination,options){return new BoundedStdioOutput067(destination,options);}
