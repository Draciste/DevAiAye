// Presentation only: the caller already retained exactly this full acquisition.
// Dynamic source/task/error/coverage signals stay here; verbose measured detail
// remains available through the original owner's existing result store.
export function compactReadiness087(full,original){
 const {assessment,native,content,limits,diagnostics,budget,verification,...rest}=full;
 const phases=Object.values(diagnostics?.phaseCosts??{}),phaseSummary={attempts:phases.reduce((a,p)=>a+p.count,0),measuredMs:phases.reduce((a,p)=>a+p.totalMs,0),maxMs:phases.reduce((a,p)=>Math.max(a,p.maxMs),0)};
 const {observedCosts,...callBudget}=budget??{}, {historyMeaning,...verify}=verification??{};
 const navigation=assessment?.navigationTiming;
 const navigationTiming=navigation?{state:['observed','zero','unavailable'].includes(navigation.state)?navigation.state:'unavailable',
  status:Number.isInteger(navigation.status)&&navigation.status>=100&&navigation.status<=599?navigation.status:null,source:'current-document-navigation-timing',
  sourceBinding:rest.source?.identityState==='current-coherent-sample'?'coherent-document-sample':'scope-unverified'}:null;
 return {...rest,detail:'compact',native:native??null,assessment:assessment?{state:assessment.state,identity:assessment.identity,goal:assessment.goal,coverage:assessment.coverage,conflicts:assessment.conflicts,...(assessment.evidence?{evidence:assessment.evidence}:{}),navigationTiming}:null,
  verification:verify,budget:callBudget,diagnostics:{clockOrigin:diagnostics?.clockOrigin??'observation-start-host-monotonic',sourceBindingMismatch:diagnostics?.sourceBindingMismatch??null,nativeAgeMs:diagnostics?.nativeAgeMs??null,phaseSummary,sensorTimes:Object.fromEntries(Object.entries(diagnostics?.sensorTimes??{}).map(([k,v])=>[k,{startedElapsedMs:v.startedElapsedMs,endedElapsedMs:v.endedElapsedMs}]))},
  content:content?{state:content.state,reason:content.reason,source:content.source,expectedIdentity:content.expectedIdentity,acquiredIdentity:content.acquiredIdentity,endIdentity:content.endIdentity,completeness:content.completeness,coherence:content.coherence,provisional:content.provisional,readCoverage:content.content?.coverage,contentTrust:content.content?.contentTrust}:null,original,
  omitted:'Same retained acquisition contains full assessment/content, per-phase diagnostics, observed-cost details and limits. No new browser read. Sensor clocks are host-monotonic; intervals can differ. Retention lifetime/owner are in original.'};
}
