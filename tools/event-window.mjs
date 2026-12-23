// Compare instants with explicit offsets. No implicit host zone, calendar
// rollover, floating hours or inference from a repeated title.
const instantText={type:'string',minLength:20,maxLength:29,
 description:'YYYY-MM-DDTHH:mm:ss[.sss] with Z or an explicit numeric offset, at most millisecond precision.'};
export const eventWindowSchema={
 type:'object',additionalProperties:false,required:['until','elapsedMs','events'],
 properties:{
  until:instantText,
  elapsedMs:{type:'integer',minimum:1,maximum:31536000000},
  events:{type:'array',maxItems:5000,items:{type:'object',additionalProperties:false,required:['id','start'],
   properties:{id:{type:'string',minLength:1,maxLength:256,pattern:'\\S'},start:instantText,end:{anyOf:[instantText,{type:'null'}]}}}},
 }
};

const inputError=message=>Object.assign(Error(message),{code:'INVALID_ARGUMENT',dispatch:'not-attempted',effectUnknown:false});
function instant(s){
 const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d\d:\d\d)$/.exec(s);
 const invalid=(why='invalid date or time')=>{throw inputError('Use a valid instant with a known UTC offset and at most millisecond precision ('+why+')');};
 if(typeof s!=='string')return invalid();
 if(/\.\d{4}/.test(s))return invalid('excess fractional digits');
 if(!/(?:Z|[+-]\d\d:\d\d)$/.test(s)||s.endsWith('-00:00'))return invalid('missing or unknown offset');
 if(!m||+m[4]>23||+m[5]>59||+m[6]>59)return invalid();
 const zone=m[8];
 if(zone!=='Z'&&(+zone.slice(1,3)>23||+zone.slice(4)>59))return invalid('invalid offset');
 const local=s.slice(0,19)+'.'+(m[7]??'').padEnd(3,'0');
 const date=new Date(local+'Z');
 if(!Number.isFinite(date.valueOf())||date.toISOString()!==local+'Z')return invalid();
 return Date.parse(local+zone);
}

export function selectEventWindow({until,elapsedMs,events}){
 const hi=instant(until),lo=hi-elapsedMs;
 const byId=new Map();
 let duplicateRows=0;
 for(const {id,start,end} of events){
  if(!id.isWellFormed()||!id.replace(/[\s\p{Default_Ignorable_Code_Point}]/gu,''))throw inputError('Expected a stable event identifier');
  const a=instant(start),b=end==null?null:instant(end);
  if(b!==null&&b<=a)throw inputError('An event must have positive duration');
  const old=byId.get(id);
  const interval=JSON.stringify([a,b]);
  if(!old){byId.set(id,{a,b,seen:new Set([interval])});continue;}
  if(old.seen.has(interval))duplicateRows++;
  else old.seen.add(interval);
 }
 const started=[],overlapping=[],outside=[],uncertainOverlap=[],conflictingIds=[];
 for(const [id,{a,b,seen}] of byId){
  if(seen.size>1){conflictingIds.push(id);continue;}
  if(a>=lo&&a<hi)started.push(id);
  if(a>=hi||b!==null&&b<=lo)outside.push(id);
  else if(a<lo&&b===null)uncertainOverlap.push(id);
  else overlapping.push(id);
 }
 return {scope:'supplied-events-only',fromInclusive:new Date(lo).toISOString(),untilExclusive:new Date(hi).toISOString(),
  started,overlapping,outside,uncertainOverlap,conflictingIds,duplicateRows,
  startedComplete:!conflictingIds.length,overlapComplete:!uncertainOverlap.length&&!conflictingIds.length};
}
