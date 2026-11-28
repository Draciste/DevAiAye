function integer(value,name,min,max){
 if(!Number.isSafeInteger(value)||value<min||value>max)throw Error('Invalid '+name);
}

export function imageSourceOptions({selector='body',maxNodes=10000,maxItems=50,maxChars=16000,maxBytes=65536}={}){
 if(typeof selector!=='string'||!selector||selector.length>4096)throw Error('Invalid image selector');
 integer(maxNodes,'maxNodes',1,100000);
 integer(maxItems,'maxItems',1,500);
 integer(maxChars,'maxChars',1,100000);
 integer(maxBytes,'maxBytes',1,262144);
 if(maxBytes<4096)throw Error('maxBytes must allow the metadata envelope');
 return {selector,maxNodes,maxItems,maxChars,maxBytes};
}

export function validManifestOutputPath(output){return typeof output==='string'&&output.trim().length>0;}

export function manifestOptions({url,output,format,maxBytes=2000000,minIntervalMs,timeoutMs=30000,signal}={}, {forRecipe=false}={}){
 if(typeof url!=='string'||!url.trim()||(!forRecipe||output!==undefined)&&!validManifestOutputPath(output))throw Error('Explicit manifest URL and new local output path required');
 if(format!=null&&(typeof format!=='string'||!['','iiif','json','xml','dzi','zoomify','srcset'].includes(format.toLowerCase())))throw Error('Invalid manifest format');
 integer(maxBytes,'maxBytes',1,2000000);
 integer(timeoutMs,'timeoutMs',1,30000);
 if(minIntervalMs!==undefined)integer(minIntervalMs,'minIntervalMs',0,300000);
 return {url,output,format,maxBytes,minIntervalMs,timeoutMs,signal};
}

// Recipes bind the host, while the runtime knows the actual scheme and page path.
export function checkManifestRecipeUrl(url,host){
 for(const protocol of ['https:','http:']){
  try{const base=new URL(protocol+'//'+host+'/'),target=new URL(url,base);
   if(!target.username&&!target.password&&target.origin===base.origin)return;
  }catch{}
 }
 throw Error('Manifest URL must resolve on the recipe host');
}
