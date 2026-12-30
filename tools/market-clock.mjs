// IANA reference for comparing the host's merchant date on older runtimes.
// This is a bounded cross-check, not a replacement for system time zone updates.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const checksum='922f3870793013349714a27de154dbade4b185c70701f38e01d2dfefbc734eec';
let cached;
function reference(){
 if(cached!==undefined)return cached;
 try{
  const bytes=readFileSync(new URL('../assets/market-days.json',import.meta.url));
  if(createHash('sha256').update(bytes).digest('hex')===checksum)cached=JSON.parse(bytes);
 }catch{ /* missing or incomplete local installation */ }
 return cached??=null;
}

export function marketClockInfo(){
 const data=reference();
 return {icu:process.versions.icu??null,hostTzdb:process.versions.tz??null,referenceTzdb:data?.iana??null,
  referenceState:data?'verified':'unavailable',...(data?{fromUtc:new Date(data.from*1000).toISOString(),
   untilUtcExclusive:new Date(data.until*1000).toISOString()}:{}),freshness:'local-versions-only'};
}

function referenceTime(data,zone,at){
 const t=Math.floor(at/1000);
 if(!data||t<data.from||t>=data.until||!Object.hasOwn(data.zones,zone))return null;
 const transitions=data.offsets[data.zones[zone]];
 let offset=transitions[0];
 for(let i=1;i<transitions.length&&t>=transitions[i];i+=2)offset=transitions[i+1];
 return new Date(at+offset*1000).toISOString().slice(0,-1);
}

// Verify the zone against the actual host, never infer it from locale or page time.
export function merchantClock(timeZone,now=Date.now(),minimum){
 // IANA Factory represents an unspecified zone even if a runtime accepts it.
 if(typeof timeZone!=='string'||/^(?:Factory|Etc\/Unknown)$/i.test(timeZone)||!/^[A-Za-z][A-Za-z0-9_+./-]{0,95}$/.test(timeZone))throw Error('Named time zone required');
 const at=new Date(now).getTime();
 const host=new Intl.DateTimeFormat('en-US',{timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',
  hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3});
 const parts=host.formatToParts(at);
 const get=k=>parts.find(p=>p.type===k).value;
 const hostDay=[get('year').padStart(4,'0'),get('month'),get('day')].join('-');
 const hostLocalDateTime=hostDay+'T'+['hour','minute','second'].map(get).join(':')+'.'+get('fractionalSecond');
 const resolved=host.resolvedOptions().timeZone;
 const data=reference(),hostTzdb=process.versions.tz??null;
 const referenceLocalDateTime=referenceTime(data,timeZone,at)??referenceTime(data,resolved,at);
 const alternate=referenceLocalDateTime?.slice(0,10)??null;
 const recognised=/^\d{4}[a-z]$/.test(hostTzdb??'');
 const conflict=alternate!==null&&alternate!==hostDay;
 const preferReference=alternate!==null&&recognised&&data.iana>hostTzdb;
 const tzdb=preferReference?data.iana:hostTzdb;
 // The wall clock alone repeats during a fall-back transition. Keep both
 // the UTC instant and the selected local offset, including non-hour zones.
 const localDateTime=preferReference?referenceLocalDateTime:hostLocalDateTime;
 const offsetSeconds=(Date.parse(localDateTime+'Z')-at)/1000;
 const problem=!data?'missing-reference':conflict&&(!recognised||data.iana===hostTzdb)?'date-disagreement':
  minimum&&(!recognised||tzdb<minimum)?'tzdb-below-minimum':null;
 return {timeZone,atUtc:new Date(at).toISOString(),resolved,icu:process.versions.icu??null,hostTzdb,hostDay,
  referenceTzdb:data?.iana??null,referenceDay:alternate,comparison:alternate===null?'host-only':conflict?'different':'agree',
  hostLocalDateTime,referenceLocalDateTime,localDateTime,offsetSeconds:Number.isInteger(offsetSeconds)?offsetSeconds:null,
  timeComparison:alternate===null?'host-only':hostLocalDateTime===referenceLocalDateTime?'agree':'different',
  source:preferReference?'iana-reference':'host',tzdb,day:preferReference?alternate:hostDay,
  ...(minimum?{minimumTzdb:minimum}:{}),...(problem?{problem}:{})};
}
