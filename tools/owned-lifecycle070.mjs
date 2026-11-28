import {inspectData066} from './data-boundary066.mjs';
export const ownedLifecycle070Schemas={verifyOwnedTabClosure070:{type:'object',additionalProperties:false,required:['creationId'],properties:{creationId:{type:'string',pattern:'^[A-Za-z0-9_-]{1,96}$'}}}};
export const ownedLifecycle070Methods={
 async verifyOwnedTabClosure070(o={}){
  inspectData066(o,{maxBytes:1024,maxNodes:8,maxDepth:2,phase:'input'});
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>k!=='creationId')||typeof o.creationId!=='string'||!/^[A-Za-z0-9_-]{1,96}$/.test(o.creationId))throw Error('Original creation ID required; arbitrary historical tab IDs are not accepted');
  return this.bridgeCall('tab.verifyCreatedClosed',{creationId:o.creationId});
 }
};
