// Consume the entire adjacent numeric token. A malformed group must never
// become a plausible prefix price. Preserve the observed spelling separately.
const iso = new Set(Intl.supportedValuesOf('currency'));
const named = {kč:'CZK',zł:'PLN',ft:'HUF',円:'JPY','€':'EUR','£':'GBP','₹':'INR','₩':'KRW','₽':'RUB','₺':'TRY','₫':'VND','₱':'PHP','₪':'ILS',
  'us$':'USD','ca$':'CAD','c$':'CAD','au$':'AUD','a$':'AUD','nz$':'NZD','hk$':'HKD','sg$':'SGD','s$':'SGD','mx$':'MXN','r$':'BRL','د.إ':'AED','ر.س':'SAR','د.ك':'KWD',rm:'MYR',rp:'IDR'};
// Currency symbols shared by multiple markets remain unresolved as ISO codes.
export const currencyCode = value => iso.has(value) ? value : Object.hasOwn(named,value.toLowerCase()) ? named[value.toLowerCase()] : null;
const spellings=['Kč','kč','zł','ZŁ','Ft','FT','kr','Fr\\.','Rp','RM','円','د\\.إ','ر\\.س','د\\.ك'];
const token = `(?:[A-Z]{3}|${spellings.join('|')}|(?:CA|AU|NZ|HK|SG|US|MX|C|A|R|S)?\\$|\\p{Sc})`;
const horizontal='[\\p{Zs}\\u061c\\u200e\\u200f]';
const digits = `\\p{Nd}+(?:[.,'’\\u066b\\u066c\\p{Zs}]+\\p{Nd}+)*`;
const sign = '[+−﹣－-]';
const space = horizontal+'*';
const combination = new RegExp(
  `(?<![\\p{L}\\p{Nd}.,])(?<imajor>${digits})€(?<iminor>\\p{Nd}{2})(?![\\p{Nd}.,])`+
  '|(?<![\\p{L}+−-])(?:(?<outer>'+sign+')'+space+')?(?<pre>'+token+')'+space+'(?:(?<inner>'+sign+')'+space+')?(?<leading>'+digits+')'+
  '|(?:(?<![\\p{L}\\p{Nd}.,\\x27’+−-])|(?<=\\b(?:od|ab)))(?:(?<minus>'+sign+')'+space+')?(?<trailing>'+digits+')'+space+'(?<post>'+token+')(?!\\p{L})', 'gu');
const exactCurrency = new RegExp('^'+token+'$', 'u');
const dangling = new RegExp(sign+space+'$', 'u');
const rangesPattern=new RegExp(`(?<![\\p{L}\\p{Nd}.,])(?:(?<left>${token})${space})?(?<min>${digits})${space}[‐‑‒–—−~～-]${space}(?:(?<right>${token})${space})?(?<max>${digits})(?:${space}(?<suffix>${token})(?!\\p{L}))?`, 'gu');
const fractionDigits = new Map();
const formats=new Map();

function precision(currency) {
  const code=currencyCode(currency);
  if (!code) return 2;
  if (!fractionDigits.has(code)) fractionDigits.set(code,
    new Intl.NumberFormat('en', {style:'currency',currency:code}).resolvedOptions().maximumFractionDigits);
  return fractionDigits.get(code);
}
function ascii(raw) {
  return raw.replace(/\p{Nd}/gu, d => {
    if (d >= '0' && d <= '9') return d;
    const cp=d.codePointAt(0);
    let start=cp;
    while (/\p{Nd}/u.test(String.fromCodePoint(start-1))) start--;
    return String((cp-start)%10);
  }).replace(/’/gu,"'").replace(/\p{Zs}/gu,' ');
}
function whole(value,locale) {
  if (/^\d+$/u.test(value)) return value.replace(/^0+(?=\d)/u,'');
  const sep=value.match(/[^\d]/u)?.[0];
  if (!sep || !/[.,' ٬]/u.test(sep)) return null;
  const groups=value.split(sep);
  if (!/^\d{1,3}$/u.test(groups[0]) || !/^\d{3}$/u.test(groups.at(-1))) return null;
  const middle=groups.slice(1,-1);
  if(localeFormat(locale)?.indian===true&&middle.length){
    if(groups[0].length>2||!middle.every(g=>/^\d{2}$/u.test(g)))return null;
  }else if(!middle.every(g=>/^\d{3}$/u.test(g)))return null;
  return groups.join('').replace(/^0+(?=\d)/u,'');
}
function localeFormat(locale) {
  if(!locale)return null;
  if(formats.has(locale))return formats.get(locale);
  let result=null;
  try {
    if(Intl.NumberFormat.supportedLocalesOf([locale]).length){
      const parts=new Intl.NumberFormat(locale,{useGrouping:'always'}).formatToParts(12345678.1);
      result={decimal:parts.find(p=>p.type==='decimal')?.value,indian:parts.filter(p=>p.type==='integer').at(-2)?.value.length===2};
    }
  } catch { /* Invalid hints do not determine a format. */ }
  if(formats.size<128)formats.set(locale,result);
  return result;
}
function amount(raw,currency,locale) {
  const n=ascii(raw).replace(/ *([.,٫]) */gu,'$1'), integer=whole(n,locale);
  const last=n.match(/([.,٫])(\d+)$/u);
  if (!last) return integer;
  if(last[2].length>precision(currency))return localeFormat(locale)?.decimal===last[1]&&n.indexOf(last[1])===last.index?null:integer;
  const prefix=n.slice(0,last.index), base=whole(prefix,locale);
  if (base===null || prefix.includes(last[1])) return integer;
  if (integer!==null) {
    const mark=localeFormat(locale)?.decimal;
    if (!mark) return null;
    if (mark!==last[1]) return integer;
  }
  return base+'.'+last[2];
}
const negative=(sign,value)=>sign&&sign!=='+'?'-'+value:value;
const recognized=c=>exactCurrency.test(c)&&(!/^[A-Z]{3}$/u.test(c)||iso.has(c));

const width=raw=>raw.replace(/[！-～￥]/gu,ch=>ch==='￥'?'¥':String.fromCodePoint(ch.codePointAt(0)-0xfee0));

function priceRanges(input,original,locale){
  return Array.from(input.matchAll(rangesPattern)).flatMap(match=>{
    const {left,right,suffix,min,max}=match.groups;
    const currencies=[left,right,suffix].filter(c=>c&&recognized(c));
    if(!currencies.length)return [];
    const currency=currencies[0],code=currencyCode(currency)??currency;
    const low=amount(min,currency,locale),high=amount(max,currency,locale);
    const raw=original.slice(match.index,match.index+match[0].length);
    const range=low!==null&&high!==null&&currencies.every(c=>(currencyCode(c)??c)===code)?
      {from:low,to:high,currency,currencyCode:currencyCode(currency),raw}:null;
    return [{start:match.index,end:match.index+match[0].length,range}];
  });
}

function fromMinor(field,observed,minors,locale){
  if(!field.majorFragment||!field.minorFragment)return null;
  const minor=ascii(field.minorFragment);
  if(!/^\d+$/u.test(minor)||minors&&minors!==minor)return null;
  const base=priceCandidates({state:'observed',text:field.majorFragment,language:field.language},locale);
  if(base.unresolved||base.candidates.length!==1)return null;
  const [wholePrice]=base.candidates;
  const digits=wholePrice.amount.replace(/^-/u,'');
  if(!/^\d+$/u.test(digits)||minor.length!==precision(wholePrice.currency))return null;
  const before=width(observed).replace(/\p{Zs}/gu,'');
  const lexicalMatch=before===width(field.majorFragment).replace(/\p{Zs}/gu,'')+width(field.minorFragment)||
    before===width(field.majorFragment).replace(/\p{Zs}/gu,'');
  if(!lexicalMatch)return null;
  const amount=`${wholePrice.amount}.${minor}`;
  let basis='selected-minor-fragment';
  if(field.minorRole==='unlabelled-superscript'&&!/\p{Nd}€$/u.test(width(field.majorFragment).trim())){
    const label=field.declaredLabel&&priceCandidates({state:'observed',text:field.declaredLabel,language:field.language},locale);
    if(!label||label.unresolved||label.candidates.length!==1||label.candidates[0].amount!==amount||
       label.candidates[0].currency!==wholePrice.currency){
      if(!/^.*[\p{Zs}]\p{Nd}{1,4}$/u.test(observed.trim()))return {unconfirmed:true};
      basis='unlabelled-superscript-heuristic';
    }
  }
  return {...wholePrice,amount,raw:field.text,basis};
}

export function priceCandidates(field,locale) {
  const candidates=[];
  if (field.state!=='observed') return {candidates};
  locale??=field.language;
  if (field.source==='price-parts') {
    const [major,minor,currency]=['major','minor','currency'].map(k=>field.fragments[k]?.text.trim()??'');
    const normalizedCurrency=width(currency);
    const m=/^([+−﹣－-])?\s*(.+)$/u.exec(ascii(width(major))), part=ascii(width(minor));
    const base=m&&whole(m[2].replace(/[.,٫]$/u,''),locale),places=precision(normalizedCurrency);
    if (base!=null && recognized(normalizedCurrency) && /^\d*$/u.test(part) && part.length===places)
      candidates.push({amount:negative(m[1],places?base+'.'+part:base),currency:normalizedCurrency,raw:[major,minor,currency]});
    return {candidates,unresolved:!candidates.length};
  }
  const top=field.source==='native-aria'?field.text.split('\n').filter(l=>l.startsWith('- ')).map(l=>l.slice(2)):null;
  const original=top?.join('\n')??field.text;
  const ariaMinor=top?.length===2?/^superscript:\s*["']?(\p{Nd}+)["']?$/u.exec(top[1])?.[1]:null;
  const fragment=(!top||ariaMinor)?fromMinor(field,top?top[0].replace(/^text:\s*/, ''):original,ariaMinor?ascii(ariaMinor):null,locale):null;
  if(fragment)return fragment.unconfirmed?{candidates,unresolved:true}:{candidates:[fragment],unresolved:false};
  const text=width(original);
  const rangeSpans=priceRanges(text,original,locale);
  let unresolved=rangeSpans.length>0;
  for (const match of text.matchAll(combination)) {
    if(rangeSpans.some(r=>r.start<match.index+match[0].length&&r.end>match.index))continue;
    const {pre,post,outer,inner,minus,leading,trailing,imajor,iminor}=match.groups;
    const currency=pre??post??'€';
    if (!recognized(currency)) continue;
    const before=text.slice(0,match.index), after=text.slice(match.index+match[0].length);
    const opening=before.trimEnd(),closing=after.trimStart();
    const parenthesized=opening.endsWith('(')&&closing.startsWith(')');
    const accounting=parenthesized&&field.accountingNegative===true;
    const observedSign=outer??inner??minus;
    // Unknown separators, range and exponent spellings would otherwise yield
    // just the numeric prefix or suffix, even though the full value was read.
    const partial=pre ? /^(?:[_‐‑‒–—−~～-]\s*\p{Nd}|[eE][+−-]?\p{Nd}|[a-z]\p{Nd}|\p{Nd}|\s*[.,٫]\s*\p{Nd})/u.test(after)
                      : /(?:\p{Nd}\s*[_‐‑‒–—−~～-]|\p{Nd}[eE][+−-]?)$/u.test(before);
    if(partial){unresolved=true;continue;}
    const tokenText=leading??trailing??imajor;
    const major=imajor?whole(ascii(imajor),locale):null;
    let number=imajor?(major===null?null:major+'.'+ascii(iminor)):amount(tokenText,currency,locale), basis;
    if(number===null&&field.source==='rendered-text'&&text.trim()===match[0].trim()){
      const split=/^(\d+)\s+(\d+)$/u.exec(ascii(tokenText));
      if(split&&split[2].length===precision(currency)){
        const proposed=whole(split[1],locale)+'.'+split[2];
        if(field.minorFragment&&ascii(field.minorFragment)===split[2]){
          number=proposed;basis='rendered-minor-fragment';
        }else if(field.declaredLabel&&!observedSign&&!accounting){
          const label=priceCandidates({state:'observed',text:field.declaredLabel,language:field.language},locale);
          if(!label.unresolved&&label.candidates.length===1&&label.candidates[0].amount===proposed&&label.candidates[0].currency===currency){
            number=proposed;basis='same-node-aria-label';
          }
        }
      }
    }
    if (number===null || outer&&inner || dangling.test(before) || accounting&&observedSign) {
      unresolved=true;
      continue;
    }
    const lowerBound=/(?:^|[^\p{L}])(?:from|starting at|od|ab|à partir de|a partire da)\s*$/iu.test(before);
    const raw=parenthesized?original.slice(opening.length-1,original.length-closing.length+1):original.slice(match.index,match.index+match[0].length);
    candidates.push({amount:negative(accounting?'-':observedSign,number),currency,raw,
      ...(basis?{basis}:{}),...(lowerBound?{qualifier:'from'}:{}),...(parenthesized&&!accounting?{qualifier:lowerBound?'from':'parenthesized'}:{})});
  }
  if(!candidates.length&&!unresolved&&field.currencyHint){
    const raw=original.trim().replace(/^text:\s*/u,'');
    const price=width(raw).match(new RegExp(`^(?<num>${digits})(?:[.,]${space}[−–-])?$`,'u'));
    if(price){
      const number=amount(price.groups.num,field.currencyHint,locale);
      if(number===null)unresolved=true;
      else candidates.push({amount:number,currency:field.currencyHint,raw,basis:'caller-declared-currency'});
    }
  }
  const ranges=rangeSpans.flatMap(x=>x.range?[x.range]:[]);
  return {candidates,unresolved,...(ranges.length?{ranges}:{})};
}
