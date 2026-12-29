import {parseJSON066,inspectData066,readText066} from './data-boundary066.mjs';
export async function readBoundedJSON(file,input={}){
 inspectData066(input,{maxBytes:1024,maxDepth:2,maxNodes:20});
 const {maxBytes=16777216,maxNodes=200000,maxDepth=64}=input;
 let text;
 try{text=await readText066(file,{maxBytes});}
 catch(error){if(error.diagnostic?.reason==='file-changed')throw Object.assign(Error('Local JSON changed while reading'),{code:'LOCAL_JSON_CHANGED',cause:error,...(error.fileIdentity&&{fileIdentity:error.fileIdentity}),...(error.closeCode&&{closeCode:error.closeCode})});throw error;}
 return parseJSON066(text,{maxBytes,maxNodes,maxDepth,decimalRoundTrip:input.decimalRoundTrip??false,phase:'input'});
}
