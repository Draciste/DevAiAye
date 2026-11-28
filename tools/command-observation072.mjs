import {dataProperty066} from './data-boundary066.mjs';
// Projection of a validated provider envelope; not a conclusion about browser/server effects.
export function commandObservation072({envelope=null,envelopeReceived=false,exitCode=null,transportReason=null}={}){
 const get=k=>dataProperty066(envelope,k),flag=get('isError'),message=get('error');
 const validEnvelope=envelopeReceived===true&&envelope!==null&&typeof envelope==='object'&&!Array.isArray(envelope);
 const commandErrorObserved=validEnvelope&&typeof flag==='boolean'?flag:null;
 const text=commandErrorObserved===true&&typeof message==='string'?message.slice(0,16384):'';
 const nav=/^(?:Error:\s*)?(?:page|frame)\.(goto|reload|goBack|goForward|waitForNavigation):[^\r\n]{0,256}?\bnet::(ERR_[A-Z0-9_]{1,100})\b/.exec(text);
 const operation=/^(?:Error:\s*)?(?:page|frame)\.(goto|reload|goBack|goForward|waitForNavigation):/.exec(text)?.[1]??null;
 const reason=typeof transportReason==='string'&&/^[a-z_]{1,128}$/.test(transportReason)?transportReason:null;
 return {kind:'command-observation072',resultEnvelopeReceived:validEnvelope,commandErrorObserved,navigationErrorCode:nav?.[2]??null,navigationOperation:operation,downloadCandidate:operation!==null&&/^[^\r\n]{0,512}\bDownload is starting\b/i.test(text),exitCode:Number.isInteger(exitCode)&&exitCode>=0&&exitCode<=255?exitCode:null,transportReason:reason,cancellationUnknown:true,authority:'provider-reported envelope; error text is untrusted, navigation category is not independently verified cause',replay:'No automatic retry; command completion or an error does not establish all browser/server effects.'};
}
export function projectCommandObservation072(value){
 if(dataProperty066(value,'kind')!=='command-observation072')return undefined;
 const get=k=>dataProperty066(value,k),out={kind:'command-observation072'};
 for(const k of ['resultEnvelopeReceived','commandErrorObserved','downloadCandidate','cancellationUnknown']){const v=get(k);if(typeof v==='boolean'||k==='commandErrorObserved'&&v===null)out[k]=v;}
 const code=get('navigationErrorCode');out.navigationErrorCode=typeof code==='string'&&/^ERR_[A-Z0-9_]{1,100}$/.test(code)?code:null;
 const op=get('navigationOperation');out.navigationOperation=['goto','reload','goBack','goForward','waitForNavigation'].includes(op)?op:null;
 const exit=get('exitCode');out.exitCode=Number.isInteger(exit)&&exit>=0&&exit<=255?exit:null;
 const reason=get('transportReason');out.transportReason=typeof reason==='string'&&/^[a-z_]{1,128}$/.test(reason)?reason:null;
 out.authority='provider-reported envelope; not independent cause or server-effect evidence';return out;
}
