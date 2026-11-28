import {parseHTTPDate066} from './http-time066.mjs';
import {dataProperty066} from './data-boundary066.mjs';

export function parseRetryAfterValue(value,{now=Date.now(),budgetMs=Infinity,unavailable=false}={}){
 const result=(state,extra={})=>({state,...extra});
 if(value==null)return result(unavailable?'unavailable':'missing');
 if(typeof value!=='string'||value.length>256)return result('invalid',{reason:'unsupported-header-shape'});
 const header=value.replace(/^[ \t]+|[ \t]+$/g,'');
 let delayMs,format,date,deltaSeconds;
 if(/^\d+$/.test(header)){
  format='seconds';
  const seconds=Number(header);
  if(Number.isSafeInteger(seconds))deltaSeconds=seconds;
  delayMs=seconds*1000;
 }else{
  date=parseHTTPDate066(header,now);
  if(!date)return result('invalid',{reason:'unrecognized-format'});
  format='http-date';
  delayMs=Math.max(0,date.unixMilliseconds-now);
 }
 const notBefore=now+delayMs;
 const parsed={format,...(date?{date}:{}),...(deltaSeconds!==undefined?{deltaSeconds}:{})};
 if(!Number.isSafeInteger(delayMs)||!Number.isSafeInteger(notBefore)||notBefore>8640000000000000)
  return result('above-budget',{...parsed,reason:'time-outside-representable-range'});
 return result(delayMs>budgetMs?'above-budget':'valid',{...parsed,delayMs,notBeforeUTC:new Date(notBefore).toISOString()});
}

export function observeRetryAfter(value,{status,origin,now=Date.now(),budgetMs=Infinity,unavailable=false}={}){
 const {date,deltaSeconds,...observation}=parseRetryAfterValue(value,{now,budgetMs,unavailable});
 return {status,origin,observedAtUTC:new Date(now).toISOString(),...observation};
}

export function projectRetryAfter(value){
 const get=key=>dataProperty066(value,key);
 const state=get('state'),status=get('status'),origin=get('origin'),observedAtUTC=get('observedAtUTC');
 if(!['missing','unavailable','invalid','valid','above-budget'].includes(state)||
    !Number.isInteger(status)||status<300||status>599||typeof origin!=='string'||origin.length>2048)return undefined;
 try{const u=new URL(origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==origin)return undefined;}
 catch{return undefined;}
 const timestamp=x=>typeof x==='string'&&x.length<=27&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
 if(!timestamp(observedAtUTC))return undefined;
 const result={state,status,origin,observedAtUTC};
 const delayMs=get('delayMs'),notBeforeUTC=get('notBeforeUTC'),format=get('format'),reason=get('reason');
 if(Number.isSafeInteger(delayMs)&&delayMs>=0&&timestamp(notBeforeUTC)&&Date.parse(notBeforeUTC)-Date.parse(observedAtUTC)===delayMs)
  Object.assign(result,{delayMs,notBeforeUTC});
 if(state==='valid'&&result.delayMs===undefined)return undefined;
 if(['seconds','http-date'].includes(format))result.format=format;
 if(['unsupported-header-shape','unrecognized-format','time-outside-representable-range'].includes(reason))result.reason=reason;
 return result;
}
