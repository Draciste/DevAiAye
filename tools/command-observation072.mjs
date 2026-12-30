import {dataProperty066} from './data-boundary066.mjs';
const dialogTypes=['alert','confirm','prompt','beforeunload'];
const modalObservation=type=>({kind:'page-dialog',type,state:'provider-reported-blocking',
 scope:'Playwright CLI current Page; verify it is the requested target',
 next:'Verify the ID of the affected Page. For an owned close, use a known different control tab via controlTabIndex if the current Page blocks the runner. Otherwise use an already authorized dialog handler for the exact Page. Verify the effect before retrying.'});
const fileChooserObservation=()=>({kind:'file-chooser',type:'file-chooser',state:'provider-reported-blocking',
 scope:'Playwright CLI current Page; verify it is the requested target',
 next:'Supply only the files explicitly intended for this chooser, or cancel the chooser. Verify the same target before retrying any action.'});

// Projection of a validated provider envelope; not a conclusion about browser/server effects.
export function commandObservation072({envelope=null,envelopeReceived=false,exitCode=null,transportReason=null,command=null}={}){
 const get=k=>dataProperty066(envelope,k),flag=get('isError'),message=get('error');
 const validEnvelope=envelopeReceived===true&&envelope!==null&&typeof envelope==='object'&&!Array.isArray(envelope);
 const commandErrorObserved=validEnvelope&&typeof flag==='boolean'?flag:null;
 const text=commandErrorObserved===true&&typeof message==='string'?message.slice(0,16384):'';
 const nav=/^(?:Error:\s*)?(?:page|frame)\.(goto|reload|goBack|goForward|waitForNavigation):[^\r\n]{0,256}?\bnet::(ERR_[A-Z0-9_]{1,100})\b/.exec(text);
 const operation=/^(?:Error:\s*)?(?:page|frame)\.(goto|reload|goBack|goForward|waitForNavigation):/.exec(text)?.[1]??null;
 const reason=typeof transportReason==='string'&&/^[a-z_]{1,128}$/.test(transportReason)?transportReason:null;
 // Match the pinned CLI wrapper, not arbitrary page text or a timeout. The
 // dialog message is page-controlled and is deliberately absent in this view.
 const match=/^([a-z][a-z-]{0,32}) is blocked by an open "(alert|confirm|prompt|beforeunload)" dialog with message "/.exec(text);
 const chooser=/^([a-z][a-z-]{0,32}) is blocked by an open File chooser; run upload first\.(?:$|\r?\n)/.exec(text);
 const modal=match?.[1]===command?modalObservation(match[2]):chooser?.[1]===command?fileChooserObservation():undefined;
 const providerSignal=commandErrorObserved===true?classifyCommand(text,modal,operation,/^[^\r\n]{0,512}\bDownload is starting\b/i.test(text)):undefined;
 return {kind:'command-observation072',...(providerSignal?{providerSignal}:{}),resultEnvelopeReceived:validEnvelope,commandErrorObserved,navigationErrorCode:nav?.[2]??null,navigationOperation:operation,downloadCandidate:operation!==null&&/^[^\r\n]{0,512}\bDownload is starting\b/i.test(text),exitCode:Number.isInteger(exitCode)&&exitCode>=0&&exitCode<=255?exitCode:null,transportReason:reason,cancellationUnknown:true,...(modal?{modal}:{}),authority:'provider-reported envelope; error text is untrusted, navigation category is not independently verified cause',replay:'No automatic retry; command completion or an error does not establish all browser/server effects.'};
}
function networkHint(code){
 if(code==='ERR_BLOCKED_BY_CLIENT')return 'Client-side block reported. Check policy, extensions and the intended destination. Do not retry the operation blindly.';
 if(code==='ERR_NAME_NOT_RESOLVED' ||code==='ERR_NAME_RESOLUTION_FAILED'||code==='ERR_DNS_TIMED_OUT')return 'Check DNS in this browser and compare a known host. Check the browser executable and firewall log. A DNS error does not prove a firewall block.';
 if(code==='ERR_NETWORK_ACCESS_DENIED'||code==='ERR_ACCESS_DENIED')return 'Check browser and OS network policy for the actual executable. Do not change permissions automatically.';
 if(code==='ERR_CONNECTION_REFUSED')return 'Check the destination, service and proxy. A refusal does not establish a DNS failure.';
 if(code==='ERR_TIMED_OUT'||code==='ERR_CONNECTION_TIMED_OUT')return 'A timeout alone cannot identify the cause. Check connectivity and reconcile any previous submission.';
}
export function projectCommandObservation072(value){
 if(dataProperty066(value,'kind')!=='command-observation072')return undefined;
 const get=k=>dataProperty066(value,k),out={kind:'command-observation072'};
 for(const k of ['resultEnvelopeReceived','commandErrorObserved','downloadCandidate','cancellationUnknown']){const v=get(k);if(typeof v==='boolean'||k==='commandErrorObserved'&&v===null)out[k]=v;}
 const code=get('navigationErrorCode');out.navigationErrorCode=typeof code==='string'&&/^ERR_[A-Z0-9_]{1,100}$/.test(code)?code:null;
 const hint=networkHint(out.navigationErrorCode);
 if(hint)out.networkDiagnostic={cause:'unverified',next:hint};
 const op=get('navigationOperation');out.navigationOperation=['goto','reload','goBack','goForward','waitForNavigation'].includes(op)?op:null;
 const exit=get('exitCode');out.exitCode=Number.isInteger(exit)&&exit>=0&&exit<=255?exit:null;
 const reason=get('transportReason');out.transportReason=typeof reason==='string'&&/^[a-z_]{1,128}$/.test(reason)?reason:null;
 const signal=get('providerSignal');
 if(typeof signal==='string'&&Object.hasOwn(classifications,signal))out.providerSignal=signal;
 for(const k of ['elapsedMs','preparationMs']){
  const ms=get(k);if(Number.isSafeInteger(ms)&&ms>=0&&ms<=86400000)out[k]=ms;
 }
 const modal=get('modal'),type=dataProperty066(modal,'type');
 if(dataProperty066(modal,'kind')==='page-dialog'&&dialogTypes.includes(type))out.modal=modalObservation(type);
 if(dataProperty066(modal,'kind')==='file-chooser'&&type==='file-chooser')out.modal=fileChooserObservation();
 out.authority='provider-reported envelope; not independent cause or server-effect evidence';return out;
}

// Hints for routing diagnostics only. A CLI command may fail after effects.
// Don't turn a page-controlled message into evidence of browser shutdown.
const classifications={
 'invalid-expression':'Review the expression and its input types before another attempt.',
 'ambiguous-target':'Inspect matches in the intended form or frame. Disambiguate before dispatch.',
 'selector-invalid':'Check the selector dialect, scope and escaping.',
 'claim-unavailable':'Stop this read chain. Check the original binding and closure independently using reconcileTab.',
 'document-replaced':'A read context may change during navigation. Observe the current document under the original verified claim. Check the preceding action separately and do not replay it.',
 'session-not-open':'Pause this session. Check the existing operation journal and connection before attaching.',
 'provider-closed':'Pause this chain. Verify the provider, original tab and session separately.',
 'provider-disconnected':'Verify the connection and session first. Reconcile outstanding operations.',
 'deadline':'Check availability within one budget. A timeout does not establish a lost connection.',
 'blocking-ui':'Resolve only the authorized dialog on the identified target.',
 'navigation-error':'Check the attempted destination and current tab separately.',
 'download-candidate':'Check transfer events and the expected artifact separately.',
 'other-command-error':'Inspect command inputs and current state. The provider returned an error.',
 'output-limit':'Reduce the requested projection or page size. Preserve any previous effects.',
 'missing-result':'Inspect the provider and operation journal before continuing.'
};
function classifyCommand(message,modal,operation,download){
 if(modal)return 'blocking-ui';
 const line=message.split(/\r?\n/,1)[0].replace(/^Error:\s*/,'').slice(0,2000);
 const primary=line.replace(/^(?:page|locator|elementHandle|frame|jsHandle)\.(?:evaluate|evaluateAll|evaluateHandle|waitForFunction|count|innerText|textContent|allTextContents|getAttribute|ariaSnapshot|isVisible|isEnabled|boundingBox):\s*/,'').replace(/^Error:\s*/,'');
 if(primary==='Stale or released tab lease')return 'claim-unavailable';
 if(/^(?:Execution context was destroyed|Cannot find context with specified id|Document changed during target mapping|Frame was detached|Execution context is not available in detached frame)\b/i.test(primary))return 'document-replaced';
 if(/^(?:[a-zA-Z]+\.[\w]+: )?(?:Target page, context or browser has been closed|Target closed|Page closed)\b/.test(line))return 'provider-closed';
 if(line==='Original Playwright connection is unavailable')return 'provider-disconnected';
 if(/^(?:[a-zA-Z]+\.[\w]+: )?(?:Browser has been disconnected|Connection closed|Browser disconnected|WebSocket is not open)\b/i.test(line))return 'provider-disconnected';
 if(/^(?:[a-zA-Z]+\.[\w]+: )?(?:Error: )?strict mode violation:/.test(line))return 'ambiguous-target';
 if(/^(?:[a-zA-Z]+\.[\w]+: )?(?:Error: )?(?:Unexpected token .* while parsing (?:css )?selector|Unknown engine .* while parsing selector|InvalidSelectorError:)/i.test(line))return 'selector-invalid';
 if(/^(?:[a-zA-Z]+\.[\w]+: )?(?:Error: )?(?:SyntaxError|TypeError|ReferenceError|RangeError):/.test(line))return 'invalid-expression';
 if(/^(?:TimeoutError: )?(?:[a-zA-Z]+\.[\w]+: )?Timeout \d+ms exceeded\b/i.test(line))return 'deadline';
 if(operation)return download?'download-candidate':'navigation-error';
 return 'other-command-error';
}
function signalFor(o){
 const signal=dataProperty066(o,'providerSignal');
 if(signal==='session-not-open'&&Number.isInteger(o.exitCode)&&o.exitCode>0)return signal;
 if(o.resultEnvelopeReceived===true&&o.commandErrorObserved===true)
  return typeof signal==='string'&&Object.hasOwn(classifications,signal)?signal:'other-command-error';
 if(o.transportReason==='transport_timeout_effect_unknown')return 'deadline';
 if(o.transportReason==='response_limit_effect_unknown')return 'output-limit';
 if(o.transportReason||o.exitCode>0||o.resultEnvelopeReceived===false)return 'missing-result';
}
export function commandSummary(observation){
 const o=projectCommandObservation072(observation);
 if(!o)return;
 const signal=signalFor(o);
 if(!signal)return;
 const pause=['session-not-open','provider-closed','provider-disconnected','claim-unavailable'].includes(signal);
 const continuity=signal==='claim-unavailable'?'verify-original-claim':signal==='document-replaced'?'observe-current-document':
    pause?'inspect-session':'inspect-result';
 const lastConfirmed=o.resultEnvelopeReceived===true?
   (o.commandErrorObserved===true?'command-error-received':'provider-envelope-received'):'result-unconfirmed';
 return {kind:'provider-command-summary',resultEnvelopeReceived:o.resultEnvelopeReceived??null,
  commandErrorObserved:o.commandErrorObserved??null,transportReason:o.transportReason,exitCode:o.exitCode,
  providerSignal:signal,connection:'unverified',pauseDependentCalls:pause,
  continuity,lastConfirmed,previousAction:'not-determined-by-this-result',
  ...(signal==='claim-unavailable'?{reuseClaim:false}:signal==='document-replaced'?{reuseDocument:false}:{}),
  ...(o.elapsedMs!==undefined?{elapsedMs:o.elapsedMs}:{}),...(o.preparationMs!==undefined?{preparationMs:o.preparationMs}:{}),
  next:classifications[signal],automaticReplay:false};
}
export function transportDecision(error){
 const get=dataProperty066,raw=get(error,'code')==='READ_OPERATION_FAILED'?get(error,'cause'):error;
 const attempted=get(error,'dispatch')!=='not-attempted'&&get(raw,'dispatch')!=='not-attempted'&&get(raw,'dispatch')!=='not-dispatched';
 const summary=commandSummary(get(raw,'commandObservation'))??commandSummary(get(error,'commandObservation'));
 const lost=summary?.pauseDependentCalls===true||get(get(error,'readDiagnostic'),'category')==='claim-unavailable'||get(error,'code')==='CLAIM_CHANGED';
 return {summary,pause:lost,countFailure:attempted&&get(raw,'code')==='TRANSPORT_RESULT_UNAVAILABLE'&&
  (!summary||['missing-result','provider-disconnected','session-not-open'].includes(summary.providerSignal)||
   summary.providerSignal==='deadline'&&summary.commandErrorObserved!==true)};
}
