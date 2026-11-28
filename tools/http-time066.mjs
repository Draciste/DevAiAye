// RFC 9110 HTTP-date only; returned milliseconds are Unix UTC. No locale parser.
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const shortDays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const longDays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// Positive UTC insertions from the NIST leap-second table, checked 2026-11-23.
// Update against the official table when a new insertion is announced.
const leapDays=new Set([
 '1972-06-30','1972-12-31','1973-12-31','1974-12-31','1975-12-31','1976-12-31','1977-12-31',
 '1978-12-31','1979-12-31','1981-06-30','1982-06-30','1983-06-30','1985-06-30','1987-12-31',
 '1989-12-31','1990-12-31','1992-06-30','1993-06-30','1994-06-30','1995-12-31','1997-06-30',
 '1998-12-31','2005-12-31','2008-12-31','2012-06-30','2015-06-30','2016-12-31'
]);
export function parseHTTPDate066(value,referenceNow=Date.now()){
 if(typeof value!=='string'||value.length>128||!Number.isSafeInteger(referenceNow)||referenceNow<0||referenceNow>8640000000000000)return null;
 let m=/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat), (\d{2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(value),weekday,day,month,year,hour,minute,second,format;
 if(m){[,weekday,day,month,year,hour,minute,second]=m;format='IMF-fixdate';}
 else if((m=/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), (\d{2})-(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-(\d{2}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(value))){[,weekday,day,month,year,hour,minute,second]=m;format='rfc850-date';}
 else if((m=/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) ( \d|\d{2}) (\d{2}):(\d{2}):(\d{2}) (\d{4})$/.exec(value))){[,weekday,month,day,hour,minute,second,year]=m;format='asctime-date';}
 else return null;
 year=Number(year);day=Number(day);hour=Number(hour);minute=Number(minute);second=Number(second);const mo=months.indexOf(month);
 if(day<1||hour>23||minute>59||second>60||second===60&&(hour!==23||minute!==59))return null;
 if(format==='rfc850-date'){
  // Resolve the century before accepting/rejecting a date such as Feb 29.
  const limit=new Date(referenceNow),latestYear=limit.getUTCFullYear()+50;
  year+=Math.floor((latestYear-year)/100)*100;
  if(year===latestYear){
   limit.setUTCFullYear(latestYear);
   const position=(month,day,hour,minute,second)=>((((month*32+day)*24+hour)*60+minute)*60+second);
   if(position(mo,day,hour,minute,second)>position(limit.getUTCMonth(),limit.getUTCDate(),limit.getUTCHours(),limit.getUTCMinutes(),limit.getUTCSeconds()))year-=100;
  }
 }
 if(year<1)return null;
 const date=new Date(0);date.setUTCFullYear(year,mo,day);date.setUTCHours(hour,minute,Math.min(second,59),0);
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==mo||date.getUTCDate()!==day)return null;
 if((format==='rfc850-date'?longDays:shortDays)[date.getUTCDay()]!==weekday)return null;
 if(second===60){
  if(!leapDays.has(date.toISOString().slice(0,10)))return null;
  // POSIX omits the inserted second. Fold forward, never to the preceding :59.
  return {unixMilliseconds:date.getTime()+1000,format,leapSecond:true};
 }
 return {unixMilliseconds:date.getTime(),format};
}
