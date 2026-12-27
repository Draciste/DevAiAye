import {createHash} from 'node:crypto';
import {validateWaitForState} from './browser-workflow.mjs';
import {hasIdentityText} from './utf16-slice.mjs';

export const usableRecordKey = value => Number.isSafeInteger(value) ||
 (hasIdentityText(value) && value.length<=512);
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const stable=data=>JSON.stringify(data,(_k,v)=>record(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export const guardHash=data=>createHash('sha256').update(stable(data)).digest('hex');
const fail=(code,message)=>Object.assign(Error(message),{code});
const stale=()=>fail('WORKFLOW_CACHE_STALE','Source, authentication, record or precondition changed');

export function verifyGuardSpec(g,auth){
  if(!record(g)||!record(g.auth)||!record(g.authRecordRecipe)||!record(g.recordRecipe)||
      !hasIdentityText(g.recordKey)||!usableRecordKey(g.recordValue)||!g.condition)
    throw Error('Source, auth, record and condition guards required');
  validateWaitForState(g.condition);
  if(g.auth.expected!=='logged-in-indicator'||!record(g.auth.selectors)||guardHash(g.auth)!==guardHash(auth))
    throw Error('Workflow auth must match the validated plan guard');
}

function rows(result){
  const block=result?.results?.[0]?.result;
  if(result?.results?.length!==1||result.coverage?.truncated||block?.coverage?.truncated||
    result.error||block?.error||!Array.isArray(block?.rows)||!block.rows.every(record)||
    (result.identity!=null && result.identityAfter!=null && result.identity!==result.identityAfter))return null;
  return block.rows;
}
export async function observeGuard(client,tabId,g,{checkCondition=true}={}){
  verifyGuardSpec(g,g?.auth);
  const before=await client.identity(tabId);
  const auth=await client.sessionAuth(tabId,{selectors:g.auth.selectors});
  if(auth.state!=='logged-in-indicator')
    throw fail('WORKFLOW_AUTH_CHANGED','Authentication unavailable or expired');
  const account=rows(await client.extract(tabId,g.authRecordRecipe));
  // A marker such as "signed in" is not a nonempty account identifier.
  if(account?.length!==1 || !Object.keys(account[0]).length || !Object.values(account[0]).every(usableRecordKey))
    throw fail('WORKFLOW_ACCOUNT_UNVERIFIED','One complete, nonblank account identity record required');
  const data=rows(await client.extract(tabId,g.recordRecipe));
  if(!data)throw fail('WORKFLOW_RECORD_INCOMPLETE','Record observation incomplete');
  const matches=data.filter(r=>Object.hasOwn(r,g.recordKey)&&r[g.recordKey]===g.recordValue);
  if(matches.length!==1)throw fail('WORKFLOW_RECORD_AMBIGUOUS','Expected one matching record');
  const c=checkCondition?await client.waitForState(tabId,g.condition):null;
  const after=await client.identity(tabId);
  if((checkCondition&&c?.state!=='ready')||!before?.url||!before?.document||
      before.url!==after?.url||before.document!==after?.document)
    throw fail('WORKFLOW_GUARD_CHANGED','Condition or document changed');
  return {source:guardHash([before.url,before.document]),
    auth:guardHash([auth.state,auth.selectorKey,auth.indicators,account[0]]),
    key:guardHash([g.recordKey,g.recordValue]),record:guardHash(matches[0]),condition:guardHash(g.condition)};
}

export function sameGuard(actual,observed,{afterAction=false}={}){
  // An intentional action can change the initial predicate and row,
  // but cannot change the identity of the account, document or record.
  if(!actual||!observed||['source','auth','key','condition',...(afterAction?[]:['record'])]
    .some(k=>!(/^[a-f0-9]{64}$/.test(actual[k])&&actual[k]===observed[k])))throw stale();
}
export function validationReceipt(state,spec,observed){
  return {runId:state.runId,observed,seal:guardHash(['guard-v1',state.runId,state.digest,spec,observed])};
}
export function requireValidation(state,spec,observed,options){
  const evidence=state.validation;
  if(!evidence||state.runId!==evidence.runId||!state.runId||
     validationReceipt(state,spec,evidence.observed).seal!==evidence.seal)
    throw fail('WORKFLOW_VALIDATION_MISSING','Capture validationGuard on the original workflow. Without that evidence use only a reviewed portable template.');
  sameGuard(observed,evidence.observed,options);
}
