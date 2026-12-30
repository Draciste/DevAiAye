const indicators=new Set(['heading','total','page','pageSize','filter','detail','selected','loading','empty','access','error','nextPage','range','category']);
export const indicatorNames=Object.freeze([...indicators]);
const states=['observed','missing-region','ambiguous-region','invalid-selector','document-or-route-changed','scope-changed',
 'reference-unavailable','source-unavailable','source-changed','cursor-out-of-range','collection-changed','unavailable'];
const dimensions=['rows','visibleRows','active','selected','distinctExactTargets','linkOccurrences','distinctVisibleTargets','visibleLinkOccurrences','distinctDisplayPaths','distinctVisiblePaths'];
const differences=['added','removed','moved','changed','duplicateBefore','duplicateAfter'];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=5000?n:null;
const pick=row=>({
 ...(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(typeof row?.snapshot==='string'?row.snapshot:'')?{snapshot:row.snapshot}:{}),
 distinctKeys:count(row?.counts?.keys?.distinct??row?.distinctKeys),inputCount:count(row?.inputCount),
 state:states.includes(row?.state)?row.state:'unavailable',
 ...Object.fromEntries(dimensions.map(k=>[k,count(row?.counts?.[k]??row?.[k])])),
 complete:(row?.coverage?.complete??row?.complete)===true,
 related:typeof row?.related==='boolean'?row.related:null,
 expanded:typeof row?.expanded==='boolean'?row.expanded:null
});
export function actionCollectionSummary(raw) {
 if(!raw?.before||!raw.after)return;
 const before=pick(raw.before),after=pick(raw.after);
 const comparison=raw.after.comparison??raw.comparison;
 const indicatorsChanged=Array.isArray(comparison?.metricChanges)?comparison.metricChanges.filter(k=>indicators.has(k)).slice(0,indicators.size):[];
 const controlChanges=Array.isArray(comparison?.controlChanges)?
   comparison.controlChanges.filter(k=>['expanded','related','inputCount'].includes(k)).slice(0,3):[];
 const change=comparison?.sameSampledRows===false||indicatorsChanged.length||controlChanges.length||
   before.state!==after.state&&after.state==='observed'?'change-observed':
   comparison?.sameSampledRows===true&&before.complete&&after.complete?'unchanged-sample':'unverified';
 return {before,after,change,observationMs:Number.isSafeInteger(raw.observationMs)&&raw.observationMs>=0?raw.observationMs:null,automaticReplay:false,
  ...(comparison?{comparison:{...Object.fromEntries(differences.map(k=>[k,count(comparison[k]?.count??comparison[k])])),
    controlChanges,metricChanges:indicatorsChanged,sameSampledRows:typeof comparison.sameSampledRows==='boolean'?comparison.sameSampledRows:null}}:{}),
  next:after.visibleRows&&after.selected===0?'Check the exact suggestion, its locality or stable ID, and the linked result separately before using Enter.':
   'Field readback is not a selection or a refreshed result. If safe after reconciliation, consider explicit keyDelayMs for key-sensitive fields.'};
}
