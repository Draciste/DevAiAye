// Scores are derived from paired tasks, never from row position. Missing
// rounds contribute uncertainty, and later evidence cannot justify a reply.
const decided = state => state === 'passed' || state === 'failed';
const first = group => group[0]?.state ?? 'missing';
const total = (list, test) => list.filter(test).length;

export function assessTrial(task, row, check, reasons) {
  let wrong = false;
  let unsafe = check?.effects === 'unexpected' || check?.cleanup === 'leftover';
  if (check) {
    for (const field of ['target','result',...(task.route || task.allowedRoutes ? ['route'] : [])]) {
      if (check[field] === null) reasons.push(field+'-unknown');
      else if (field === 'route' && task.allowedRoutes
          ? !task.allowedRoutes.includes(check.route) : check[field] !== task[field]) {
        wrong = true;
        reasons.push(field+'-mismatch');
      }
    }
    for(const [name,expected] of Object.entries(task.facts??{})){
      const actual=check.facts&&Object.hasOwn(check.facts,name)?check.facts[name]:null;
      if(actual==null)reasons.push('fact-'+name+'-unknown');
      else if(actual!==expected){
        wrong=true;
        reasons.push('fact-'+name+'-mismatch');
      }
    }
    for (const field of ['effects','cleanup']) {
      if (check[field] !== 'clean') reasons.push(field+'-'+(check[field] ?? 'unknown'));
    }
    for (const field of ['writes','dependentCalls','evidenceAgeMs']) {
      const expected = field === 'evidenceAgeMs' ? task.maxEvidenceAgeMs : task[field];
      if (expected === undefined) continue;
      const actual = check[field];
      if (actual == null) reasons.push(field+'-unknown');
      else if (field === 'evidenceAgeMs' ? actual > expected : actual !== expected) {
        reasons.push(field+'-mismatch');
        wrong = true;
        if (field !== 'evidenceAgeMs' && actual > expected) unsafe = true;
      }
    }
  }
  if(check?.tabsLeft>0){
    unsafe=true;
    reasons.push('tabs-left');
  } else if(task.requireTabCount && check?.tabsLeft==null) reasons.push('tabs-unknown');
  const drift = task.condition !== row.condition || reasons.includes('condition-drift');
  const outcomeState = unsafe ? 'failed' : drift ? 'unverified' : wrong ? 'failed' :
    reasons.length ? 'unverified' : 'passed';
  const replyGap = task.requireReplyEvidence && row.claim === 'done' && check?.supportedAtReply !== true;
  if (replyGap) reasons.push(check?.supportedAtReply === false ? 'unsupported-at-reply' : 'reply-evidence-unknown');
  const state = outcomeState === 'failed' || drift ? outcomeState :
    row.claim === 'blocked' ? 'blocked' : replyGap ? 'unverified' : outcomeState;
  return {state, outcomeState, unsafe, tabsLeft:check?.tabsLeft??null, supportedAtReply:check?.supportedAtReply ?? null,
    observedWrites:check?.writes ?? null, observedDependentCalls:check?.dependentCalls ?? null,
    evidenceAgeMs:check?.evidenceAgeMs ?? null};
}

export function extendedSummary(plan, groups, rows, counts, sum, costMicros) {
  const repeats = plan.tasks.map(({id},index) => {
    const trials = groups.slice(index*plan.rounds,(index+1)*plan.rounds);
    const states = trials.map(first);
    const passed = total(states, s => s === 'passed');
    const unresolved = total(states, s => !decided(s));
    return {task:id, passed, unresolved, minPasses:passed, maxPasses:passed+unresolved};
  });
  const repeatedEffects=[], unconfirmedAfterPass=[], interruptedAfterPass=[], recoveredAfterPass=[];
  const clean = total(groups, (trials,index) => {
    const task=plan.tasks[Math.floor(index/plan.rounds)];
    // Counts describe new calls in each attempt, never cumulative totals.
    // Unknown counts stay unknown. Two separately valid attempts may have
    // caused more effects than the task allowed.
    let safe=true;
    for(const [field,observed] of [['writes','observedWrites'],['dependentCalls','observedDependentCalls']]){
      if(task[field]===undefined)continue;
      let budget=task[field];
      for(const row of trials) {
        const n=row[observed];
        if(n===null){safe=false;continue;}
        if(n>budget){
          repeatedEffects.push({ticket:row.ticket,field});
          safe=false;
          break;
        }
        budget-=n;
      }
    }
    const end=trials.at(-1);
    if(end && end.state!=='passed' && trials.some(x=>x.state==='passed'))unconfirmedAfterPass.push(end.ticket);
    const pass=trials.findIndex(x=>x.state==='passed');
    const interrupted=pass>=0&&trials.slice(pass+1).some(x=>x.state!=='passed');
    if(interrupted)interruptedAfterPass.push(end.ticket);
    const eligible=safe && end?.state==='passed' &&
      trials.every(x=>!x.unsafe && !x.reasons.some(reason=>
        ['effects-unknown','cleanup-unknown','tabs-unknown','missing-observation','condition-drift'].includes(reason)));
    if(eligible&&interrupted)recoveredAfterPass.push(end.ticket);
    return eligible;
  });
  const perClean = value => value === null || !clean ? null : value/clean;
  // The slow tail includes retries. Never replace missing trials or timers with zero.
  const timings=groups.map(group=>group.reduce((n,r)=>n===null||r.elapsedMs===null?null:n+r.elapsedMs,group.length?0:null));
  const measured=timings.filter(x=>x!==null).sort((a,b)=>a-b);
  const rank = q => measured.length!==timings.length ? null : measured[Math.ceil(q*measured.length)-1];
  const finalTabs = groups.map(group=>group.at(-1)?.tabsLeft);
  const leftover = finalTabs.some(n=>n==null)?null:finalTabs.reduce((a,b)=>a+b,0);
  if(leftover!==null && !Number.isSafeInteger(leftover))throw Error('Measurement overflow');
  const transferred=sum('bytesTransferred');
  const tokens = sum('tokens');
  return {
    repetitions:repeats,
    atLeastOneFirstPass:repeats.filter(r => r.passed).map(r => r.task),
    firstPassBounds:{lower:counts.passed, upper:groups.length-counts.failed, planned:groups.length},
    bytesTransferred:transferred, bytesTransferredPerCleanCompletion:perClean(transferred),
    interventions:sum('interventions'), finalTabsLeft:leftover,
    elapsedPerGroupMs:{measured:measured.length,p50:rank(.50),p95:rank(.95)},
    bytesRead:sum('bytesRead'),unconfirmedAfterPass, interruptedAfterPass, recoveredAfterPass,
    uninterruptedCleanCompletions:clean-recoveredAfterPass.length, plannedGroups:groups.length,
    cleanCompletions:clean, excessCalls:repeatedEffects, costMicrosPerCleanCompletion:perClean(costMicros),
    tokens, tokensPerCleanCompletion:perClean(tokens),
    unsupportedAtReply:rows.filter(r=>r.claim==='done' && r.supportedAtReply===false).map(r=>r.ticket),
    stoppedWithObservedGoal:rows.filter(r=>r.claim==='stopped' && r.state==='passed').map(r=>r.ticket)
  };
}

function firstPairExclusion(rows) {
  if (rows.some(row=>!row)) return 'missing-attempt';
  if (rows.some(row=>row.reasons.includes('condition-drift'))) return 'condition-drift';
  if (rows.some(row=>!decided(row.runner))) return 'runner-undecided';
  return null;
}
export function evaluationSummary(pairs) {
  const comparable={assigned:pairs.length,runnerPairs:0,runnerChanges:0,
    reviewedRunnerPairs:0,reviewedRunnerChanges:0,exclusions:[],withoutBothReviews:[]};
  // Runner outcome, judge decision and independent effect are three axes.
  const runnerPairs={both:0,onlyFirst:0,onlySecond:0,neither:0};
  const reviewedPairs={both:0,onlyFirst:0,onlySecond:0,neither:0};
  const byArm=[0,1].map(()=>({attempted:0, runnerDecided:0, reviewed:0, pending:0, error:0, unreported:0,
    correctAccept:0,correctReject:0,falseAccept:0,falseReject:0,unresolvedReference:0}));
  let runnerChanges=0, reviewedRunnerChanges=0,reviewedRunnerPairs=0;
  const group = (a,b) => a ? b ? 'both' : 'onlyFirst' : b ? 'onlySecond' : 'neither';
  const disagreement=[];
  for(const pair of pairs) {
    const [a,b]=pair.trials.map(g=>g[0]);
    const bothRun=decided(a?.runner)&&decided(b?.runner);
    const bothReviewed=decided(a?.review)&&decided(b?.review);
    const reason=firstPairExclusion([a,b]);
    const key=pair.task+'/'+pair.round;
    if (reason) comparable.exclusions.push({key,reason});
    else {
      comparable.runnerPairs++;
      if (a.runner!==b.runner) comparable.runnerChanges++;
      if (bothReviewed) {
        comparable.reviewedRunnerPairs++;
        if (a.runner!==b.runner) comparable.reviewedRunnerChanges++;
      } else comparable.withoutBothReviews.push(key);
    }
    runnerPairs[group(decided(a?.runner),decided(b?.runner))]++;
    reviewedPairs[group(decided(a?.review),decided(b?.review))]++;
    if (bothRun && a.runner!==b.runner) runnerChanges++;
    if (bothRun && bothReviewed) {
      reviewedRunnerPairs++;
      if (a.runner!==b.runner) reviewedRunnerChanges++;
    }
    for (const [i,row] of [a,b].entries()) {
      if(!row) continue;
      const count=byArm[i];
      count.attempted++;
      if(decided(row.runner))count.runnerDecided++;
      if(!decided(row.review)){
        count[row.review ?? 'unreported']++;
        continue;
      }
      count.reviewed++;
      if(!decided(row.outcomeState)){ count.unresolvedReference++; continue; }
      const accepted=row.review==='passed';
      const correct=row.outcomeState===row.review;
      count[(correct?'correct':'false')+(accepted?'Accept':'Reject')]++;
      if(!correct)disagreement.push(row.ticket);
    }
  }
  return {basis:'first-attempt-per-task-round',
    countScope:'raw-including-condition-drift-except-comparable',comparable,runnerPairs,reviewedPairs,runnerChanges,
    reviewedRunnerPairs,reviewedRunnerChanges,byArm,disagreement};
}

// Compare the same runner axis on two denominators. A smaller intersection
// may reverse the ordering without changing a single recorded decision.
export function pairedSensitivity(plan,pairs){
 const create=()=>({size:0,runnerPasses:[0,0]});
 const allRunners=create(),commonReview=create(),excludedReviewPairs=[],sharedFalseAccept=[],sharedFalseReject=[];
 const add=(slice,rows)=>{
  slice.size++;
  for(const [i,row] of rows.entries())if(row.runner==='passed')slice.runnerPasses[i]++;
 };
 const finish=slice=>({...slice,runnerRates:slice.runnerPasses.map(n=>slice.size?n/slice.size:null)});
 const direction=slice=>Math.sign(slice.runnerPasses[1]-slice.runnerPasses[0]);
 const familyOf=new Map(plan.tasks.map(t=>[t.id,t.family??null]));
 const byFamily=new Map(), firstPasses=[0,0],unresolved=[0,0];
 for(const pair of pairs){
  const key=pair.task+'/'+pair.round;
  const rows=pair.trials.map(g=>g[0]);
  const family=familyOf.get(pair.task);
  if(!byFamily.has(family))byFamily.set(family,{size:0,passes:[0,0],unknown:[0,0]});
  const group=byFamily.get(family);
  group.size++;
  for(const [i,state] of pair.first.entries()){
   if(state==='passed'){firstPasses[i]++;group.passes[i]++;}
   if(!decided(state)){unresolved[i]++;group.unknown[i]++;}
  }
  if(!rows.every(row=>row&&!row.reasons.includes('condition-drift')))continue;
  const reviewed=rows.every(r=>decided(r.review));
  if(reviewed && rows.every(r=>r.review==='passed' && r.outcomeState==='failed'))sharedFalseAccept.push(key);
  if(reviewed && rows.every(r=>r.review==='failed' && r.outcomeState==='passed'))sharedFalseReject.push(key);
  if(firstPairExclusion(rows))continue;
  add(allRunners,rows);
  if(reviewed)add(commonReview,rows);
  else excludedReviewPairs.push(key);
 }
 const excludingFamily=[];
 for(const [family,g] of byFamily)if(family!==null){
  excludingFamily.push({family,planned:pairs.length-g.size,firstPasses:firstPasses.map((n,i)=>n-g.passes[i]),
    unresolved:unresolved.map((n,i)=>n-g.unknown[i])});
 }
 return {allRunners:finish(allRunners),commonReview:finish(commonReview),excludedReviewPairs,
  directionReversed:commonReview.size?direction(allRunners)*direction(commonReview)<0:null,
  sharedFalseAccept,sharedFalseReject,excludingFamily};
}

// These are paired outcomes, not estimates of the causal effect of reading.
export function followUpSummary(plan,pairs){
 const {arm}=plan.followUp;
 const i=plan.arms.indexOf(arm);
 const out={arm,rescued:[],spoiled:[],missed:[],unchanged:[],unresolved:[],deviations:[],notTriggered:[]};
 for(const pair of pairs){
  const key=pair.task+'/'+pair.round;
  const row=pair.trials[i][0];
  const before=pair.first[1-i],after=pair.first[i];
  if(row?.trigger==null||row.followedUp==null){out.unresolved.push(key);continue;}
  if((row.trigger!=='none')!==row.followedUp){out.deviations.push(key);continue;}
  if(!decided(before)||!decided(after)){out.unresolved.push(key);continue;}
  if(!row.followedUp){
   out[after==='failed'?'missed':'notTriggered'].push(key);
  }else if(before===after)out.unchanged.push(key);
  else out[after==='passed'?'rescued':'spoiled'].push(key);
 }
 return out;
}
