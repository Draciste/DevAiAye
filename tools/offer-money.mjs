// Consume the entire adjacent numeric token. A malformed group must never
// become a plausible prefix price. Preserve the observed spelling separately.
const iso = new Set(Intl.supportedValuesOf('currency'));
const token = "(?:[A-Z]{3}|Kč|円|(?:CA|AU|NZ|HK|SG|US|C|A)?\\$|\\p{Sc})";
const digits = "\\p{Nd}+(?:[.,'’\\u066b\\u066c\\s]+\\p{Nd}+)*";
const sign = '[+−﹣－-]';
const space = '[\\s\\u061c\\u200e\\u200f]*';
const combination = new RegExp(
  '(?<![\\p{L}+−-])(?:(?<outer>'+sign+')'+space+')?(?<pre>'+token+')'+space+'(?:(?<inner>'+sign+')'+space+')?(?<leading>'+digits+')' +
  '|(?<![\\p{L}\\p{Nd}.,\\x27’+−-])(?:(?<minus>'+sign+')'+space+')?(?<trailing>'+digits+')'+space+'(?<post>'+token+')(?!\\p{L})', 'gu');
const exactCurrency = new RegExp('^'+token+'$', 'u');
const dangling = new RegExp(sign+space+'$', 'u');
const fractionDigits = new Map();

function precision(currency) {
  if (!iso.has(currency)) return currency === '円' ? 0 : 2;
  if (!fractionDigits.has(currency)) fractionDigits.set(currency,
    new Intl.NumberFormat('en', {style:'currency',currency}).resolvedOptions().maximumFractionDigits);
  return fractionDigits.get(currency);
}
function ascii(raw) {
  return raw.replace(/\p{Nd}/gu, d => {
    if (d >= '0' && d <= '9') return d;
    const cp=d.codePointAt(0);
    let start=cp;
    while (/\p{Nd}/u.test(String.fromCodePoint(start-1))) start--;
    return String((cp-start)%10);
  }).replace(/’/gu,"'").replace(/\s/gu,' ');
}
function whole(value) {
  if (/^\d+$/u.test(value)) return value.replace(/^0+(?=\d)/u,'');
  const sep=value.match(/[^\d]/u)?.[0];
  if (!sep || !/[.,' ٬]/u.test(sep)) return null;
  const groups=value.split(sep);
  if (!/^\d{1,3}$/u.test(groups[0]) || !/^\d{3}$/u.test(groups.at(-1))) return null;
  const middle=groups.slice(1,-1);
  if (!middle.every(g=>/^\d{3}$/u.test(g)) &&
      !(groups[0].length<=2 && middle.every(g=>/^\d{2}$/u.test(g)))) return null;
  return groups.join('').replace(/^0+(?=\d)/u,'');
}
function decimalMark(locale) {
  try {
    if (!locale || !Intl.NumberFormat.supportedLocalesOf([locale]).length) return null;
    return new Intl.NumberFormat(locale).formatToParts(1.1).find(p=>p.type==='decimal')?.value;
  } catch { return null; }
}
function amount(raw,currency,locale) {
  const n=ascii(raw).replace(/ *([.,٫]) */gu,'$1'), integer=whole(n);
  const last=n.match(/([.,٫])(\d+)$/u);
  if (!last || last[2].length>precision(currency)) return integer;
  const prefix=n.slice(0,last.index), base=whole(prefix);
  if (base===null || prefix.includes(last[1])) return integer;
  if (integer!==null) {
    const mark=decimalMark(locale);
    if (!mark) return null;
    if (mark!==last[1]) return integer;
  }
  return base+'.'+last[2];
}
const negative=(sign,value)=>sign&&sign!=='+'?'-'+value:value;
const recognized=c=>exactCurrency.test(c)&&(!/^[A-Z]{3}$/u.test(c)||iso.has(c));

export function priceCandidates(field,locale) {
  const candidates=[];
  if (field.state!=='observed') return {candidates};
  if (field.source==='price-parts') {
    const [major,minor,currency]=['major','minor','currency'].map(k=>field.fragments[k].text.trim());
    const m=/^([+−﹣－-])?\s*(.+)$/u.exec(ascii(major)), part=ascii(minor);
    const base=m&&whole(m[2].replace(/[.,٫]$/u,''));
    if (base!=null && recognized(currency) && /^\d+$/u.test(part) && part.length===precision(currency))
      candidates.push({amount:negative(m[1],base+'.'+part),currency,raw:[major,minor,currency]});
    return {candidates,unresolved:!candidates.length};
  }
  const text=field.source==='native-aria'?field.text.split('\n').filter(l=>l.startsWith('- ')).map(l=>l.slice(2)).join('\n'):field.text;
  let unresolved=false;
  for (const match of text.matchAll(combination)) {
    const {pre,post,outer,inner,minus,leading,trailing}=match.groups;
    const currency=pre??post;
    if (!recognized(currency)) continue;
    const before=text.slice(0,match.index), after=text.slice(match.index+match[0].length);
    const accounting=before.trimEnd().endsWith('(')&&after.trimStart().startsWith(')');
    const observedSign=outer??inner??minus;
    // Unknown separators, range and exponent spellings would otherwise yield
    // just the numeric prefix or suffix, even though the full value was read.
    const partial=pre ? /^(?:[_‐‑‒–—−-]\s*\p{Nd}|[eE][+−-]?\p{Nd}|[a-z]\p{Nd})/u.test(after)
                      : /(?:\p{Nd}\s*[_‐‑‒–—−-]|\p{Nd}[eE][+−-]?)$/u.test(before);
    if(partial){unresolved=true;continue;}
    const tokenText=leading??trailing;
    let number=amount(tokenText,currency,locale??field.language), basis;
    if(number===null&&field.source==='rendered-text'&&text.trim()===match[0].trim()){
      const split=/^(\d+)\s+(\d+)$/u.exec(ascii(tokenText));
      if(split&&split[2].length===precision(currency)){
        const proposed=whole(split[1])+'.'+split[2];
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
    candidates.push({amount:negative(accounting?'-':observedSign,number),currency,raw:match[0],...(basis?{basis}:{})});
  }
  return {candidates,unresolved};
}
