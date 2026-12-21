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
 return {kind:'command-observation072',resultEnvelopeReceived:validEnvelope,commandErrorObserved,navigationErrorCode:nav?.[2]??null,navigationOperation:operation,downloadCandidate:operation!==null&&/^[^\r\n]{0,512}\bDownload is starting\b/i.test(text),exitCode:Number.isInteger(exitCode)&&exitCode>=0&&exitCode<=255?exitCode:null,transportReason:reason,cancellationUnknown:true,...(modal?{modal}:{}),authority:'provider-reported envelope; error text is untrusted, navigation category is not independently verified cause',replay:'No automatic retry; command completion or an error does not establish all browser/server effects.'};
}
function networkHint(code){
 if(code==='ERR_NAME_NOT_RESOLVED'||code==='ERR_NAME_RESOLUTION_FAILED'||code==='ERR_DNS_TIMED_OUT')return 'Check DNS in this browser and compare a known host. Check the browser executable and firewall log. A DNS error does not prove a firewall block.';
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
 const modal=get('modal'),type=dataProperty066(modal,'type');
 if(dataProperty066(modal,'kind')==='page-dialog'&&dialogTypes.includes(type))out.modal=modalObservation(type);
 if(dataProperty066(modal,'kind')==='file-chooser'&&type==='file-chooser')out.modal=fileChooserObservation();
 out.authority='provider-reported envelope; not independent cause or server-effect evidence';return out;
}
