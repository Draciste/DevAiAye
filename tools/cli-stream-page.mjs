export async function readStreamPage(client,command,handle,flags,load){
 if(command!=='observed'&&command!=='realtime')throw Error('Unsupported stream read command');
 const integer=key=>{if(flags[key]===undefined)return undefined;const s=flags[key];if(typeof s!=='string'||!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error(`Invalid --${key}`);return Number(s);};
 const after=integer('after'),limit=integer('max-items');
 if(command==='observed'){
  const ack=flags['ack-file']===undefined?undefined:await load(flags['ack-file']);
  return client.readResponses(handle,{after,limit,ack});
 }
 if(flags['ack-file']!==undefined)throw Error('--ack-file is only supported for observed reads');
 return client.readRealtime(handle,{after,limit,mode:flags.mode||'compact'});
}
