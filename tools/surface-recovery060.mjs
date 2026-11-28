const id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,256}$/.test(x);
const common=h=>h&&Number.isSafeInteger(h.tabId)&&h.tabId>=0&&id(h.session)&&id(h.generation)&&id(h.document)&&id(h.connectionDocument);
// Exact focus recovery URLs with non-root paths may contain private identifiers.
function safeRootURL(s){try{if(typeof s!=='string'||s.length>2048)return false;const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.pathname==='/'&&!/[?#]/.test(s)&&u.href===s;}catch{return false;}}
export function surfaceRecovery060(e){
 const out={}, f=e?.focusEmulationHandle, p=e?.printMediaHandle;
 if(f!==undefined){if(common(f)&&f.kind==='focus-emulation057'&&safeRootURL(f.url))out.focusEmulationHandle={kind:f.kind,session:f.session,tabId:f.tabId,document:f.document,url:f.url,connectionDocument:f.connectionDocument,generation:f.generation};else {out.focusEmulationHandleOmitted=true;out.focusEmulationHandleOmissionReason='invalid-or-sensitive-url-or-handle';}}
 if(p!==undefined){if(common(p)&&p.version===1&&p.kind==='print-media059'&&['dispatch-attempted','applied','reset-confirmed','reset-unconfirmed'].includes(p.status)&&typeof p.effectUnknown==='boolean')out.printMediaHandle={version:1,kind:p.kind,generation:p.generation,session:p.session,tabId:p.tabId,document:p.document,connectionDocument:p.connectionDocument,status:p.status,effectUnknown:p.effectUnknown};else out.printMediaHandleOmitted=true;}
 if(['unknown','confirmed','unconfirmed','not-needed'].includes(e?.cleanup))out.cleanup=e.cleanup;
 if(f!==undefined||(p!==undefined&&(!out.printMediaHandle||p.effectUnknown))||e?.cleanup==='unknown'||e?.cleanup==='unconfirmed')out.effectUnknown=true;
 else if(typeof e?.effectUnknown==='boolean')out.effectUnknown=e.effectUnknown;
 return out;
}
