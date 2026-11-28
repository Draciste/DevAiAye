import {parseJSON066} from './data-boundary066.mjs';
// Streaming container sanity only. No glTF semantic/schema or rendering validation.
const JSON_TYPE=0x4e4f534a, BIN_TYPE=0x004e4942;
export class Glb054Inspector {
 constructor({maxJsonBytes=2_000_000,maxChunks=128}={}){
  if(!Number.isSafeInteger(maxJsonBytes)||maxJsonBytes<1||maxJsonBytes>16_000_000||!Number.isSafeInteger(maxChunks)||maxChunks<1||maxChunks>1024)throw Error('invalid GLB limits');
  Object.assign(this,{maxJsonBytes,maxChunks,total:0,offset:0,mode:'header',scratch:Buffer.alloc(12),used:0,count:0,unknownChunks:0,json:null,declared:null,assetVersion:null,bin:false,reasons:[]});
 }
 fail(reason){if(!this.reasons.includes(reason))this.reasons.push(reason);this.mode='failed';}
 feed(input){
  if(!(input instanceof Uint8Array))throw new TypeError('GLB feed requires bytes');const bytes=Buffer.isBuffer(input)?input:Buffer.from(input.buffer,input.byteOffset,input.byteLength);this.total+=bytes.length;if(!Number.isSafeInteger(this.total)){this.fail('glb_length_overflow');return;}let i=0;
  while(i<bytes.length&&this.mode!=='failed'&&this.mode!=='done'){
   if(this.mode==='header'||this.mode==='chunkHeader'){
    const n=Math.min(this.scratch.length-this.used,bytes.length-i);bytes.copy(this.scratch,this.used,i,i+n);i+=n;this.offset+=n;this.used+=n;if(this.used<this.scratch.length)continue;
    if(this.mode==='header'){
     if(this.scratch.readUInt32LE(0)!==0x46546c67){this.fail('glb_signature');continue;}
     if(this.scratch.readUInt32LE(4)!==2){this.fail('glb_version');continue;}
     this.declared=this.scratch.readUInt32LE(8);if(this.declared<20||this.declared%4){this.fail('glb_declared_length');continue;}
     this.mode='chunkHeader';this.scratch=Buffer.alloc(8);this.used=0;continue;
    }
    const length=this.scratch.readUInt32LE(0),type=this.scratch.readUInt32LE(4);this.count++;
    if(this.count>this.maxChunks){this.fail('glb_chunk_limit');continue;}
    if(length%4||this.offset+length>this.declared){this.fail('glb_chunk_boundary');continue;}
    if((this.count===1&&type!==JSON_TYPE)||(type===JSON_TYPE&&this.count!==1)||(type===BIN_TYPE&&(this.count!==2||this.bin))){this.fail('glb_chunk_order');continue;}
    if(type===JSON_TYPE&&length>this.maxJsonBytes){this.fail('glb_json_limit');continue;}
    if(type===BIN_TYPE)this.bin=true;else if(type!==JSON_TYPE)this.unknownChunks++;
    this.payloadType=type;this.remaining=length;this.jsonUsed=0;if(type===JSON_TYPE)this.json=Buffer.alloc(length);
    this.mode='payload';if(!length)this.finishPayload();continue;
   }
   const n=Math.min(this.remaining,bytes.length-i);if(this.payloadType===JSON_TYPE){bytes.copy(this.json,this.jsonUsed,i,i+n);this.jsonUsed+=n;}i+=n;this.offset+=n;this.remaining-=n;if(!this.remaining)this.finishPayload();
  }
 }
 finishPayload(){
  if(this.payloadType===JSON_TYPE){
   let decoded;try{decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(this.json);}catch{this.fail('glb_json_utf8');return;}
   let obj;try{obj=parseJSON066(decoded,{maxBytes:this.maxJsonBytes,maxNodes:200000,phase:'artifact'});}catch(e){this.dataDiagnostic=e.diagnostic;this.fail(e.code==='DATA_LIMIT_EXCEEDED'?'glb_json_resource_limit':'glb_json_malformed');return;}finally{this.json=null;}
   if(!obj||typeof obj!=='object'||Array.isArray(obj)||!obj.asset||typeof obj.asset!=='object'||Array.isArray(obj.asset)||typeof obj.asset.version!=='string'||!/^2\.[0-9]+$/.test(obj.asset.version)){this.fail('glb_asset_version');return;}
   this.assetVersion=obj.asset.version;
  }
  if(this.offset===this.declared){this.mode='done';return;}
  if(this.declared-this.offset<8){this.fail('glb_chunk_boundary');return;}
  this.mode='chunkHeader';this.scratch=Buffer.alloc(8);this.used=0;
 }
 finish(){
  if(this.declared!==null&&this.total!==this.declared&&!this.reasons.includes('glb_length_mismatch'))this.reasons.push('glb_length_mismatch');
  if(!['done','failed'].includes(this.mode))this.reasons.push(this.mode==='header'?'glb_header_truncated':'glb_chunk_truncated');
  return {...(this.dataDiagnostic?{dataDiagnostic:this.dataDiagnostic}:{}),valid:this.reasons.length===0&&this.mode==='done',reasons:[...this.reasons],declaredBytes:this.declared,chunkCount:this.count,unknownChunks:this.unknownChunks,binPresent:this.bin,assetVersion:this.assetVersion,jsonLimitBytes:this.maxJsonBytes,maxChunks:this.maxChunks,scope:'GLB container and basic JSON asset version only; glTF schema, geometry, resources, BIN padding and rendering not checked'};
 }
}
