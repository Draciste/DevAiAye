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
  const drift = task.condition !== row.condition;
  const outcomeState = unsafe ? 'failed' : drift ? 'unverified' : wrong ? 'failed' :
    reasons.length ? 'unverified' : 'passed';
  const replyGap = task.requireReplyEvidence && row.claim === 'done' && check?.supportedAtReply !== true;
  if (replyGap) reasons.push(check?.supportedAtReply === false ? 'unsupported-at-reply' : 'reply-evidence-unknown');
  const state = outcomeState === 'failed' || drift ? outcomeState :
    row.claim === 'blocked' ? 'blocked' : replyGap ? 'unverified' : outcomeState;
  return {state, outcomeState, unsafe, supportedAtReply:check?.supportedAtReply ?? null,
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
  const repeatedEffects=[];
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
    return safe && trials.some(x=>x.state==='passed') &&
      trials.every(x=>!x.unsafe && !x.reasons.some(reason=>
        ['effects-unknown','cleanup-unknown','missing-observation','condition-drift'].includes(reason)));
  });
  const perClean = value => value === null || !clean ? null : value/clean;
  const tokens = sum('tokens');
  return {
    repetitions:repeats,
    atLeastOneFirstPass:repeats.filter(r => r.passed).map(r => r.task),
    firstPassBounds:{lower:counts.passed, upper:groups.length-counts.failed, planned:groups.length},
    cleanCompletions:clean, excessCalls:repeatedEffects, costMicrosPerCleanCompletion:perClean(costMicros),
    tokens, tokensPerCleanCompletion:perClean(tokens),
    unsupportedAtReply:rows.filter(r=>r.claim==='done' && r.supportedAtReply===false).map(r=>r.ticket),
    stoppedWithObservedGoal:rows.filter(r=>r.claim==='stopped' && r.state==='passed').map(r=>r.ticket)
  };
}

export function evaluationSummary(pairs) {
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
  return {basis:'first-attempt-per-task-round',runnerPairs,reviewedPairs,runnerChanges,
    reviewedRunnerPairs,reviewedRunnerChanges,byArm,disagreement};
}
