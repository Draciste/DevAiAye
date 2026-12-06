const FIELDS = new Set(['raw','kind','timeZone','decimal','epochOrigin','epochUnit']);
export const VALUE_CONTEXT_066_SCHEMA = Object.freeze({type:'object',additionalProperties:false,required:['raw'],properties:{raw:{type:['string','number'],maxLength:512},kind:{enum:['auto','date','datetime','time','duration','number','epoch','quantity']},timeZone:{type:'string',maxLength:128},decimal:{enum:['dot','comma']},epochOrigin:{enum:['unix']},epochUnit:{enum:['seconds','milliseconds']}}});
export const valueContext066Schema = VALUE_CONTEXT_066_SCHEMA;
function safeInput(input){
 if (!input || typeof input !== 'object' || Array.isArray(input) || ![Object.prototype,null].includes(Object.getPrototypeOf(input))) throw Error('Expected an inert options object');
 if(Object.getOwnPropertySymbols(input).length)throw Error('Symbol fields unsupported');
 const ds=Object.getOwnPropertyDescriptors(input), out=Object.create(null);if(Object.keys(ds).length>FIELDS.size)throw Error('Too many fields');
 for(const [k,d] of Object.entries(ds)){if(!FIELDS.has(k)||!Object.hasOwn(d,'value'))throw Error('Unsupported field or accessor');out[k]=d.value;}
 if(!Object.hasOwn(out,'raw')||!(typeof out.raw==='string'||typeof out.raw==='number'&&Number.isFinite(out.raw))||typeof out.raw==='string'&&(out.raw.length>1024||out.raw.length>512&&Array.from(out.raw).length>512))throw Error('raw must be a finite number or bounded string');
 for(const k of ['kind','timeZone','decimal','epochOrigin','epochUnit'])if(k in out && (typeof out[k]!=='string'||out[k].length>128))throw Error('Invalid option');
 for(const [k,allowed] of Object.entries({kind:['auto','date','datetime','time','duration','number','epoch','quantity'],decimal:['dot','comma'],epochOrigin:['unix'],epochUnit:['seconds','milliseconds']}))if(k in out&&!allowed.includes(out[k]))throw Error('Invalid '+k);
 return out;
}
function validDate(y,m,d){return y>=1&&m>=1&&m<=12&&d>=1&&d<=[31,(y%4===0&&(y%100!==0||y%400===0))?29:28,31,30,31,30,31,31,30,31,30,31][m-1];}
function utc(y,m,d,h=0,mi=0,s=0){const t=new Date(0);t.setUTCFullYear(y,m-1,d);t.setUTCHours(h,mi,s,0);return t.getTime();}
function formatInstant(epoch, fraction){
 const base=new Date(epoch).toISOString();
 return fraction?base.replace(/\.000Z$/,'.'+fraction.padEnd(3,'0')+'Z'):base;
}
function zoneCandidates(p,zone,fraction){
 let f;try{f=new Intl.DateTimeFormat('en-CA-u-ca-gregory-nu-latn',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});}catch{return null;}
 const target=utc(...p), offsets=new Set();
 const fields=(t)=>{const a=Object.fromEntries(f.formatToParts(t).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));return [a.year,a.month,a.day,a.hour,a.minute,a.second];};
 for(let h=-48;h<=48;h+=6){const t=target+h*3600000;offsets.add(utc(...fields(t))-t);}
 const candidates=[];for(const offset of offsets){const t=target-offset;if(fields(t).every((v,i)=>v===p[i]))candidates.push(formatInstant(t,fraction));}
 return [...new Set(candidates)].sort();
}
export function inspectValueContext066(input){
 const o=safeInput(input),raw=o.raw, s=String(raw).trim(),kind=o.kind||'auto';
 const result=(status,reason,extra={})=>({raw,kind,status,reason,...extra});
 if(typeof raw==='number'&&kind!=='epoch'){
  if(kind==='number')return result('identified','typed number; locale parsing was unnecessary');
  if(kind==='auto')return result('ambiguous','typed number; unit and time interpretation unspecified');
  return result('unknown','typed number does not supply the required notation or unit');
 }
 if(kind==='epoch'){
  if(!o.epochOrigin||!o.epochUnit)return result('ambiguous','epoch origin and unit must both be explicit');
  if(!/^-?\d+$/.test(s))return result('invalid','epoch must be an integer');
  const n=Number(s),ms=o.epochUnit==='seconds'?n*1000:n;if(!Number.isSafeInteger(n)||!Number.isSafeInteger(ms)||Math.abs(ms)>8640000000000000)return result('invalid','epoch outside safe supported range');
  return result('identified','explicit Unix epoch', {instant:new Date(ms).toISOString(),origin:o.epochOrigin,unit:o.epochUnit});
 }
 const iso=/^(\d{4})-(\d{2})-(\d{2})(?:[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?([Zz]|[+-]\d{2}:\d{2})?)?$/.exec(s);
 if((kind==='auto'||kind==='date'||kind==='datetime')&&iso){
  const [y,m,d]=iso.slice(1,4).map(Number);if(!validDate(y,m,d))return result('invalid','invalid Gregorian date');
  if(!iso[4])return kind==='datetime'?result('invalid','datetime requires time'):result('identified','calendar date without time zone',{calendar:'gregory'});
  if(kind==='date')return result('invalid','date must not include time');
  const h=Number(iso[4]),mi=Number(iso[5]),sec=Number(iso[6]||0);if(h>23||mi>59||sec>60)return result('invalid','invalid clock time');if(sec===60)return result('unknown','leap second validity is not checked');
  const fraction=iso[7],z=iso[8]?.toUpperCase(),parts=[y,m,d,h,mi,sec];
  const precision=fraction?{fractionalSecondDigits:fraction.length}:{};
  if(z){let offset=0;if(z!=='Z'){const zh=Number(z.slice(1,3)),zm=Number(z.slice(4,6));if(zh>23||zm>59)return result('invalid','invalid UTC offset');offset=(zh*60+zm)*(z[0]==='-'?-1:1);}if(z==='-00:00')return result('ambiguous','negative zero offset may denote an unknown local offset',precision);if(o.timeZone)return result('ambiguous','offset and named zone supplied; consistency not checked',precision);return result('identified','explicit UTC offset',{instant:formatInstant(utc(...parts)-offset*60000,fraction),offset:z,...precision});}
  if(!o.timeZone)return result('ambiguous','local datetime has no time zone');
  if(y===1||y===9999)return result('unknown','named-zone evaluation near supported year boundary is unavailable',{timeZone:o.timeZone});
  const candidates=zoneCandidates(parts,o.timeZone,fraction);if(candidates===null)return result('unknown','time zone unavailable or unsupported in this runtime',{timeZone:o.timeZone,...precision});
  return result(candidates.length>1?'ambiguous':'unknown',candidates.length===0?'no matching local time found (possible clock gap)':candidates.length>1?'multiple matching instants (clock overlap)':'one matching instant found; uniqueness not established',{timeZone:o.timeZone,candidates,...precision,candidateCoverage:'sampled offsets; not exhaustive'});
 }
 const separated=/^(\d{1,2})([/.-])(\d{1,2})\2(\d{2}|\d{4})$/.exec(s);
 if((kind==='auto'||kind==='date'||kind==='datetime')&&separated){
  const a=Number(separated[1]),b=Number(separated[3]),short=separated[4].length===2,y=Number(separated[4])+(short?2000:0);
  const monthFirst=validDate(y,a,b),dayFirst=validDate(y,b,a);
  if(!monthFirst&&!dayFirst)return result('invalid','no valid Gregorian calendar order');
  if(kind==='datetime')return result('invalid','datetime requires time');
  if(short||monthFirst&&dayFirst&&a!==b)return result('ambiguous','date order or century remains unspecified');
  return result('identified','valid Gregorian date in the supported date orders',{calendar:'gregory',order:monthFirst&&dayFirst?'same-date-in-both-orders':monthFirst?'month-day-year':'day-month-year'});
 }
 if((kind==='auto'||kind==='time'||kind==='duration')&&/^\d{1,3}:\d{2}(?::\d{2})?$/.test(s)){
  const a=s.split(':').map(Number);if(a[1]>59||a.length===3&&a[2]>60||kind==='time'&&a[0]>23)return result('invalid','invalid time components');if(a.length===3&&a[2]===60)return kind==='duration'?result('invalid','invalid duration components'):result('unknown','leap second validity is not checked');
  if(kind==='auto')return a[0]>23?result('identified','elapsed duration notation',{interpretation:'duration'}):result('ambiguous','clock time or elapsed duration');return result('identified',kind==='time'?'clock time without date or zone':'duration notation',{interpretation:kind});
 }
 if(kind==='number'||kind==='quantity'||kind==='auto'){
  const q=/^([+-]?\d+(?:[.,]\d+)?)\s*([a-zA-Z°]+)?$/.exec(s);
  if(q){const num=q[1],unit=q[2];if(/[.,]\d{3}$/.test(num)&&!o.decimal)return result('ambiguous','decimal separator or grouping is unspecified',{unit:unit||null});
   if(o.decimal&&num.includes(o.decimal==='dot'?',':'.'))return result('unknown','separator may be grouping or unsupported under the stated decimal convention');
   if(kind==='quantity'&&!unit)return result('unknown','quantity unit missing');
   if(unit){if(kind==='number')return result('unknown','unit-bearing input is not a plain number',{unit});if(kind==='auto'&&unit==='m')return result('ambiguous','m may denote metres or minutes without explicit context',{unit});const known={ft:'foot',m:'metre',MB:'megabyte (decimal)',MiB:'mebibyte (binary)', '°F':'degrees Fahrenheit','°C':'degrees Celsius'};return Object.hasOwn(known,unit)?result('identified','recognized unit notation; source intent not verified and no conversion performed',{unit,meaning:known[unit]}):result('unknown','unit not recognized; no conversion performed',{unit});}
   if(kind==='auto')return result('ambiguous','bare number may represent a number, epoch, duration or quantity');
   return result('identified','number format identified; raw preserved');
  }
 }
 return result('unknown','format or interpretation unsupported');
}
export function dispatchValueContext066(operation,args){if(operation!=='inspectValueContext066')throw Error('Unsupported value context operation');return inspectValueContext066(args);}




// Metadata describes only explicitly labeled observations, never every number.
export const OUTPUT_CONVENTIONS066=Object.freeze({unlabelled:'Unknown unit/calendar/timezone/clock origin; do not infer from runtime locale.',conversion:'No automatic guessed conversion; explicit interpretation only.',precedence:'Individual source/field metadata takes precedence.',scope:'Origins and units apply only where individually labeled.'});


