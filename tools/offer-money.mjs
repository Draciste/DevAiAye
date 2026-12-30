// Consume the entire adjacent numeric token. A malformed group must never
// become a plausible prefix price. Preserve the observed spelling separately.
const iso = new Set(Intl.supportedValuesOf('currency'));
const named = {kč:'CZK',zł:'PLN',ft:'HUF',円:'JPY',yen:'JPY','€':'EUR','£':'GBP','₹':'INR','₩':'KRW','₽':'RUB','₺':'TRY','₫':'VND','₱':'PHP','₪':'ILS','฿':'THB','৳':'BDT',
  'us$':'USD','ca$':'CAD','c$':'CAD','au$':'AUD','a$':'AUD','nz$':'NZD','hk$':'HKD','sg$':'SGD','s$':'SGD','mx$':'MXN','r$':'BRL','د.إ':'AED','ر.س':'SAR','د.ك':'KWD','ج.م':'EGP','ج.م.':'EGP','د.ب':'BHD','د.ب.':'BHD','ریال':'IRR',rm:'MYR',rp:'IDR'};
// Currency symbols shared by multiple markets remain unresolved as ISO codes.
export const currencyCode = value => iso.has(value) ? value : Object.hasOwn(named,value.toLowerCase()) ? named[value.toLowerCase()] : /^\$\p{Zs}+US$/u.test(value) ? 'USD' : null;
const spellings=['R(?=\\p{Zs}+\\p{Nd})','[Kk][Čč]','[Zz][Łł]','Ft','FT','kr','Fr\\.','Rp','RM','Rs\\.','ج\\.م\\.?','د\\.ب\\.?','ریال','円','[Yy][Ee][Nn]','د\\.إ','ر\\.س','د\\.ك'];
// Unknown uppercase labels such as DPH must not consume the number before
// the scanner gets a chance to see its explicitly printed suffix currency.
const isoToken=[...iso].join('|');
const token = `(?:${isoToken}|${spellings.join('|')}|\\$\\p{Zs}+US|(?:CA|AU|NZ|HK|SG|US|MX|C|A|R|S)?\\$|\\p{Sc})`;
const horizontal='[\\p{Zs}\\u061c\\u200e\\u200f]';
const digits = `\\p{Nd}+(?:[.,'’\\u066b\\u066c\\p{Zs}]+\\p{Nd}+)*`;
const sign = '[+−﹣－-]';
const space = horizontal+'*';
const combination = new RegExp(
  `(?<![\\p{L}\\p{Nd}.,])(?<imajor>${digits})€(?<iminor>\\p{Nd}{2})(?![\\p{Nd}.,])`+
  '|(?<![\\p{L}+−-])(?:(?<outer>'+sign+')'+space+')?(?<pre>'+token+')'+space+'(?:(?<inner>'+sign+')'+space+')?(?<leading>'+digits+')'+
  '|(?:(?<![\\p{L}\\p{Nd}.,\\x27’+−-])|(?<=\\b(?:[Oo][Dd]|[Aa][Bb])))(?:(?<minus>'+sign+')'+space+')?(?<trailing>'+digits+')'+space+'(?<post>'+token+')(?!\\p{L})', 'gu');
const exactCurrency = new RegExp('^'+token+'$', 'u');
const trailingCurrency = new RegExp(`(?<!\\p{L})(${token})$`,'u');
const dangling = new RegExp(sign+space+'$', 'u');
const rangesPattern=new RegExp(`(?<![\\p{L}\\p{Nd}.,])(?:(?<left>${token})${space})?(?<minSign>${sign})?${space}(?<min>${digits})(?:€(?<loMinor>\\p{Nd}{2})|${space}(?<leftSuffix>${token}))?${space}(?:[‐‑‒–—−~～…-]|(?:až|to|bis|do|à|[Tt]hrough)(?!\\p{L}))${space}(?:(?<right>${token})${space})?(?<maxSign>${sign})?${space}(?<max>${digits})(?:€(?<hiMinor>\\p{Nd}{2})|${space}(?<suffix>${token})(?!\\p{L}))?`, 'gu');
const fractionDigits = new Map();
const formats=new Map();

function precision(currency) {
  const code=currencyCode(currency);
  if (!code) return 2;
  if (!fractionDigits.has(code)) fractionDigits.set(code,
    new Intl.NumberFormat('en', {style:'currency',currency:code}).resolvedOptions().maximumFractionDigits);
  return fractionDigits.get(code);
}
// Compatibility normalization alone turns footnotes and circled numbers
// into decimal digits. A single number must also use one set of digits.
// The page sampler uses this same function for competing stock counts.
export function decimalEvidence(raw) {
  let base=null, ambiguous=false, text='';
  for (const ch of raw) {
    if (/\p{Nd}/u.test(ch)) {
      const cp=ch.codePointAt(0);
      let start=cp;
      if (cp<=57) start=48;
      else while (/\p{Nd}/u.test(String.fromCodePoint(start-1))) start--;
      const digit=(cp-start)%10;
      if (base!==null && cp-digit!==base) ambiguous=true;
      base=cp-digit;
      text+=digit;
    } else {
      if (/[\p{No}\p{Nl}]/u.test(ch)) ambiguous=true;
      if (!/[\p{Zs}.,٫٬'’．，]/u.test(ch)) base=null;
      text+=ch;
    }
  }
  return {text,ambiguous};
}
function ascii(raw) {
  return decimalEvidence(raw).text.replace(/’/gu,"'").replace(/\p{Zs}/gu,' ');
}
function whole(value,locale,currency) {
  if (/^\d+$/u.test(value)) return value.replace(/^0+(?=\d)/u,'');
  const sep=value.match(/[^\d]/u)?.[0];
  if (!sep || !/[.,' ٬]/u.test(sep)) return null;
  const groups=value.split(sep);
  if (!/^\d{1,3}$/u.test(groups[0]) || !/^\d{3}$/u.test(groups.at(-1))) return null;
  const middle=groups.slice(1,-1);
  if(localeFormat(locale,currency)?.indian===true&&middle.length){
    if(groups[0].length>2||!middle.every(g=>/^\d{2}$/u.test(g)))return null;
  }else if(!middle.every(g=>/^\d{3}$/u.test(g)))return null;
  return groups.join('').replace(/^0+(?=\d)/u,'');
}
function localeFormat(locale,currency) {
  if(!locale)return null;
  // The separators for money can differ from those for plain decimals.
  const code=currency&&currencyCode(currency);
  const key=JSON.stringify([locale,code||null]);
  if(formats.has(key))return formats.get(key);
  let result=null;
  try {
    if(Intl.NumberFormat.supportedLocalesOf([locale]).length){
      const parts=new Intl.NumberFormat(locale,{useGrouping:'always',...(code?{style:'currency',currency:code,minimumFractionDigits:1,maximumFractionDigits:3}:{})}).formatToParts(12345678.1);
      result={decimal:parts.find(p=>p.type==='decimal')?.value,indian:parts.filter(p=>p.type==='integer').at(-2)?.value.length===2};
    }
  } catch { /* Invalid hints do not determine a format. */ }
  if(formats.size<128)formats.set(key,result);
  return result;
}
function amount(raw,currency,locale) {
  const n=ascii(raw).replace(/ *([.,٫]) */gu,'$1'), integer=whole(n,locale,currency);
  const last=n.match(/([.,٫])(\d+)$/u);
  if (!last) return integer;
  if(last[2].length>precision(currency))return localeFormat(locale,currency)?.decimal===last[1]&&n.indexOf(last[1])===last.index?null:integer;
  const prefix=n.slice(0,last.index), base=whole(prefix,locale,currency);
  if (base===null || prefix.includes(last[1])) return integer;
  if (integer!==null) {
    const mark=localeFormat(locale,currency)?.decimal;
    if (!mark) return null;
    if (mark!==last[1]) return integer;
  }
  return base+'.'+last[2];
}
const eveUnit=/\bInterstellar\s+Kredits?\b/i;
const namedIcelandicCurrency=/\bIcelandic\s+kr[oó]n(?:a|ur)\b|\bíslenskar?\s+krón(?:a|ur)\b/iu;
const evePriceHosts=new Set(['zkillboard.com','www.eveos.space','eve-kill.com','www.eve-webtools.com',
  'evefittingjs.web.app','eveship.fit','eveworkbench.com','www.eveworkbench.com','app.efa-tech.dev']);

export function resolveIskUnit({texts,url,locale}){
  const observations=texts.filter(text=>typeof text==='string');
  if(!observations.some(text=>/\bISK\b/i.test(text)))return null;
  const explicitGame=observations.some(text=>eveUnit.test(text));
  const explicitFiat=observations.some(text=>namedIcelandicCurrency.test(text));
  let gameSource=false;
  try{gameSource=evePriceHosts.has(new URL(url).hostname);}catch{}
  if((explicitGame||gameSource)&&explicitFiat)return {state:'conflicting-unit-evidence'};
  if(explicitGame||gameSource){
    const text=observations[0]??'';
    const match=/^\s*(?<number>\p{Nd}+(?:[.,'’\u066b\u066c\p{Zs}]+\p{Nd}+)*)\s*(?<suffix>[kmbt]?)\s+ISK(?:\s*\(Interstellar Kredits?\))?\s*$/iu.exec(text);
    const suffix=match?.groups.suffix.toLowerCase();
    const coefficient=match?amount(match.groups.number,'',locale):null;
    return {state:'game-unit-observed',unit:'eve-isk',basis:explicitGame?'explicit-unit-label':'game-data-source',
      ...(coefficient!==null?{coefficient,multiplierPower:{'':0,k:3,m:6,b:9,t:12}[suffix],displayPrecision:suffix?'abbreviated':'as-displayed'}:{})};
  }
  if(explicitFiat)return {state:'fiat-unit-observed',basis:'explicit-unit-label'};
  let icelandic=false;
  try{icelandic=new Intl.Locale(locale).language==='is';}catch{}
  return icelandic?{state:'fiat-unit-inferred',basis:'caller-supplied-icelandic-number-locale',
    limitation:'The numeric locale supports the currency interpretation; it does not independently identify the unit.'}:{state:'ambiguous-unit'};
}
const negative=(sign,value)=>sign&&sign!=='+'?'-'+value:value;
const recognized=c=>c==='R'||c==='YEN'||exactCurrency.test(c)&&(!/^[A-Z]{3}$/u.test(c)||iso.has(c));
const boundPrefix=/(?:^|[^\p{L}])(?:from(?: only)?|start(?:s|ing)? at|začín[áa](?: na| od)?|od|ab|desde|vanaf|à partir de|a partire da)\s*$/iu;

const width=raw=>raw.replace(/[！-～￥]/gu,ch=>ch==='￥'?'¥':String.fromCodePoint(ch.codePointAt(0)-0xfee0));
function foldedPriceLine(text){
  if(!/[\r\n\t]/u.test(text))return text;
  const folded=text.replace(/[\r\n\t]/gu,' ');
  const decimal='[+-−]? *\\p{Nd}+[ .,\'’\\u066b\\u066c\\p{Nd}]*';
  const prefix=new RegExp(`^ *(${token}) +${decimal}(?:[.,] *[–−-])? *$`,'u');
  const suffix=new RegExp(`^ *${decimal} *(${token}) *$`,'u');
  const hasDecimalBoundary=/\p{Nd}(?:[.,٫][\r\n\t]+|[\r\n\t]+[.,٫])\p{Nd}/u.test(text);
  const afterCurrency=new RegExp(`^ *(?:${token})[\\r\\n\\t]+\\p{Nd}`,'u');
  const beforeCurrency=new RegExp(`\\p{Nd}[\\r\\n\\t]+(?:${token}) *$`,'u');
  if(!hasDecimalBoundary&&!afterCurrency.test(text)&&!beforeCurrency.test(text))return text;
  const match=prefix.exec(folded)??suffix.exec(folded);
  // Keep the repair inside one amount, with no second loose digit group.
  return match&&recognized(match[1])&&!/\p{Nd} +\p{Nd}/u.test(folded)?folded:text;
}

function priceRanges(input,original,locale){
  return Array.from(input.matchAll(rangesPattern)).flatMap(match=>{
    const {left,right,suffix,min,max,minSign,maxSign,loMinor,hiMinor,leftSuffix}=match.groups;
    const currencies=[left,right,suffix,leftSuffix,loMinor||hiMinor?'€':null].filter(c=>c&&recognized(c));
    if(!currencies.length)return [];
    if(/^\s*[%％]/u.test(input.slice(match.index+match[0].length)))return [];
    const currency=currencies[0],code=currencyCode(currency)??currency;
    // Ordering is checked without converting exact decimal strings to binary floats.
    const low=loMinor?whole(ascii(min),locale,currency):amount(min,currency,locale);
    const high=hiMinor?whole(ascii(max),locale,currency):amount(max,currency,locale);
    const from=low===null?null:negative(minSign,loMinor?low+'.'+ascii(loMinor):low);
    const to=high===null?null:negative(maxSign,hiMinor?high+'.'+ascii(hiMinor):high);
    const parts=value=>value.replace(/^-/u,'').split('.');
    const [[a='',ad=''],[b='',bd='']]=[parts(from??''),parts(to??'')];
    const order=(a.length-b.length)||(a<b?-1:a>b?1:0)||
      (ad.padEnd(bd.length,'0')<bd.padEnd(ad.length,'0')?-1:ad.padEnd(bd.length,'0')>bd.padEnd(ad.length,'0')?1:0);
    const ordered=from!==null&&to!==null&&(from.startsWith('-')?
      !to.startsWith('-')||order>=0:!to.startsWith('-')&&order<=0);
    const raw=original.slice(match.index,match.index+match[0].length);
    const range=ordered&&!/^\p{Nd}/u.test(input.slice(match.index+match[0].length))&&
      currencies.every(c=>(currencyCode(c)??c)===code)?{from,to,currency,currencyCode:currencyCode(currency),raw}:null;
    return [{start:match.index,end:match.index+match[0].length,range}];
  });
}

// Strip only fractional padding, without rounding through Number.
const canonicalAmount=s=>s.includes('.')?s.replace(/0+$/u,'').replace(/\.$/u,''):s;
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
  const compact=width(field.majorFragment).replace(/\p{Zs}/gu,'');
  const inserted=compact.replace(/(\p{Nd})(?=[^\p{Nd}]*$)/u,d=>d+width(field.minorFragment));
  if(!lexicalMatch&&before!==inserted)return null;
  const amount=`${wholePrice.amount}.${minor}`;
  if(field.minorRole==='reference')return {unconfirmed:true};
  let basis='selected-minor-fragment';
  const label=field.declaredLabel&&priceCandidates({state:'observed',text:field.declaredLabel,language:field.language},locale);
  const normalizedCurrency=value=>currencyCode(value)??value;
  const agrees=label&&!label.unresolved&&label.candidates.length===1&&canonicalAmount(label.candidates[0].amount)===canonicalAmount(amount)&&
    normalizedCurrency(label.candidates[0].currency)===normalizedCurrency(wholePrice.currency);
  if(label?.candidates.length&&!agrees)return {unconfirmed:true};
  if(field.minorRole==='unlabelled-superscript'&&!agrees){
    if(!/^.*[\p{Zs}]\p{Nd}{1,4}$/u.test(observed.trim())&&!/\p{Nd}€$/u.test(width(field.majorFragment).trim()))return {unconfirmed:true};
    basis='unlabelled-superscript-heuristic';
  }
  return {...wholePrice,amount,raw:field.text,basis};
}

// Keep evidence intact. Stripping format characters could join two prices.
const splitNumber=/(?:[\p{Nd}.,٫٬]|[+−﹣－-](?![\p{Zs}\u061c\u200e\u200f]*\p{Nd}))\p{Zs}*[\p{Cf}\p{M}\p{Zl}\p{Zp}\v\f\u0085][\p{Zs}\p{Cf}\p{M}\p{Zl}\p{Zp}\v\f\u0085]*[\p{Nd}.,٫٬]/u;
// Reject a numeric expression before selecting its suffix or joining fragments.
// Keep unit rates (EUR/100 g) and product identifiers outside this grammar.
const mathOperator = '[⁄∕÷×✕*xX+＋]';
const moneyExpression = new RegExp(
  '\\p{Nd}\\s*(?:/|(?:'+token+'\\s*)?'+mathOperator+')\\s*(?:'+token+'\\s*)?\\p{Nd}', 'u');
export function priceCandidates(field,locale) {
  const candidates=[];
  if (field.state!=='observed') return {candidates};
  locale??=field.language;
  const evidence=[field.text,field.roleEvidence?.rendered?.text,field.declaredLabel,field.roleEvidence?.declaredLabel?.text]
    .filter(v=>typeof v==='string');
  const parts=field.source==='price-parts'?[field.fragments.major?.text,field.fragments.minor?.text]:[field.majorFragment,field.minorFragment];
  if([...evidence,parts.filter(v=>typeof v==='string').join('.')].some(v=>decimalEvidence(v).ambiguous))
    return {candidates,unresolved:true,reason:'ambiguous-numerals'};
  if(evidence.some(v=>splitNumber.test(v)))return {candidates,unresolved:true,reason:'interrupted-number'};
  if(evidence.some(v=>moneyExpression.test(width(v))))return {candidates,unresolved:true,reason:'numeric-expression'};
  if (field.source==='price-parts') {
    const [major,minor,currency]=['major','minor','currency'].map(k=>field.fragments[k]?.text.trim()??'');
    const normalizedCurrency=width(currency);
    const m=/^([+−﹣－-])?\s*(.+)$/u.exec(ascii(width(major))), part=ascii(width(minor));
    const base=m&&whole(m[2].replace(/[.,٫]$/u,''),locale,normalizedCurrency),places=precision(normalizedCurrency);
    if (base!=null && recognized(normalizedCurrency) && /^\d*$/u.test(part) && part.length===places){
      const context=width(field.roleEvidence?.rendered.text??'');
      const contextRanges=priceRanges(context,context,locale);
      if(contextRanges.length)return {candidates,unresolved:true,ranges:contextRanges.flatMap(({range})=>range?[range]:[])};
      const first=context.search(/\p{Nd}/u);
      const prefix=first<0?'':context.slice(0,first).trimEnd();
      const finalSign=prefix.match(/([+−﹣－-])$/u)?.[1];
      const unsigned=finalSign?prefix.slice(0,-1).trimEnd():prefix;
      const currencyPrefix=trailingCurrency.exec(unsigned);
      const declared=currencyPrefix&&recognized(currencyPrefix[1])?currencyPrefix[1]:null;
      const canonical=value=>currencyCode(value)??value;
      if(declared&&canonical(declared)!==canonical(normalizedCurrency))return {candidates,unresolved:true};
      const leading=declared?unsigned.slice(0,currencyPrefix.index).trimEnd():unsigned;
      const leadingSign=declared?leading.match(/([+−﹣－-])$/u)?.[1]:null;
      if(finalSign&&leadingSign||m[1]&&(finalSign??leadingSign)&&negative(m[1],'0')!==negative(finalSign??leadingSign,'0'))
        return {candidates,unresolved:true};
      const separate=finalSign??leadingSign;
      const parenthesized=/\([^()]*\p{Nd}[^()]*\)/u.test(context);
      const accounting=parenthesized&&field.accountingNegative===true;
      if(accounting&&(separate||m[1]))return {candidates,unresolved:true};
      const qualifier=boundPrefix.test(leadingSign?leading.slice(0,-1).trimEnd():leading)?'from':parenthesized&&!accounting?'parenthesized':null;
      candidates.push({amount:negative(m[1]??separate??(accounting?'-':null),places?base+'.'+part:base),
        currency:normalizedCurrency,raw:[major,minor,currency],...(qualifier?{qualifier}:{})});
    }
    return {candidates,unresolved:!candidates.length};
  }
  const top=field.source==='native-aria'?field.text.split('\n').filter(l=>l.startsWith('- ')).map(l=>l.slice(2)):null;
  const original=top?.join('\n')??field.text;
  const ariaMinor=top?.length===2?/^superscript:\s*["']?(\p{Nd}+)["']?$/u.exec(top[1])?.[1]:null;
  const fragment=(!top||ariaMinor)?fromMinor(field,top?top[0].replace(/^text:\s*/, ''):original,ariaMinor?ascii(ariaMinor):null,locale):null;
  if(!fragment&&field.minorFragment&&field.majorFragment&&field.minorRole&&original!==field.declaredLabel&&
    !/[.,٫]\s*$/u.test(field.majorFragment.trim())&&!/\p{Nd}[.,٫]\p{Nd}/u.test(original))
    return {candidates,unresolved:true,reason:'unresolved-minor-fragment'};
  if(fragment)return fragment.unconfirmed?{candidates,unresolved:true}:{candidates:[fragment],unresolved:false};
  // Keep offsets into the original string unchanged. Match whole crowns
  // only, without turning a range or a negative sign into a decimal suffix.
  const text=foldedPriceLine(width(original)).replace(/(?<=\d),[-–—](?=\s*(?:Kč|CZK)(?!\p{L}))/giu,'  ');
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
    const nextCurrency=after.match(new RegExp(`^${space}(${token})(?!\\p{L})`,'u'))?.[1];
    const partial=pre ? /^(?:[_‐‑‒–—−~～-]\s*\p{Nd}|[eE][+−-]?\p{Nd}|[a-z]\p{Nd}|\p{Nd}|\s*[.,٫]\s*\p{Nd})/u.test(after)||
                         (nextCurrency&&recognized(nextCurrency)&&(currencyCode(nextCurrency)??nextCurrency)!==(currencyCode(pre)??pre))
                      : /(?:\p{Nd}\s*[_‐‑‒–—−~～-]|\p{Nd}[eE][+−-]?)$/u.test(before)||post==='€'&&/^\p{Nd}/u.test(after);
    const looseDigits=/(?:\p{Nd}\p{Zs}*[\r\n\t]\s*)$/u.test(before)&&!pre||
      /^\p{Zs}*[\r\n\t]\s*\p{Nd}/u.test(after)&&pre;
    const scaled=/^\s*(?:[kKMmBb]|mi[ol]\.?|mil(?:lion[s]?|ion[yů]?|\.)|thousand|billion|tis(?:íc|\.)|tys\.|mld\.)(?!\p{L})/iu.test(after);
    // A shared currency may govern a pair of alternatives, not one price.
    const alternatives=/\p{Nd}\s+(?:a|nebo|and|or|und|oder|i|lub|et|ou|o|y)\s+$/iu.test(before)||
      /^\s+(?:a|nebo|and|or|und|oder|i|lub|et|ou|o|y)\s+\p{Nd}/iu.test(after);
    if(partial||looseDigits||scaled||alternatives){unresolved=true;continue;}
    const tokenText=leading??trailing??imajor;
    const major=imajor?whole(ascii(imajor),locale,currency):null;
    let number=imajor?(major===null?null:major+'.'+ascii(iminor)):amount(tokenText,currency,locale), basis;
    if(number===null&&field.source==='rendered-text'&&text.trim()===match[0].trim()){
      const split=/^(\d+)\s+(\d+)$/u.exec(ascii(tokenText));
      if(split&&split[2].length===precision(currency)){
        const proposed=whole(split[1],locale,currency)+'.'+split[2];
        if(field.minorFragment&&ascii(field.minorFragment)===split[2]){
          number=proposed;basis='rendered-minor-fragment';
        }else if(field.declaredLabel&&!observedSign&&!accounting){
          const label=priceCandidates({state:'observed',text:field.declaredLabel,language:field.language},locale);
          if(!label.unresolved&&label.candidates.length===1&&canonicalAmount(label.candidates[0].amount)===canonicalAmount(proposed)&&label.candidates[0].currency===currency){
            number=proposed;basis='same-node-aria-label';
          }
        }
      }
    }
    if (number===null || outer&&inner || dangling.test(before) || accounting&&observedSign) {
      unresolved=true;
      continue;
    }
    // Do not release a whole-number prefix if the subunit is uncertain.
    const sub=/^\s*(?:and\s+)?([+\-−]?\p{Nd}+(?:[.,]\p{Nd}+)?)\s*(hal(?:éř(?:e|ů)?)?|grosz(?:e|y)?|gr|cents?|centimes?|pence|penny|pennies|p)(?![\p{L}\p{N}])/iu.exec(after);
    if(sub){
      const code=currencyCode(currency),part=ascii(sub[1]);
      const unit=sub[2].toLowerCase();
      const agrees=unit.startsWith('hal')?code==='CZK':unit.startsWith('gr')?code==='PLN':
        unit.startsWith('p')?code==='GBP':['EUR','USD','CAD','AUD','NZD'].includes(code);
      if(!agrees||!/^\d{1,2}$/u.test(part)||!/^\d+$/u.test(number)||
        /^\s*(?:\p{Nd}|[+\-−])/u.test(after.slice(sub[0].length))){
        unresolved=true;continue;
      }
      number+='.'+part.padStart(2,'0');basis='named-minor-unit';
    }
    const lowerBound=boundPrefix.test(before);
    const raw=parenthesized?original.slice(opening.length-1,original.length-closing.length+1):original.slice(match.index,match.index+match[0].length+(sub?.[0].length??0));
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
