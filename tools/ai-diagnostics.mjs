const LIMIT = 100;
function obj(v, keys, label) {
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.getPrototypeOf(v) !== Object.prototype) throw new TypeError(`${label} must be a plain object`);
  for (const k of Object.keys(v)) if (!keys.includes(k)) throw new TypeError(`${label}: unexpected ${k}`);
  return v;
}
function str(v, label, max=200) { if (typeof v !== 'string' || !v.length || v.length > max) throw new TypeError(`${label} must be a bounded nonempty string`); return v; }
function arr(v, label) { if (!Array.isArray(v) || v.length > LIMIT) throw new TypeError(`${label} must be an array of at most ${LIMIT}`); return v; }
function enumeration(v, values, label) { if (!values.includes(v)) throw new TypeError(`${label}: unsupported value`); return v; }
function uniqueStrings(v, label) { const a=arr(v,label).map(x=>str(x,label)); if (new Set(a).size !== a.length) throw new TypeError(`${label}: duplicates`); return a; }
const layers=['host','process','transport','browser','renderer','page','application'];
const kinds=['progress','command_deadline','idle_expired','browser_wait','server_timeout','user_cancelled','resource_pressure','transport_unresponsive','page_discarded','page_frozen','renderer_active','application_waiting','network_pending','suspend','resume','clock_discontinuity','sensor_unavailable'];
const kindLayers={resource_pressure:['host','process'],transport_unresponsive:['transport'],page_discarded:['page'],page_frozen:['page'],renderer_active:['renderer'],application_waiting:['application'],network_pending:['application','browser','page'],suspend:['host','process','browser','page'],resume:['host','process','browser','page']};
const checks={command_deadline:'Inspect the command deadline and its observed operation state.',idle_expired:'Inspect the idle lifetime and most recent same-domain progress.',browser_wait:'Inspect the specific browser wait condition.',server_timeout:'Inspect the server timeout evidence and operation state.',user_cancelled:'Inspect cancellation and unresolved effects before any retry.',resource_pressure:'Compare bounded host resource samples with process activity.',transport_unresponsive:'Check transport health independently of the page.',page_discarded:'Inspect browser lifecycle and document identity before reattachment.',page_frozen:'Inspect browser lifecycle outside the page JavaScript.',renderer_active:'Compare renderer activity with application progress.',application_waiting:'Inspect application readiness and pending work.',network_pending:'Inspect the specific pending request and its state.',suspend:'Inspect host and guest lifecycle and monotonic clock continuity.',resume:'Inspect lifecycle and clock continuity after resume.',clock_discontinuity:'Re-establish timing from a continuous local monotonic clock.',sensor_unavailable:'Obtain the missing sensor if it is needed for the decision.'};
export function diagnoseProgress(input) {
  obj(input,['events'],'input');
  const events=arr(input.events,'events').map((e,i)=>{
    obj(e,['layer','kind','clock','detail'],'event'); enumeration(e.layer,layers,'layer'); enumeration(e.kind,kinds,'kind');
    if (kindLayers[e.kind] && !kindLayers[e.kind].includes(e.layer)) throw new TypeError('event kind is incompatible with layer');
    obj(e.clock,['domain','tick'],'clock'); str(e.clock.domain,'clock.domain');
    if (!Number.isFinite(e.clock.tick) || e.clock.tick < 0) throw new TypeError('clock.tick must be nonnegative and finite');
    if (e.detail !== undefined) str(e.detail,'detail',1000);
    return {...e,clock:{...e.clock}, inputIndex:i};
  });
  const domains=[...new Set(events.map(e=>e.clock.domain))].map(domain=>{
    const domainEvents=events.filter(e=>e.clock.domain===domain);
    const continuous=!domainEvents.some(e=>e.kind==='clock_discontinuity');
    const timeline=continuous ? domainEvents.slice().sort((a,b)=>a.clock.tick-b.clock.tick || a.inputIndex-b.inputIndex) : domainEvents;
    const progress=timeline.filter(e=>e.kind==='progress');
    const latestByLayer=Object.fromEntries(layers.flatMap(layer=>{ const matching=timeline.filter(e=>e.layer===layer); if (!matching.length) return []; const last=matching.at(-1); const tied=matching.filter(e=>e.clock.tick===last.clock.tick).length>1; return [[layer,continuous && !tied ? last : null]]; }));
    return {domain,timeline,timelineOrder:continuous?'tick':'unknown',lastProgress:continuous && progress.length && progress.filter(e=>e.clock.tick===progress.at(-1).clock.tick).length===1 ? progress.at(-1) : null,latestByLayer};
  });
  const observations=events.filter(e=>e.kind!=='progress').map(e=>({layer:e.layer,kind:e.kind,clock:e.clock,detail:e.detail ?? null,interpretation:'supplied_observation',nextCheck:checks[e.kind]}));
  return {domains,observations,missingLayers:layers.filter(l=>!events.some(e=>e.layer===l)),crossDomainOrder:'unknown',causality:'not established',currentState:'unknown; latest supplied events are historical and may not represent current state'};
}
export function recommendProbe(input) {
  obj(input,['hypotheses','probes','permissions','costUnit'],'input');
  const hypotheses=uniqueStrings(input.hypotheses,'hypotheses'); const permissions=uniqueStrings(input.permissions,'permissions');
  const costUnit=str(input.costUnit,'costUnit');
  const probes=arr(input.probes,'probes').map(p=>{
    obj(p,['id','separates','effects','requires','expectedOutput','cost'],'probe'); str(p.id,'probe.id');
    const separates=uniqueStrings(p.separates,'separates'); if (separates.some(x=>!hypotheses.includes(x))) throw new TypeError('probe references unknown hypothesis');
    const effects=uniqueStrings(p.effects,'effects'), requires=uniqueStrings(p.requires,'requires'); str(p.expectedOutput,'expectedOutput',1000);
    let cost=null;
    if (p.cost !== undefined && p.cost !== null) { obj(p.cost,['amount','unit','basis'],'cost'); if (!Number.isFinite(p.cost.amount)||p.cost.amount<0) throw new TypeError('invalid cost'); str(p.cost.unit,'cost.unit'); enumeration(p.cost.basis,['measured','estimated'],'cost.basis'); cost={...p.cost}; }
    return {id:p.id,separates,effects,requires,expectedOutput:p.expectedOutput,cost,eligible:requires.every(x=>permissions.includes(x)) && effects.every(x=>permissions.includes(x))};
  });
  if(new Set(probes.map(p=>p.id)).size!==probes.length) throw new TypeError('duplicate probe id');
  const useful=probes.filter(p=>p.eligible && p.separates.length>=2);
  const comparable=useful.filter(p=>p.cost?.unit===costUnit);
  comparable.sort((a,b)=>a.cost.amount-b.cost.amount || b.separates.length-a.separates.length || a.id.localeCompare(b.id));
  const chosen=comparable[0] ?? null;
  return {recommendation:chosen ? {...chosen,why:`May distinguish ${chosen.separates.join(', ')}; cost is ${chosen.cost.basis}.`} : null, candidates:probes, limitations:chosen ? ['Ranking uses the supplied single cost metric, not total cost to resolution.'] : ['No eligible discriminating probe with a comparable supplied cost.'],dispatch:false};
}
export const knownBridgeVersion=value=>typeof value==='string'&&value.length<=200&&/^\d+(?:\.\d+){1,3}(?:[-+][\w.-]+)?$/.test(value);
export function qualifyCapabilities(input) {
  obj(input,['environment','receipts'],'input');
  const keys=['browser','backend','runtime','build','platform','architecture','renderer','bridge','locale','timezone'];
  obj(input.environment,keys,'environment');
  for(const [k,v] of Object.entries(input.environment)) str(v,`environment.${k}`);
  const receipts=arr(input.receipts,'receipts').map(r=>{
    obj(r,['capability','status','environment','scope','reason','alternative'],'receipt'); str(r.capability,'capability'); enumeration(r.status,['declared','available','tested','degraded','unavailable','unknown'],'status');
    obj(r.environment,keys,'receipt.environment'); const deps=Object.keys(r.environment); if(!deps.length) throw new TypeError('receipt environment must identify dependencies');
    for(const [k,v] of Object.entries(r.environment)) str(v,`receipt.environment.${k}`);
    str(r.scope,'scope',1000); if(r.reason!==undefined) str(r.reason,'reason',1000); if(r.alternative!==undefined) str(r.alternative,'alternative',1000);
    const mandatory=['browser','backend','runtime','build'];
    // A DOM or locale check need not identify the bridge. Transport claims do.
    const needsBridge=/^(?:transport|bridge|extension|connection)(?:[.\/:_-]|$)/i.test(r.capability);
    if(needsBridge)mandatory.push('bridge');
    const missingDependencies=['available','tested','degraded'].includes(r.status) ?
     mandatory.filter(k=>!Object.hasOwn(r.environment,k)||k==='bridge'&&!knownBridgeVersion(r.environment[k])) : [];
    const differences=deps.filter(k=>input.environment[k] !== r.environment[k]).map(k=>({field:k,previous:r.environment[k],current:input.environment[k] ?? null}));
    return {capability:r.capability,status:(differences.length || missingDependencies.length)?'unknown':r.status,originalStatus:r.status,source:'caller_claim',scope:r.scope,dependencies:deps,valid:differences.length===0 && missingDependencies.length===0,missingDependencies,differences,reason:r.reason??null,alternative:r.alternative??null};
  });
  return {receipts,limitations:['A tested scope is limited to the supplied operation and environment; it does not establish physical GPU acceleration.']};
}
function numberInterpret(raw, locale) {
  if (!['cs-CZ','en-US'].includes(locale)) return {status:'uncertain',reason:'unsupported or missing locale'};
  const re=locale==='cs-CZ' ? /^[+-]?(?:\d+|\d{1,3}([\u00a0\u202f ])\d{3}(?:\1\d{3})*)(?:,\d+)?$/u : /^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u;
  if(!re.test(raw)) return {status:'uncertain',reason:'invalid or ambiguous numeric syntax'};
  const normalized=locale==='cs-CZ'?raw.replace(/[\u00a0\u202f ]/gu,'').replace(',','.'):raw.replace(/,/g,'');
  const significant=normalized.replace(/^[+-]/,'').replace('.','').replace(/^0+/,'');
  if(significant.length>15) return {status:'uncertain',reason:'number exceeds conservative numeric precision'};
  const value=Number(normalized); if (value===0 && /[1-9]/.test(normalized)) return {status:'uncertain',reason:'nonzero number underflow'}; if (!Number.isFinite(value)) return {status:'uncertain',reason:'number outside finite range'};
  return {status:'interpreted',value,reason:'explicit locale and strict grouping'};
}
function dateInterpret(raw,locale) {
  if (!['cs-CZ','en-US'].includes(locale)) return {status:'uncertain',reason:'unsupported or missing locale'};
  const match=locale==='cs-CZ'?/^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})$/.exec(raw):/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if(!match) return {status:'uncertain',reason:'unsupported date or timestamp syntax'};
  const a=+match[1],b=+match[2],y=+match[3], m=locale==='cs-CZ'?b:a,d=locale==='cs-CZ'?a:b;
  if(y<1 || m<1 || m>12 || d<1 || d>new Date(Date.UTC(y<100?y+400:y,m,0)).getUTCDate()) return {status:'uncertain',reason:'invalid calendar date'};
  return {status:'interpreted',value:`${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,reason:'explicit locale; calendar date only'};
}
function timestampInterpret(raw) {
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(raw);
  if(!m) return {status:'uncertain',reason:'timestamp requires supported ISO syntax and an explicit numeric offset or Z'};
  const [,ys,ms,ds,hs,mins,ss,,zone]=m;
  const y=+ys, month=+ms, day=+ds, hour=+hs, minute=+mins, second=+ss;
  const days=new Date(Date.UTC(y<100?y+400:y,month,0)).getUTCDate();
  if(y<1 || month<1 || month>12 || day<1 || day>days || hour>23 || minute>59 || second>59) return {status:'uncertain',reason:'invalid calendar timestamp'};
  if(zone==='-00:00') return {status:'uncertain',reason:'unknown offset'};
  if(zone!=='Z') { const oh=+zone.slice(1,3), om=+zone.slice(4); if(oh>14 || om>59 || (oh===14 && om!==0)) return {status:'uncertain',reason:'unsupported numeric offset'}; }
  const stamp=Date.parse(raw);
  if(!Number.isFinite(stamp)) return {status:'uncertain',reason:'timestamp outside supported range'};
  return {status:'interpreted',value:new Date(stamp).toISOString(),reason:'explicit offset determines instant; named timezone not checked'};
}
export function interpretField(input) {
  obj(input,['raw','kind','locale','unit','currency','timezone','ocrUncertain'],'input');
  if(typeof input.raw!=='string'||input.raw.length>10000) throw new TypeError('raw must be a bounded string');
  enumeration(input.kind,['number','date','timestamp','text','identifier','filename'],'kind');
  for(const k of ['locale','unit','currency','timezone']) if(input[k]!==undefined) str(input[k],k);
  if(input.ocrUncertain!==undefined && typeof input.ocrUncertain!=='boolean') throw new TypeError('ocrUncertain must be boolean');
  let interpretation=input.kind==='number'?numberInterpret(input.raw,input.locale):input.kind==='date'?dateInterpret(input.raw,input.locale):input.kind==='timestamp'?timestampInterpret(input.raw):{status:'uncertain',reason:'text is preserved without equality inference'};
  if(input.ocrUncertain && interpretation.status==='interpreted') interpretation={status:'uncertain',reason:'OCR uncertainty',candidate:interpretation.value};
  const nfc=input.raw.normalize('NFC');
  return {raw:input.raw,kind:input.kind,basis:{locale:input.locale??null,unit:input.unit??null,currency:input.currency??null,timezone:input.timezone??null,ocrUncertain:input.ocrUncertain??false},interpretation,unicode:{nfcDiffers:nfc!==input.raw,mixedLatinCyrillic:/\p{Script=Latin}/u.test(input.raw) && /\p{Script=Cyrillic}/u.test(input.raw),bidiControls:/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(input.raw),zeroWidth:/[\u200b-\u200d\u2060\ufeff]/u.test(input.raw),normalization:'diagnostic only; no equality inferred'}};
}
