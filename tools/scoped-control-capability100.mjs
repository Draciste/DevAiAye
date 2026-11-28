const guidance={
 findTargets:'For an explicit main-page discovery use browser.controlCandidates with detail:evidence, visibleOnly:true and includeVisualCandidates:true. Its candidates are observations. For an action, verify a fresh current selector with preflight.',
 controlCandidates:'This provider can collect main-page control evidence. Only if the main document meets your needs, call controlCandidates without frameId and with includeClosedShadow:false. The requested frame or closed root needs a provider supporting CDP.'
};

export function scopedTargetDiscovery100(){
 return {reason:'cdp.send',fallback:{action:'dev',request:{method:'controlCandidates',
  options:{detail:'evidence',visibleOnly:true,includeVisualCandidates:true}},requires:['session','tabId']},
  meaning:guidance.findTargets};
}

export function scopedControlCapability100(feature){
 const message=guidance[feature];
 return Object.assign(Error('This request requires cdp.send on the claimed connection. '+message),{
  code:'PROVIDER_CAPABILITY_UNAVAILABLE',
  dispatch:'not-attempted',
  effectUnknown:false,
  diagnostic:{kind:'provider-capability100',state:'unavailable',phase:'capability',reason:'cdp.send',
   field:feature,scope:'playwright-extension-pages',next:message,
   ...(feature==='findTargets'?{fallback:scopedTargetDiscovery100().fallback}:{})}
 });
}
