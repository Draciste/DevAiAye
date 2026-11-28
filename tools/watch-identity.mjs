import {dataProperty066} from './data-boundary066.mjs';

export const watchIdentityFields=['id','generation','connectionDocument','claimTabId','claimGeneration'];
const validToken=value=>typeof value==='string'&&value.length>0&&value.length<=512;
const validTab=value=>Number.isSafeInteger(value)&&value>=0;

// The claim fields travel together. A genuine profile watcher has neither.
export function projectWatchIdentity(raw){
 const [id,generation,connectionDocument,claimTabId,claimGeneration]=watchIdentityFields.map(k=>dataProperty066(raw,k));
 if(![id,generation,connectionDocument].every(validToken))return;
 if(claimTabId===undefined&&claimGeneration===undefined)return {id,generation,connectionDocument};
 if(validTab(claimTabId)&&validToken(claimGeneration))
  return {id,generation,connectionDocument,claimTabId,claimGeneration};
}

const tokenSchema={type:'string',minLength:1,maxLength:512};
export const watchIdentitySchema={type:'object',additionalProperties:false,required:watchIdentityFields.slice(0,3),
 properties:{id:tokenSchema,generation:tokenSchema,connectionDocument:tokenSchema,
  claimTabId:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER},claimGeneration:tokenSchema},
 dependencies:{claimTabId:['claimGeneration'],claimGeneration:['claimTabId']}};
